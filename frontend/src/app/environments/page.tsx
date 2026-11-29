'use client';

import { useEffect, useState } from 'react';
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

  // Charger la liste des projets une seule fois (pour le filtre)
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

  return (
    <main className="mx-auto max-w-4xl p-8">
      <h1 className="mb-6 text-2xl font-bold">Environnements</h1>

      <div className="mb-6">
        <label htmlFor="projectFilter" className="mb-1 block">
          Filtrer par projet
        </label>
        <select
          id="projectFilter"
          value={projectFilter}
          onChange={(e) => setProjectFilter(e.target.value)}
          className="rounded border border-gray-400 bg-transparent p-2"
        >
          <option value="" className="text-black">
            Tous les projets
          </option>
          {projects.map((project) => (
            <option key={project.id} value={project.id} className="text-black">
              {project.name} (n° {project.id})
            </option>
          ))}
        </select>
      </div>

      {loading && <p>Chargement...</p>}

      {error && (
        <p className="mb-4 rounded bg-red-100 p-3 text-red-700">{error}</p>
      )}

      {!loading && !error && environments.length === 0 && (
        <p>Aucun environnement pour le moment.</p>
      )}

      {environments.length > 0 && (
        <table className="w-full border-collapse text-left">
          <thead>
            <tr className="border-b bg-gray-100 text-gray-800">
              <th className="p-3">ID</th>
              <th className="p-3">Nom</th>
              <th className="p-3">Projet</th>
              <th className="p-3">Créé le</th>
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
                  {new Date(environment.createdAt).toLocaleDateString('fr-FR')}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </main>
  );
}