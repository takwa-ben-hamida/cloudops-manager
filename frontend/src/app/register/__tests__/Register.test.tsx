
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import RegisterPage from '../page';
import { api, ApiError } from '@/lib/api';

jest.mock('@/lib/api', () => {
  const actual = jest.requireActual('@/lib/api');
  return {
    ...actual,
    api: {
      post: jest.fn(),
    },
  };
});

const mockPost = api.post as jest.Mock;

describe('Register page', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('displays the registration form', () => {
    render(<RegisterPage />);

    expect(screen.getByRole('heading', { name: 'Créer un compte' })).toBeInTheDocument();
    expect(screen.getByLabelText(/Nom complet/)).toBeInTheDocument();
    expect(screen.getByLabelText('Email *')).toBeInTheDocument();
    expect(screen.getByLabelText(/Mot de passe/)).toBeInTheDocument();
    expect(screen.getByLabelText(/Confirmer le mot de passe/)).toBeInTheDocument();
  });

  it('rejects different passwords without calling the API', async () => {
    const user = userEvent.setup();

    render(<RegisterPage />);

    await user.type(screen.getByLabelText(/Nom complet/), 'Test User');
    await user.type(screen.getByLabelText('Email *'), 'test@example.com');
    await user.type(screen.getByLabelText(/^Mot de passe/), 'password123');
    await user.type(screen.getByLabelText(/Confirmer le mot de passe/), 'different123');
    await user.click(screen.getByRole('button', { name: 'Créer mon compte' }));

    expect(
      await screen.findByText('Les deux mots de passe ne sont pas identiques'),
    ).toBeInTheDocument();

    expect(mockPost).not.toHaveBeenCalled();
  });

  it('registers successfully and displays the created account', async () => {
    const user = userEvent.setup();

    mockPost.mockResolvedValue({
      id: 1,
      fullName: 'Test User',
      email: 'test@example.com',
      role: 'VIEWER',
    });

    render(<RegisterPage />);

    await user.type(screen.getByLabelText(/Nom complet/), 'Test User');
    await user.type(screen.getByLabelText('Email *'), 'test@example.com');
    await user.type(screen.getByLabelText(/^Mot de passe/), 'password123');
    await user.type(screen.getByLabelText(/Confirmer le mot de passe/), 'password123');
    await user.click(screen.getByRole('button', { name: 'Créer mon compte' }));

    await waitFor(() => {
      expect(mockPost).toHaveBeenCalledWith('/auth/register', {
        fullName: 'Test User',
        email: 'test@example.com',
        password: 'password123',
      });
    });

    expect(await screen.findByRole('heading', { name: 'Compte créé' })).toBeInTheDocument();
    expect(screen.getByText(/Bienvenue Test User/)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Se connecter' })).toHaveAttribute('href', '/login');
  });

  it('displays an error when the email is already used', async () => {
    const user = userEvent.setup();

    mockPost.mockRejectedValue(new ApiError(409, ['Conflict']));

    render(<RegisterPage />);

    await user.type(screen.getByLabelText(/Nom complet/), 'Test User');
    await user.type(screen.getByLabelText('Email *'), 'existing@example.com');
    await user.type(screen.getByLabelText(/^Mot de passe/), 'password123');
    await user.type(screen.getByLabelText(/Confirmer le mot de passe/), 'password123');
    await user.click(screen.getByRole('button', { name: 'Créer mon compte' }));

    expect(await screen.findByText('Cet email est déjà utilisé')).toBeInTheDocument();
  });

  it('displays a generic API error', async () => {
    const user = userEvent.setup();

    mockPost.mockRejectedValue(new ApiError(500, ['Erreur serveur']));

    render(<RegisterPage />);

    await user.type(screen.getByLabelText(/Nom complet/), 'Test User');
    await user.type(screen.getByLabelText('Email *'), 'test@example.com');
    await user.type(screen.getByLabelText(/^Mot de passe/), 'password123');
    await user.type(screen.getByLabelText(/Confirmer le mot de passe/), 'password123');
    await user.click(screen.getByRole('button', { name: 'Créer mon compte' }));

    expect(await screen.findByText('Erreur serveur')).toBeInTheDocument();
  });
});
