
import { render, screen } from '@testing-library/react';
import CanManage from '../CanManage';
import { useAuth } from '@/context/AuthContext';

jest.mock('@/context/AuthContext', () => ({
  useAuth: jest.fn(),
}));

const mockUseAuth = useAuth as jest.Mock;

describe('CanManage component', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('displays children for ADMIN users', () => {
    mockUseAuth.mockReturnValue({
      user: { role: 'ADMIN' },
    });

    render(
      <CanManage>
        <button>Manage</button>
      </CanManage>,
    );

    expect(screen.getByRole('button', { name: 'Manage' })).toBeInTheDocument();
  });

  it('displays children for DEVOPS users', () => {
    mockUseAuth.mockReturnValue({
      user: { role: 'DEVOPS' },
    });

    render(
      <CanManage>
        <button>Manage</button>
      </CanManage>,
    );

    expect(screen.getByRole('button', { name: 'Manage' })).toBeInTheDocument();
  });

  it('hides children for VIEWER users', () => {
    mockUseAuth.mockReturnValue({
      user: { role: 'VIEWER' },
    });

    render(
      <CanManage>
        <button>Manage</button>
      </CanManage>,
    );

    expect(screen.queryByRole('button', { name: 'Manage' })).not.toBeInTheDocument();
  });

  it('hides children when there is no user', () => {
    mockUseAuth.mockReturnValue({
      user: null,
    });

    render(
      <CanManage>
        <button>Manage</button>
      </CanManage>,
    );

    expect(screen.queryByRole('button', { name: 'Manage' })).not.toBeInTheDocument();
  });
});
