'use client';

import { useAuth } from '@/context/AuthContext';

// Affiche le contenu seulement pour le rôle ADMIN
// (CanManage = ADMIN + DEVOPS, AdminOnly = ADMIN seul)
export default function AdminOnly({
  children,
  fallback = null,
}: {
  children: React.ReactNode;
  fallback?: React.ReactNode;
}) {
  const { user } = useAuth();

  if (user?.role !== 'ADMIN') return <>{fallback}</>;

  return <>{children}</>;
}