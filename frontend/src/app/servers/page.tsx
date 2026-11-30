'use client';

import { useEffect, useState, type FormEvent } from 'react';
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

  // Formulaire de création
  const [form, setForm] = useState(EMPTY_FORM);
  const [formErrors, setFormErrors] = useState<string[]>([]);
  const [submitting, setSubmitting] = useState(false);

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

  // Créer un serveur
  async function handleCreate(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setFormErrors([]);
    setSubmitting(true);

    try {
      const created = await api.post<ServerWithProject>('/servers', {
        name: form.name.trim(),
        provider: form.provider.trim(),
        region: form.region.trim(),
        cpu: Number(form.cpu),
        ram: Number(form.ram),
        storage: Number(form.storage),
        ipAddress: form.ipAddress.trim(),
        projectId: Number(form.projectId),
        status: form.status,
      });
      setServers((previous) => [...previous, created]);
      setForm(EMPTY_FORM);
    } catch (err) {
      setFormErrors(
        err instanceof ApiError ? err.messages : ['Une erreur est survenue'],
      );
    } finally {
      setSubmitting(false);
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
              onSubmit={handleCreate}
              className="mb-8 space-y-4 rounded-xl bg-white p-6 shadow-sm"
            >
              <h2 className="text-lg font-semibold">Nouveau serveur</h2>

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

              <button
                type="submit"
                disabled={submitting}
                className="rounded bg-blue-600 px-4 py-2 text-white disabled:opacity-50"
              >
                {submitting ? 'Enregistrement...' : 'Créer'}
              </button>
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
                </tr>
              </thead>
              <tbody>
                {visibleServers.map((server) => (
                  <tr key={server.id} className="border-b">
                    <td className="p-3">{server.id}</td>
                    <td className="p-3 font-medium">{server.name}</td>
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