'use client';

import { useEffect, useState, type FormEvent } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import ProtectedRoute from '@/components/ProtectedRoute';
import DashboardLayout from '@/components/DashboardLayout';
import CanManage from '@/components/CanManage';
import { api, ApiError, type Server, type ServerStatus } from '@/lib/api';
import type { Project } from '@/types/project';
import type { Environment } from '@/types/environment';

type Role = 'ADMIN' | 'DEVOPS' | 'VIEWER';

type MemberUser = {
  id: number;
  fullName: string;
  email: string;
  role: Role;
};

// Réponse de GET /projects/:id/members
type Member = {
  id: number;
  userId: number;
  projectId: number;
  joinedAt: string;
  user: MemberUser;
};

const STATUS_STYLES: Record<ServerStatus, string> = {
  RUNNING: 'bg-green-100 text-green-700',
  STOPPED: 'bg-gray-200 text-gray-700',
  MAINTENANCE: 'bg-yellow-100 text-yellow-700',
  ERROR: 'bg-red-100 text-red-700',
};

const ROLE_STYLES: Record<Role, string> = {
  ADMIN: 'bg-red-100 text-red-700',
  DEVOPS: 'bg-blue-100 text-blue-700',
  VIEWER: 'bg-slate-200 text-slate-700',
};

function errorText(err: unknown, fallback: string) {
  return err instanceof ApiError ? err.message : fallback;
}

export default function ProjectDetailPage() {
  const params = useParams<{ id: string }>();
  const projectId = Number(params.id);

  const [project, setProject] = useState<Project | null>(null);
  const [environments, setEnvironments] = useState<Environment[]>([]);
  const [servers, setServers] = useState<Server[]>([]);
  const [members, setMembers] = useState<Member[]>([]);
  // Liste des utilisateurs : seulement disponible pour l'ADMIN (GET /users)
  const [users, setUsers] = useState<MemberUser[] | null>(null);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [selectedUserId, setSelectedUserId] = useState('');
  const [memberError, setMemberError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  // Charger le projet et tout ce qui lui est lié
  useEffect(() => {
    if (!Number.isInteger(projectId) || projectId < 1) {
      setError('Identifiant de projet invalide');
      setLoading(false);
      return;
    }

    Promise.all([
      api.get<Project>(`/projects/${projectId}`),
      api.get<Environment[]>(`/environments?projectId=${projectId}`),
      api.get<Server[]>('/servers'),
      api.get<Member[]>(`/projects/${projectId}/members`),
    ])
      .then(([projectData, envData, serverData, memberData]) => {
        setProject(projectData);
        setEnvironments(envData);
        setServers(serverData.filter((s) => s.projectId === projectId));
        setMembers(memberData);
      })
      .catch((err) =>
        setError(errorText(err, 'Impossible de charger le projet')),
      )
      .finally(() => setLoading(false));

    // Facultatif : si l'utilisateur n'est pas ADMIN, le backend répond 403
    // et on affichera un champ « ID utilisateur » à la place de la liste.
    api
      .get<MemberUser[]>('/users')
      .then(setUsers)
      .catch(() => setUsers(null));
  }, [projectId]);

  async function handleAddMember(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setMemberError(null);
    setSubmitting(true);

    try {
      const created = await api.post<Member>(`/projects/${projectId}/members`, {
        userId: Number(selectedUserId),
      });
      setMembers((previous) => [...previous, created]);
      setSelectedUserId('');
    } catch (err) {
      setMemberError(errorText(err, 'Ajout impossible'));
    } finally {
      setSubmitting(false);
    }
  }

  async function handleRemoveMember(member: Member) {
    if (!window.confirm(`Retirer « ${member.user.fullName} » de ce projet ?`)) {
      return;
    }

    setMemberError(null);
    try {
      await api.delete(`/projects/${projectId}/members/${member.userId}`);
      setMembers((previous) => previous.filter((m) => m.id !== member.id));
    } catch (err) {
      setMemberError(errorText(err, 'Retrait impossible'));
    }
  }

  // Utilisateurs qui ne sont pas encore membres (pour la liste déroulante)
  const availableUsers = (users ?? []).filter(
    (u) => !members.some((m) => m.userId === u.id),
  );

  const cardClass = 'rounded-xl bg-white p-6 shadow-sm';

  return (
    <ProtectedRoute>
      <DashboardLayout>
        <div className="max-w-6xl text-slate-800">
          <Link
            href="/projects"
            className="text-sm text-blue-600 hover:underline"
          >
            ← Retour aux projets
          </Link>

          {loading && <p className="mt-6">Chargement...</p>}

          {error && (
            <p className="mt-6 rounded bg-red-100 p-3 text-red-700">{error}</p>
          )}

          {project && (
            <>
              {/* ---------- Infos ---------- */}
              <div className="mb-8 mt-4">
                <h1 className="text-3xl font-bold">{project.name}</h1>
                <p className="mt-2 text-slate-600">
                  {project.description ?? 'Aucune description'}
                </p>
                <p className="mt-1 text-sm text-slate-500">
                  Projet n° {project.id} · créé le{' '}
                  {new Date(project.createdAt).toLocaleDateString('fr-FR')}
                </p>
              </div>

              <div className="mb-8 grid grid-cols-1 gap-4 md:grid-cols-3">
                <div className={cardClass}>
                  <p className="text-sm text-slate-500">Environnements</p>
                  <p className="mt-2 text-3xl font-bold">
                    {environments.length}
                  </p>
                </div>
                <div className={cardClass}>
                  <p className="text-sm text-slate-500">Serveurs</p>
                  <p className="mt-2 text-3xl font-bold">{servers.length}</p>
                </div>
                <div className={cardClass}>
                  <p className="text-sm text-slate-500">Membres</p>
                  <p className="mt-2 text-3xl font-bold">{members.length}</p>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-6 xl:grid-cols-2">
                {/* ---------- Environnements ---------- */}
                <section className={cardClass}>
                  <h2 className="mb-4 text-xl font-semibold">Environnements</h2>
                  {environments.length === 0 ? (
                    <p className="text-slate-500">Aucun environnement.</p>
                  ) : (
                    <ul className="flex flex-wrap gap-2">
                      {environments.map((env) => (
                        <li
                          key={env.id}
                          className="rounded-full bg-blue-50 px-4 py-1 text-sm font-medium text-blue-700"
                        >
                          {env.name}
                        </li>
                      ))}
                    </ul>
                  )}
                </section>

                {/* ---------- Serveurs ---------- */}
                <section className={cardClass}>
                  <h2 className="mb-4 text-xl font-semibold">Serveurs</h2>
                  {servers.length === 0 ? (
                    <p className="text-slate-500">Aucun serveur.</p>
                  ) : (
                    <ul className="divide-y">
                      {servers.map((server) => (
                        <li
                          key={server.id}
                          className="flex items-center justify-between py-2"
                        >
                          <div>
                            <p className="font-medium">{server.name}</p>
                            <p className="text-xs text-slate-500">
                              {server.provider} · {server.region} ·{' '}
                              {server.ipAddress}
                            </p>
                          </div>
                          <span
                            className={`rounded-full px-3 py-1 text-xs font-semibold ${STATUS_STYLES[server.status]}`}
                          >
                            {server.status}
                          </span>
                        </li>
                      ))}
                    </ul>
                  )}
                </section>
              </div>

              {/* ---------- Membres ---------- */}
              <section className={`${cardClass} mt-6`}>
                <h2 className="mb-4 text-xl font-semibold">Membres</h2>

                {memberError && (
                  <p className="mb-4 rounded bg-red-100 p-3 text-red-700">
                    {memberError}
                  </p>
                )}

                <CanManage>
                  <form
                    onSubmit={handleAddMember}
                    className="mb-6 flex flex-wrap items-end gap-3"
                  >
                    <div>
                      <label htmlFor="userId" className="mb-1 block text-sm">
                        {users ? 'Utilisateur' : 'ID de l’utilisateur'}
                      </label>
                      {users ? (
                        <select
                          id="userId"
                          value={selectedUserId}
                          onChange={(e) => setSelectedUserId(e.target.value)}
                          required
                          className="rounded border border-gray-400 bg-white p-2"
                        >
                          <option value="">Choisir un utilisateur</option>
                          {availableUsers.map((u) => (
                            <option key={u.id} value={u.id}>
                              {u.fullName} ({u.email})
                            </option>
                          ))}
                        </select>
                      ) : (
                        <input
                          id="userId"
                          type="number"
                          min={1}
                          value={selectedUserId}
                          onChange={(e) => setSelectedUserId(e.target.value)}
                          required
                          placeholder="Ex. : 3"
                          className="w-40 rounded border border-gray-400 bg-white p-2"
                        />
                      )}
                    </div>
                    <button
                      type="submit"
                      disabled={submitting}
                      className="rounded bg-blue-600 px-4 py-2 text-white disabled:opacity-50"
                    >
                      {submitting ? 'Ajout...' : 'Ajouter au projet'}
                    </button>
                  </form>
                </CanManage>

                {members.length === 0 ? (
                  <p className="text-slate-500">Aucun membre pour le moment.</p>
                ) : (
                  <table className="w-full text-left">
                    <thead>
                      <tr className="border-b bg-gray-100 text-gray-800">
                        <th className="p-3">Nom</th>
                        <th className="p-3">Email</th>
                        <th className="p-3">Rôle</th>
                        <th className="p-3">Ajouté le</th>
                        <CanManage>
                          <th className="p-3">Action</th>
                        </CanManage>
                      </tr>
                    </thead>
                    <tbody>
                      {members.map((member) => (
                        <tr key={member.id} className="border-b">
                          <td className="p-3 font-medium">
                            {member.user.fullName}
                          </td>
                          <td className="p-3">{member.user.email}</td>
                          <td className="p-3">
                            <span
                              className={`rounded-full px-3 py-1 text-xs font-semibold ${ROLE_STYLES[member.user.role]}`}
                            >
                              {member.user.role}
                            </span>
                          </td>
                          <td className="p-3">
                            {new Date(member.joinedAt).toLocaleDateString(
                              'fr-FR',
                            )}
                          </td>
                          <CanManage>
                            <td className="p-3">
                              <button
                                onClick={() => handleRemoveMember(member)}
                                className="rounded bg-red-600 px-3 py-1 text-white"
                              >
                                Retirer
                              </button>
                            </td>
                          </CanManage>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                )}
              </section>
            </>
          )}
        </div>
      </DashboardLayout>
    </ProtectedRoute>
  );
}