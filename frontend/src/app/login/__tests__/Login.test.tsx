
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import LoginPage from '../page';
import { api, ApiError } from '@/lib/api';
import { useAuth } from '@/context/AuthContext';
import { useRouter } from 'next/navigation';

jest.mock('@/lib/api', () => {
  const actual = jest.requireActual('@/lib/api');
  return {
    ...actual,
    api: {
      post: jest.fn(),
    },
  };
});

jest.mock('@/context/AuthContext', () => ({
  useAuth: jest.fn(),
}));

jest.mock('next/navigation', () => ({
  useRouter: jest.fn(),
}));

const mockUseAuth = useAuth as jest.Mock;
const mockUseRouter = useRouter as jest.Mock;
const mockPost = api.post as jest.Mock;

describe('Login page', () => {
  const login = jest.fn();
  const push = jest.fn();
  const replace = jest.fn();

  beforeEach(() => {
    jest.clearAllMocks();

    mockUseAuth.mockReturnValue({
      login,
      isAuthenticated: false,
      isLoading: false,
    });

    mockUseRouter.mockReturnValue({
      push,
      replace,
    });
  });

  it('displays the login form', () => {
    render(<LoginPage />);

    expect(screen.getByRole('heading', { name: 'Connexion' })).toBeInTheDocument();
    expect(screen.getByLabelText('Adresse email')).toBeInTheDocument();
    expect(screen.getByLabelText('Mot de passe')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Se connecter' })).toBeInTheDocument();
  });

  it('toggles password visibility', async () => {
    const user = userEvent.setup();

    render(<LoginPage />);

    const password = screen.getByLabelText('Mot de passe');

    expect(password).toHaveAttribute('type', 'password');

    await user.click(screen.getByRole('button', { name: 'Afficher' }));

    expect(password).toHaveAttribute('type', 'text');

    await user.click(screen.getByRole('button', { name: 'Masquer' }));

    expect(password).toHaveAttribute('type', 'password');
  });

  it('logs in successfully and redirects to dashboard', async () => {
    const user = userEvent.setup();

    mockPost.mockResolvedValue({
      access_token: 'test-token',
      user: {
        id: 1,
        fullName: 'Test User',
        email: 'test@example.com',
        role: 'ADMIN',
      },
    });

    render(<LoginPage />);

    await user.type(screen.getByLabelText('Adresse email'), 'test@example.com');
    await user.type(screen.getByLabelText('Mot de passe'), 'password123');
    await user.click(screen.getByRole('button', { name: 'Se connecter' }));

    await waitFor(() => {
      expect(mockPost).toHaveBeenCalledWith('/auth/login', {
        email: 'test@example.com',
        password: 'password123',
      });
      expect(login).toHaveBeenCalledWith(
        'test-token',
        expect.objectContaining({ role: 'ADMIN' }),
      );
      expect(push).toHaveBeenCalledWith('/dashboard');
    });
  });

  it('displays an error for invalid credentials', async () => {
    const user = userEvent.setup();

    mockPost.mockRejectedValue(
      new ApiError(401, ['Unauthorized']),
    );

    render(<LoginPage />);

    await user.type(screen.getByLabelText('Adresse email'), 'wrong@example.com');
    await user.type(screen.getByLabelText('Mot de passe'), 'wrongpassword');
    await user.click(screen.getByRole('button', { name: 'Se connecter' }));

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Email ou mot de passe incorrect.',
    );
  });

  it('redirects authenticated users to dashboard', async () => {
    mockUseAuth.mockReturnValue({
      login,
      isAuthenticated: true,
      isLoading: false,
    });

    render(<LoginPage />);

    await waitFor(() => {
      expect(replace).toHaveBeenCalledWith('/dashboard');
    });
  });
});
