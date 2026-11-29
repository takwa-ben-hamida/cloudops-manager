'use client';

import { useEffect, useState, type FormEvent } from 'react';
import ProtectedRoute from '@/components/ProtectedRoute';
import DashboardLayout from '@/components/DashboardLayout';
import CanManage from '@/components/CanManage';
import { api, ApiError } from '@/lib/api';
import type { Environment } from '@/types/environment';
import type { Project } from '@/types/project';

export default function EnvironmentsPage() {
  const [environments, setEnvironments] = useState<Environment[]>([]);
  const [projects, setProjects] = useState<Project[]>([]);
  // Projet choisi dans le filtre ('' = tous les projets)
  const [projectFilter, setProjectFilter] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Champs du formulaire de création
  const [name, setName] = useState('');
  const [projectId, setProjectId] = useState('');
  const [formErrors, setFormErrors] = useState<string[]>([]);
  const [submitting, setSubmitting] = useState(false);
  // Erreur d'une suppression refusée
  const [actionError, setActionError] = useState<string | null>(null);

  // Charger la liste des projets une seule fois (filtre + formulaire)
  useEffect(() => {
    api
      .get<Project[]>('/projects')
      .then(setProjects)
      .catch(() => setProjects([]));
  }, []);

  // Recharger les environnements à chaque changement de filtre
  useEffect(() => {
    const path = projectFilter
      ? `/environments?projectId=${projectFilter}`
      : '/environments';

    api
      .get<Environment[]>(path)
      .then((data) => {
        setEnvironments(data);
        setError(null);
      })
      .catch((err) =>
        setError(
          err instanceof ApiError
            ? err.message
            : 'Impossible de charger les environnements',
        ),
      )
      .finally(() => setLoading(false));
  }, [projectFilter]);

  // Créer un environnement
  async function handleCreate(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setFormErrors([]);
    setSubmitting(true);

    try {
      const created = await api.post<Environment>('/environments', {
        name: name.trim(),
        projectId: Number(projectId),
      });

      // Ajouter le nom du projet pour l'affichage dans le tableau
      const project = projects.find((p) => p.id === created.projectId);
      const visible =
        !projectFilter || Number(projectFilter) === created.projectId;
      if (visible) {
        setEnvironments((previous) => [...previous, { ...created, project }]);
      }

      setName('');
    } catch (err) {
      setFormErrors(
        err instanceof ApiError ? err.messages : ['Une erreur est survenue'],
      );
    } finally {
      setSubmitting(false);
    }
  }

  // Supprimer un environnement après confirmation
  async function handleDelete(environment: Environment) {
    if (
      !window.confirm(`Supprimer l'environnement « ${environment.name} » ?`)
    ) {
      return;
    }

    setActionError(null);
    try {
      await api.delete(`/environments/${environment.id}`);
      setEnvironments((previous) =>
        previous.filter((item) => item.id !== environment.id),
      );
    } catch (err) {
      setActionError(
        err instanceof ApiError
          ? `Suppression impossible : ${err.message}`
          : 'Suppression impossible',
      );
    }
  }

  return (
    <ProtectedRoute>
      <DashboardLayout>
        <div className="max-w-5xl text-slate-800">
          <h1 className="mb-6 text-3xl font-bold">Environnements</h1>

          {/* Formulaire visible seulement pour ADMIN et DEVOPS */}
          <CanManage>
            <form
              onSubmit={handleCreate}
              className="mb-8 space-y-4 rounded-xl bg-white p-6 shadow-sm"
            >
              <h2 className="text-lg font-semibold">Nouvel environnement</h2>

              {formErrors.length > 0 && (
                <ul className="rounded bg-red-100 p-3 text-red-700">
                  {formErrors.map((message) => (
                    <li key={message}>{message}</li>
                  ))}
                </ul>
              )}

              <div>
                <label htmlFor="name" className="mb-1 block">
                  Nom *
                </label>
                <input
                  id="name"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  required
                  placeholder="Ex. : dev, test, prod"
                  className="w-full rounded border border-gray-400 bg-white p-2"
                />
              </div>

              <div>
                <label htmlFor="projectId" className="mb-1 block">
                  Projet *
                </label>
                <select
                  id="projectId"
                  value={projectId}
                  onChange={(e) => setProjectId(e.target.value)}
                  required
                  className="w-full rounded border border-gray-400 bg-white p-2"
                >
                  <option value="" className="text-black">
                    Choisir un projet
                  </option>
                  {projects.map((project) => (
                    <option
                      key={project.id}
                      value={project.id}
                      className="text-black"
                    >
                      {project.name} (n° {project.id})
                    </option>
                  ))}
                </select>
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

          <div className="mb-6">
            <label htmlFor="projectFilter" className="mb-1 block">
              Filtrer par projet
            </label>
            <select
              id="projectFilter"
              value={projectFilter}
              onChange={(e) => setProjectFilter(e.target.value)}
              className="rounded border border-gray-400 bg-white p-2"
            >
              <option value="" className="text-black">
                Tous les projets
              </option>
              {projects.map((project) => (
                <option
                  key={project.id}
                  value={project.id}
                  className="text-black"
                >
                  {project.name} (n° {project.id})
                </option>
              ))}
            </select>
          </div>

          {actionError && (
            <p className="mb-4 rounded bg-red-100 p-3 text-red-700">
              {actionError}
            </p>
          )}

          {loading && <p>Chargement...</p>}

          {error && (
            <p className="mb-4 rounded bg-red-100 p-3 text-red-700">{error}</p>
          )}

          {!loading && !error && environments.length === 0 && (
            <p>Aucun environnement pour le moment.</p>
          )}

          {environments.length > 0 && (
            <table className="w-full overflow-hidden rounded-xl bg-white text-left shadow-sm">
              <thead>
                <tr className="border-b bg-gray-100 text-gray-800">
                  <th className="p-3">ID</th>
                  <th className="p-3">Nom</th>
                  <th className="p-3">Projet</th>
                  <th className="p-3">Créé le</th>
                  <CanManage>
                    <th className="p-3">Actions</th>
                  </CanManage>
                </tr>
              </thead>
              <tbody>
                {environments.map((environment) => (
                  <tr key={environment.id} className="border-b">
                    <td className="p-3">{environment.id}</td>
                    <td className="p-3 font-medium">{environment.name}</td>
                    <td className="p-3">
                      {environment.project?.name ??
                        `Projet n° ${environment.projectId}`}
                    </td>
                    <td className="p-3">
                      {new Date(environment.createdAt).toLocaleDateString(
                        'fr-FR',
                      )}
                    </td>
                    <CanManage>
                      <td className="p-3">
                        <button
                          onClick={() => handleDelete(environment)}
                          className="rounded bg-red-600 px-3 py-1 text-white"
                        >
                          Supprimer
                        </button>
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