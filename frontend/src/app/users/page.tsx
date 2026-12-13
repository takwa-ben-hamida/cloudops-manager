'use client';

import { useEffect, useState, type FormEvent } from 'react';
import ProtectedRoute from '@/components/ProtectedRoute';
import DashboardLayout from '@/components/DashboardLayout';
import { useAuth } from '@/context/AuthContext';
import { api, ApiError } from '@/lib/api';

type Role = 'ADMIN' | 'DEVOPS' | 'VIEWER';

type User = {
  id: number;
  fullName: string;
  email: string;
  role: Role;
  createdAt: string;
};

const ROLES: Role[] = ['ADMIN', 'DEVOPS', 'VIEWER'];

const ROLE_STYLES: Record<Role, string> = {
  ADMIN: 'bg-red-100 text-red-700',
  DEVOPS: 'bg-blue-100 text-blue-700',
  VIEWER: 'bg-slate-200 text-slate-700',
};

const ROLE_HELP: Record<Role, string> = {
  ADMIN: 'Tout gérer, y compris les utilisateurs et la suppression de projets',
  DEVOPS: 'Gérer serveurs, applications, alertes et projets',
  VIEWER: 'Consulter seulement',
};

const EMPTY_FORM = {
  fullName: '',
  email: '',
  password: '',
  role: 'DEVOPS' as Role,
};

function errorText(err: unknown, fallback: string) {
  return err instanceof ApiError ? err.message : fallback;
}

export default function UsersPage() {
  const { user: currentUser } = useAuth();
  const isAdmin = currentUser?.role === 'ADMIN';

  const [users, setUsers] = useState<User[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  const [form, setForm] = useState(EMPTY_FORM);
  const [formErrors, setFormErrors] = useState<string[]>([]);
  const [submitting, setSubmitting] = useState(false);

  // Charger les utilisateurs (seulement pour l'ADMIN : sinon le backend répond 403)
  useEffect(() => {
    if (!isAdmin) return;

    api
      .get<User[]>('/users')
      .then(setUsers)
      .catch((err) =>
        setError(errorText(err, 'Impossible de charger les utilisateurs')),
      )
      .finally(() => setLoading(false));
  }, [isAdmin]);

  async function handleCreate(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setFormErrors([]);
    setSubmitting(true);

    try {
      const created = await api.post<User>('/users', {
        fullName: form.fullName.trim(),
        email: form.email.trim(),
        password: form.password,
        role: form.role,
      });
      setUsers((previous) => [...previous, created]);
      setForm(EMPTY_FORM);
    } catch (err) {
      setFormErrors(
        err instanceof ApiError ? err.messages : ['Une erreur est survenue'],
      );
    } finally {
      setSubmitting(false);
    }
  }

  async function handleRoleChange(target: User, role: Role) {
    setActionError(null);
    try {
      const updated = await api.patch<User>(`/users/${target.id}`, { role });
      setUsers((previous) =>
        previous.map((item) => (item.id === updated.id ? updated : item)),
      );
    } catch (err) {
      setActionError(errorText(err, 'Modification impossible'));
    }
  }

  async function handleDelete(target: User) {
    if (!window.confirm(`Supprimer l'utilisateur « ${target.email} » ?`)) {
      return;
    }

    setActionError(null);
    try {
      await api.delete(`/users/${target.id}`);
      setUsers((previous) => previous.filter((item) => item.id !== target.id));
    } catch (err) {
      setActionError(errorText(err, 'Suppression impossible'));
    }
  }

  const inputClass = 'w-full rounded border border-gray-400 bg-white p-2';

  return (
    <ProtectedRoute>
      <DashboardLayout>
        <div className="max-w-6xl text-slate-800">
          <h1 className="text-3xl font-bold">Utilisateurs</h1>
          <p className="mb-6 mt-2 text-slate-600">
            Gestion des comptes et des rôles (réservé à l&apos;administrateur).
          </p>

          {!isAdmin ? (
            <div className="rounded-xl border border-red-200 bg-red-50 p-6 text-red-700">
              🔒 Accès réservé à l&apos;administrateur.
            </div>
          ) : (
            <>
              {/* ---------- Rôles ---------- */}
              <div className="mb-8 grid grid-cols-1 gap-4 md:grid-cols-3">
                {ROLES.map((role) => (
                  <div key={role} className="rounded-xl bg-white p-5 shadow-sm">
                    <div className="flex items-center justify-between">
                      <span
                        className={`rounded-full px-3 py-1 text-xs font-semibold ${ROLE_STYLES[role]}`}
                      >
                        {role}
                      </span>
                      <span className="text-2xl font-bold">
                        {users.filter((u) => u.role === role).length}
                      </span>
                    </div>
                    <p className="mt-3 text-sm text-slate-500">
                      {ROLE_HELP[role]}
                    </p>
                  </div>
                ))}
              </div>

              {/* ---------- Création ---------- */}
              <form
                onSubmit={handleCreate}
                className="mb-8 space-y-4 rounded-xl bg-white p-6 shadow-sm"
              >
                <h2 className="text-lg font-semibold">Nouvel utilisateur</h2>

                {formErrors.length > 0 && (
                  <ul className="rounded bg-red-100 p-3 text-red-700">
                    {formErrors.map((message) => (
                      <li key={message}>{message}</li>
                    ))}
                  </ul>
                )}

                <div className="grid grid-cols-1 gap-4 md:grid-cols-4">
                  <div>
                    <label htmlFor="fullName" className="mb-1 block">
                      Nom complet *
                    </label>
                    <input
                      id="fullName"
                      value={form.fullName}
                      onChange={(e) =>
                        setForm({ ...form, fullName: e.target.value })
                      }
                      required
                      placeholder="Ex. : Sami Trabelsi"
                      className={inputClass}
                    />
                  </div>

                  <div>
                    <label htmlFor="email" className="mb-1 block">
                      Email *
                    </label>
                    <input
                      id="email"
                      type="email"
                      value={form.email}
                      onChange={(e) =>
                        setForm({ ...form, email: e.target.value })
                      }
                      required
                      placeholder="Ex. : devops@cloudops.tn"
                      className={inputClass}
                    />
                  </div>

                  <div>
                    <label htmlFor="password" className="mb-1 block">
                      Mot de passe *
                    </label>
                    <input
                      id="password"
                      type="password"
                      minLength={6}
                      value={form.password}
                      onChange={(e) =>
                        setForm({ ...form, password: e.target.value })
                      }
                      required
                      placeholder="6 caractères minimum"
                      className={inputClass}
                    />
                  </div>

                  <div>
                    <label htmlFor="role" className="mb-1 block">
                      Rôle *
                    </label>
                    <select
                      id="role"
                      value={form.role}
                      onChange={(e) =>
                        setForm({ ...form, role: e.target.value as Role })
                      }
                      className={inputClass}
                    >
                      {ROLES.map((role) => (
                        <option key={role} value={role}>
                          {role}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={submitting}
                  className="rounded bg-blue-600 px-4 py-2 text-white disabled:opacity-50"
                >
                  {submitting ? 'Enregistrement...' : 'Créer'}
                </button>
              </form>

              {actionError && (
                <p className="mb-4 rounded bg-red-100 p-3 text-red-700">
                  {actionError}
                </p>
              )}

              {loading && <p>Chargement...</p>}

              {error && (
                <p className="mb-4 rounded bg-red-100 p-3 text-red-700">
                  {error}
                </p>
              )}

              {/* ---------- Liste ---------- */}
              {users.length > 0 && (
                <table className="w-full overflow-hidden rounded-xl bg-white text-left shadow-sm">
                  <thead>
                    <tr className="border-b bg-gray-100 text-gray-800">
                      <th className="p-3">ID</th>
                      <th className="p-3">Nom</th>
                      <th className="p-3">Email</th>
                      <th className="p-3">Rôle</th>
                      <th className="p-3">Créé le</th>
                      <th className="p-3">Action</th>
                    </tr>
                  </thead>
                  <tbody>
                    {users.map((item) => {
                      const isMe = item.id === currentUser?.id;

                      return (
                        <tr key={item.id} className="border-b">
                          <td className="p-3">{item.id}</td>
                          <td className="p-3 font-medium">
                            {item.fullName}
                            {isMe && (
                              <span className="ml-2 text-xs text-slate-500">
                                (vous)
                              </span>
                            )}
                          </td>
                          <td className="p-3">{item.email}</td>
                          <td className="p-3">
                            {isMe ? (
                              <span
                                className={`rounded-full px-3 py-1 text-xs font-semibold ${ROLE_STYLES[item.role]}`}
                              >
                                {item.role}
                              </span>
                            ) : (
                              <select
                                value={item.role}
                                onChange={(e) =>
                                  handleRoleChange(item, e.target.value as Role)
                                }
                                className="rounded border border-gray-300 bg-white p-1 text-sm"
                              >
                                {ROLES.map((role) => (
                                  <option key={role} value={role}>
                                    {role}
                                  </option>
                                ))}
                              </select>
                            )}
                          </td>
                          <td className="p-3">
                            {new Date(item.createdAt).toLocaleDateString(
                              'fr-FR',
                            )}
                          </td>
                          <td className="p-3">
                            {!isMe && (
                              <button
                                onClick={() => handleDelete(item)}
                                className="rounded bg-red-600 px-3 py-1 text-white"
                              >
                                Supprimer
                              </button>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              )}
            </>
          )}
        </div>
      </DashboardLayout>
    </ProtectedRoute>
  );
}