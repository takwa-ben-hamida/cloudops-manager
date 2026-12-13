'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import ProtectedRoute from '@/components/ProtectedRoute';
import DashboardLayout from '@/components/DashboardLayout';
import CanManage from '@/components/CanManage';
import AdminOnly from '@/components/AdminOnly';
import { api, ApiError } from '@/lib/api';
import type { Project } from '@/types/project';
import ProjectForm, { type ProjectFormValues } from './ProjectForm';

export default function ProjectsPage() {
  const [projects, setProjects] = useState<Project[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  // Projet en cours de modification (null = aucun)
  const [editing, setEditing] = useState<Project | null>(null);
  // Erreur d'une action (ex. suppression refusée)
  const [actionError, setActionError] = useState<string | null>(null);

  // Charger la liste des projets au démarrage de la page
  useEffect(() => {
    api
      .get<Project[]>('/projects')
      .then(setProjects)
      .catch((err) =>
        setError(
          err instanceof ApiError
            ? err.message
            : 'Impossible de charger les projets',
        ),
      )
      .finally(() => setLoading(false));
  }, []);

  // Créer un projet puis l'ajouter à la liste
  async function handleCreate(values: ProjectFormValues) {
    const created = await api.post<Project>('/projects', values);
    setProjects((previous) => [...previous, created]);
  }

  // Modifier le projet sélectionné puis mettre à jour la liste
  async function handleUpdate(values: ProjectFormValues) {
    if (!editing) return;
    const updated = await api.patch<Project>(
      `/projects/${editing.id}`,
      values,
    );
    setProjects((previous) =>
      previous.map((project) =>
        project.id === updated.id ? updated : project,
      ),
    );
    setEditing(null);
  }

  // Supprimer un projet après confirmation (ADMIN seulement)
  async function handleDelete(project: Project) {
    if (!window.confirm(`Supprimer le projet « ${project.name} » ?`)) {
      return;
    }

    setActionError(null);
    try {
      await api.delete(`/projects/${project.id}`);
      setProjects((previous) =>
        previous.filter((item) => item.id !== project.id),
      );
      if (editing?.id === project.id) {
        setEditing(null);
      }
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
          <h1 className="mb-6 text-3xl font-bold">Projets</h1>

          {/* Formulaire visible seulement pour ADMIN et DEVOPS */}
          <CanManage>
            {editing ? (
              <ProjectForm
                key={editing.id}
                title={`Modifier le projet n° ${editing.id}`}
                submitLabel="Enregistrer"
                initialValues={{
                  name: editing.name,
                  description: editing.description ?? undefined,
                }}
                onSubmit={handleUpdate}
                onCancel={() => setEditing(null)}
              />
            ) : (
              <ProjectForm
                title="Nouveau projet"
                submitLabel="Créer"
                onSubmit={handleCreate}
              />
            )}
          </CanManage>

          {actionError && (
            <p className="mb-4 rounded bg-red-100 p-3 text-red-700">
              {actionError}
            </p>
          )}

          {loading && <p>Chargement...</p>}

          {error && (
            <p className="mb-4 rounded bg-red-100 p-3 text-red-700">{error}</p>
          )}

          {!loading && !error && projects.length === 0 && (
            <p>Aucun projet pour le moment.</p>
          )}

          {projects.length > 0 && (
            <table className="w-full overflow-hidden rounded-xl bg-white text-left shadow-sm">
              <thead>
                <tr className="border-b bg-gray-100 text-gray-800">
                  <th className="p-3">ID</th>
                  <th className="p-3">Nom</th>
                  <th className="p-3">Description</th>
                  <th className="p-3">Créé le</th>
                  <CanManage>
                    <th className="p-3">Actions</th>
                  </CanManage>
                </tr>
              </thead>
              <tbody>
                {projects.map((project) => (
                  <tr key={project.id} className="border-b">
                    <td className="p-3">{project.id}</td>
                    <td className="p-3 font-medium">
                      <Link
                        href={`/projects/${project.id}`}
                        className="text-blue-600 hover:underline"
                      >
                        {project.name}
                      </Link>
                    </td>
                    <td className="p-3">{project.description ?? '-'}</td>
                    <td className="p-3">
                      {new Date(project.createdAt).toLocaleDateString('fr-FR')}
                    </td>
                    <CanManage>
                      <td className="flex gap-2 p-3">
                        <button
                          onClick={() => setEditing(project)}
                          className="rounded bg-yellow-500 px-3 py-1 text-black"
                        >
                          Modifier
                        </button>
                        <AdminOnly>
                          <button
                            onClick={() => handleDelete(project)}
                            className="rounded bg-red-600 px-3 py-1 text-white"
                          >
                            Supprimer
                          </button>
                        </AdminOnly>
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