'use client';

import { useEffect, useState, type FormEvent } from 'react';
import Link from 'next/link';
import ProtectedRoute from '@/components/ProtectedRoute';
import DashboardLayout from '@/components/DashboardLayout';
import CanManage from '@/components/CanManage';
import { api, ApiError, type Server, type ServerStatus } from '@/lib/api';
import type { Project } from '@/types/project';

// Le backend renvoie aussi le projet lié à chaque serveur
type ServerWithProject = Server & { project?: Project };

const STATUSES: ServerStatus[] = ['RUNNING', 'STOPPED', 'MAINTENANCE', 'ERROR'];

// Couleur du badge selon le statut
const STATUS_STYLES: Record<ServerStatus, string> = {
  RUNNING: 'bg-green-100 text-green-700',
  STOPPED: 'bg-gray-200 text-gray-700',
  MAINTENANCE: 'bg-yellow-100 text-yellow-700',
  ERROR: 'bg-red-100 text-red-700',
};

const EMPTY_FORM = {
  name: '',
  provider: '',
  region: '',
  cpu: '',
  ram: '',
  storage: '',
  ipAddress: '',
  projectId: '',
  status: 'STOPPED' as ServerStatus,
};

export default function ServersPage() {
  const [servers, setServers] = useState<ServerWithProject[]>([]);
  const [projects, setProjects] = useState<Project[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Filtres (côté client)
  const [projectFilter, setProjectFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');

  // Formulaire (création ou modification)
  const [form, setForm] = useState(EMPTY_FORM);
  const [formErrors, setFormErrors] = useState<string[]>([]);
  const [submitting, setSubmitting] = useState(false);
  // Serveur en cours de modification (null = mode création)
  const [editingId, setEditingId] = useState<number | null>(null);
  // Erreur d'une action dans le tableau (ex. suppression refusée 409)
  const [actionError, setActionError] = useState<string | null>(null);

  // Charger les serveurs et les projets au démarrage
  useEffect(() => {
    Promise.all([
      api.get<ServerWithProject[]>('/servers'),
      api.get<Project[]>('/projects'),
    ])
      .then(([serversData, projectsData]) => {
        setServers(serversData);
        setProjects(projectsData);
      })
      .catch((err) =>
        setError(
          err instanceof ApiError
            ? err.message
            : 'Impossible de charger les serveurs',
        ),
      )
      .finally(() => setLoading(false));
  }, []);

  // Mettre à jour un champ du formulaire
  function updateField(field: keyof typeof EMPTY_FORM, value: string) {
    setForm((previous) => ({ ...previous, [field]: value }));
  }

  // Créer un serveur, ou enregistrer la modification
  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setFormErrors([]);
    setSubmitting(true);

    const body = {
      name: form.name.trim(),
      provider: form.provider.trim(),
      region: form.region.trim(),
      cpu: Number(form.cpu),
      ram: Number(form.ram),
      storage: Number(form.storage),
      ipAddress: form.ipAddress.trim(),
      projectId: Number(form.projectId),
      status: form.status,
    };

    try {
      if (editingId === null) {
        const created = await api.post<ServerWithProject>('/servers', body);
        setServers((previous) => [...previous, created]);
      } else {
        const updated = await api.patch<ServerWithProject>(
          `/servers/${editingId}`,
          body,
        );
        replaceServer(updated);
        setEditingId(null);
      }
      setForm(EMPTY_FORM);
    } catch (err) {
      setFormErrors(
        err instanceof ApiError ? err.messages : ['Une erreur est survenue'],
      );
    } finally {
      setSubmitting(false);
    }
  }

  function replaceServer(updated: ServerWithProject) {
    setServers((previous) =>
      previous.map((item) => (item.id === updated.id ? updated : item)),
    );
  }

  // Remplir le formulaire avec le serveur à modifier
  function startEdit(server: ServerWithProject) {
    setEditingId(server.id);
    setFormErrors([]);
    setForm({
      name: server.name,
      provider: server.provider,
      region: server.region,
      cpu: String(server.cpu),
      ram: String(server.ram),
      storage: String(server.storage),
      ipAddress: server.ipAddress,
      projectId: String(server.projectId),
      status: server.status,
    });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  function cancelEdit() {
    setEditingId(null);
    setFormErrors([]);
    setForm(EMPTY_FORM);
  }

  // Changer seulement le statut (PATCH /servers/:id/status)
  async function handleStatusChange(
    server: ServerWithProject,
    status: ServerStatus,
  ) {
    setActionError(null);
    try {
      const updated = await api.patch<ServerWithProject>(
        `/servers/${server.id}/status`,
        { status },
      );
      replaceServer(updated);
    } catch (err) {
      setActionError(
        err instanceof ApiError
          ? err.message
          : 'Changement de statut impossible',
      );
    }
  }

  // Supprimer après confirmation (409 si le serveur a encore des liens)
  async function handleDelete(server: ServerWithProject) {
    if (!window.confirm(`Supprimer le serveur « ${server.name} » ?`)) {
      return;
    }

    setActionError(null);
    try {
      await api.delete(`/servers/${server.id}`);
      setServers((previous) =>
        previous.filter((item) => item.id !== server.id),
      );
      if (editingId === server.id) cancelEdit();
    } catch (err) {
      setActionError(
        err instanceof ApiError ? err.message : 'Suppression impossible',
      );
    }
  }

  const visibleServers = servers.filter(
    (server) =>
      (!projectFilter || server.projectId === Number(projectFilter)) &&
      (!statusFilter || server.status === statusFilter),
  );

  const inputClass = 'w-full rounded border border-gray-400 bg-white p-2';

  return (
    <ProtectedRoute>
      <DashboardLayout>
        <div className="max-w-6xl text-slate-800">
          <h1 className="mb-6 text-3xl font-bold">Serveurs</h1>

          {/* Formulaire visible seulement pour ADMIN et DEVOPS */}
          <CanManage>
            <form
              onSubmit={handleSubmit}
              className="mb-8 space-y-4 rounded-xl bg-white p-6 shadow-sm"
            >
              <h2 className="text-lg font-semibold">
                {editingId === null
                  ? 'Nouveau serveur'
                  : `Modifier le serveur n° ${editingId}`}
              </h2>

              {formErrors.length > 0 && (
                <ul className="rounded bg-red-100 p-3 text-red-700">
                  {formErrors.map((message) => (
                    <li key={message}>{message}</li>
                  ))}
                </ul>
              )}

              <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
                <div>
                  <label htmlFor="name" className="mb-1 block">
                    Nom *
                  </label>
                  <input
                    id="name"
                    value={form.name}
                    onChange={(e) => updateField('name', e.target.value)}
                    required
                    placeholder="Ex. : Web Server 01"
                    className={inputClass}
                  />
                </div>

                <div>
                  <label htmlFor="provider" className="mb-1 block">
                    Fournisseur *
                  </label>
                  <input
                    id="provider"
                    value={form.provider}
                    onChange={(e) => updateField('provider', e.target.value)}
                    required
                    placeholder="Ex. : AWS, Azure, OVH"
                    className={inputClass}
                  />
                </div>

                <div>
                  <label htmlFor="region" className="mb-1 block">
                    Région *
                  </label>
                  <input
                    id="region"
                    value={form.region}
                    onChange={(e) => updateField('region', e.target.value)}
                    required
                    placeholder="Ex. : eu-west-1"
                    className={inputClass}
                  />
                </div>

                <div>
                  <label htmlFor="cpu" className="mb-1 block">
                    CPU (cœurs) *
                  </label>
                  <input
                    id="cpu"
                    type="number"
                    min={1}
                    value={form.cpu}
                    onChange={(e) => updateField('cpu', e.target.value)}
                    required
                    placeholder="Ex. : 4"
                    className={inputClass}
                  />
                </div>

                <div>
                  <label htmlFor="ram" className="mb-1 block">
                    RAM (Go) *
                  </label>
                  <input
                    id="ram"
                    type="number"
                    min={1}
                    value={form.ram}
                    onChange={(e) => updateField('ram', e.target.value)}
                    required
                    placeholder="Ex. : 16"
                    className={inputClass}
                  />
                </div>

                <div>
                  <label htmlFor="storage" className="mb-1 block">
                    Stockage (Go) *
                  </label>
                  <input
                    id="storage"
                    type="number"
                    min={1}
                    value={form.storage}
                    onChange={(e) => updateField('storage', e.target.value)}
                    required
                    placeholder="Ex. : 500"
                    className={inputClass}
                  />
                </div>

                <div>
                  <label htmlFor="ipAddress" className="mb-1 block">
                    Adresse IP *
                  </label>
                  <input
                    id="ipAddress"
                    value={form.ipAddress}
                    onChange={(e) => updateField('ipAddress', e.target.value)}
                    required
                    placeholder="Ex. : 192.168.1.10"
                    className={inputClass}
                  />
                </div>

                <div>
                  <label htmlFor="projectId" className="mb-1 block">
                    Projet *
                  </label>
                  <select
                    id="projectId"
                    value={form.projectId}
                    onChange={(e) => updateField('projectId', e.target.value)}
                    required
                    className={inputClass}
                  >
                    <option value="">Choisir un projet</option>
                    {projects.map((project) => (
                      <option key={project.id} value={project.id}>
                        {project.name} (n° {project.id})
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label htmlFor="status" className="mb-1 block">
                    Statut
                  </label>
                  <select
                    id="status"
                    value={form.status}
                    onChange={(e) => updateField('status', e.target.value)}
                    className={inputClass}
                  >
                    {STATUSES.map((status) => (
                      <option key={status} value={status}>
                        {status}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="flex gap-2">
                <button
                  type="submit"
                  disabled={submitting}
                  className="rounded bg-blue-600 px-4 py-2 text-white disabled:opacity-50"
                >
                  {submitting
                    ? 'Enregistrement...'
                    : editingId === null
                      ? 'Créer'
                      : 'Enregistrer'}
                </button>

                {editingId !== null && (
                  <button
                    type="button"
                    onClick={cancelEdit}
                    className="rounded bg-gray-300 px-4 py-2 text-gray-800"
                  >
                    Annuler
                  </button>
                )}
              </div>
            </form>
          </CanManage>

          {/* Filtres */}
          <div className="mb-6 flex flex-wrap gap-4">
            <div>
              <label htmlFor="projectFilter" className="mb-1 block">
                Filtrer par projet
              </label>
              <select
                id="projectFilter"
                value={projectFilter}
                onChange={(e) => setProjectFilter(e.target.value)}
                className="rounded border border-gray-400 bg-white p-2"
              >
                <option value="">Tous les projets</option>
                {projects.map((project) => (
                  <option key={project.id} value={project.id}>
                    {project.name} (n° {project.id})
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="statusFilter" className="mb-1 block">
                Filtrer par statut
              </label>
              <select
                id="statusFilter"
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                className="rounded border border-gray-400 bg-white p-2"
              >
                <option value="">Tous les statuts</option>
                {STATUSES.map((status) => (
                  <option key={status} value={status}>
                    {status}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {loading && <p>Chargement...</p>}

          {error && (
            <p className="mb-4 rounded bg-red-100 p-3 text-red-700">{error}</p>
          )}

          {actionError && (
            <p className="mb-4 rounded bg-red-100 p-3 text-red-700">
              {actionError}
            </p>
          )}

          {!loading && !error && visibleServers.length === 0 && (
            <p>Aucun serveur pour le moment.</p>
          )}

          {visibleServers.length > 0 && (
            <table className="w-full overflow-hidden rounded-xl bg-white text-left shadow-sm">
              <thead>
                <tr className="border-b bg-gray-100 text-gray-800">
                  <th className="p-3">ID</th>
                  <th className="p-3">Nom</th>
                  <th className="p-3">Fournisseur / Région</th>
                  <th className="p-3">CPU / RAM / Stockage</th>
                  <th className="p-3">Adresse IP</th>
                  <th className="p-3">Statut</th>
                  <th className="p-3">Projet</th>
                  <CanManage>
                    <th className="p-3">Actions</th>
                  </CanManage>
                </tr>
              </thead>
              <tbody>
                {visibleServers.map((server) => (
                  <tr key={server.id} className="border-b">
                    <td className="p-3">{server.id}</td>
                                        <td className="p-3 font-medium">
                      <Link
                        href={`/servers/${server.id}`}
                        className="text-blue-600 hover:underline"
                      >
                        {server.name}
                      </Link>
                    </td>
                    <td className="p-3">
                      {server.provider} · {server.region}
                    </td>
                    <td className="p-3">
                      {server.cpu} cœurs · {server.ram} Go · {server.storage} Go
                    </td>
                    <td className="p-3 font-mono text-sm">
                      {server.ipAddress}
                    </td>
                    <td className="p-3">
                      <span
                        className={`rounded-full px-3 py-1 text-sm font-semibold ${STATUS_STYLES[server.status]}`}
                      >
                        {server.status}
                      </span>
                    </td>
                    <td className="p-3">
                      {server.project?.name ?? `Projet n° ${server.projectId}`}
                    </td>
                    <CanManage>
                      <td className="p-3">
                        <div className="flex flex-wrap items-center gap-2">
                          <select
                            aria-label={`Statut de ${server.name}`}
                            value={server.status}
                            onChange={(e) =>
                              handleStatusChange(
                                server,
                                e.target.value as ServerStatus,
                              )
                            }
                            className="rounded border border-gray-300 bg-white p-1 text-sm"
                          >
                            {STATUSES.map((status) => (
                              <option key={status} value={status}>
                                {status}
                              </option>
                            ))}
                          </select>
                          <button
                            onClick={() => startEdit(server)}
                            className="rounded bg-yellow-500 px-3 py-1 text-black"
                          >
                            Modifier
                          </button>
                          <button
                            onClick={() => handleDelete(server)}
                            className="rounded bg-red-600 px-3 py-1 text-white"
                          >
                            Supprimer
                          </button>
                        </div>
                      </td>
                    </CanManage>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </DashboardLayout>
    </ProtectedRoute>
  );
}