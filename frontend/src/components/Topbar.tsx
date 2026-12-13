'use client';

import { useAuth } from '@/context/AuthContext';
import LogoutButton from '@/components/LogoutButton';

// Couleur du badge selon le rôle
const ROLE_STYLES: Record<string, string> = {
  ADMIN: 'bg-red-100 text-red-700',
  DEVOPS: 'bg-blue-100 text-blue-700',
  VIEWER: 'bg-slate-200 text-slate-700',
};

export default function Topbar() {
  const { user } = useAuth();

  return (
    <header className="flex h-20 items-center justify-between border-b border-slate-200 bg-white px-8 shadow-sm">
      <div>
        <h2 className="text-lg font-semibold text-slate-800">
          CloudOps Manager
        </h2>
        <p className="text-sm text-slate-500">
          Cloud Infrastructure Management
        </p>
      </div>

      <div className="flex items-center gap-5">
        <div className="text-right">
          <p className="text-sm font-semibold text-slate-800">
            {user?.fullName ?? 'Utilisateur'}
          </p>
          <p className="text-xs text-slate-500">
            {user?.email}
          </p>
        </div>

        <span
          className={`rounded-full px-3 py-1 text-xs font-semibold ${
            ROLE_STYLES[user?.role ?? ''] ?? 'bg-slate-200 text-slate-700'
          }`}
        >
          {user?.role ?? 'USER'}
        </span>

        <LogoutButton />
      </div>
    </header>
  );
}