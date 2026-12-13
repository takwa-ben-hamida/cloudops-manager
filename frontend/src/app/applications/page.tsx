
'use client';

import { useEffect, useState, type FormEvent } from 'react';

import ProtectedRoute from '@/components/ProtectedRoute';
import DashboardLayout from '@/components/DashboardLayout';
import Button from '@/components/Button';
import Input from '@/components/Input';
import Table from '@/components/Table';
import Loading from '@/components/Loading';

import { useAuth } from '@/context/AuthContext';

import {
  getApplications,
  createApplication,
  updateApplication,
  updateApplicationStatus,
  deleteApplication,
  getServers,
  getEnvironments,
  type Application,
  type ApplicationStatus,
  type Server,
  type Environment,
  type ApplicationFilters,
  type CreateApplicationData,
} from '@/lib/api';

export default function ApplicationsPage() {
  const { user } = useAuth();
  const canManage = user?.role === 'ADMIN' || user?.role === 'DEVOPS';

  const [applications, setApplications] = useState<Application[]>([]);
  const [servers, setServers] = useState<Server[]>([]);
  const [environments, setEnvironments] = useState<Environment[]>([]);

  const [isLoading, setIsLoading] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState<number | null>(null);

  const [name, setName] = useState('');
  const [version, setVersion] = useState('');
  const [serverId, setServerId] = useState('');
  const [environmentId, setEnvironmentId] = useState('');
  const [status, setStatus] = useState<ApplicationStatus>('STOPPED');

  const [filterServerId, setFilterServerId] = useState('');
  const [filterEnvironmentId, setFilterEnvironmentId] = useState('');
  const [filterStatus, setFilterStatus] = useState('');

  const [error, setError] = useState('');

  const loadData = async (filters?: ApplicationFilters) => {
    try {
      setError('');

      const [applicationsData, serversData, environmentsData] =
        await Promise.all([
          getApplications(filters),
          getServers(),
          getEnvironments(),
        ]);

      setApplications(applicationsData);
      setServers(serversData);
      setEnvironments(environmentsData);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Erreur lors du chargement des données',
      );
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const applyFilters = async () => {
    setIsLoading(true);

    const filters: ApplicationFilters = {};

    if (filterServerId) {
      filters.serverId = Number(filterServerId);
    }

    if (filterEnvironmentId) {
      filters.environmentId = Number(filterEnvironmentId);
    }

    if (filterStatus) {
      filters.status = filterStatus as ApplicationStatus;
    }

    await loadData(filters);
  };

  const resetFilters = async () => {
    setFilterServerId('');
    setFilterEnvironmentId('');
    setFilterStatus('');
    setIsLoading(true);

    await loadData();
  };

  const resetForm = () => {
    setName('');
    setVersion('');
    setServerId('');
    setEnvironmentId('');
    setStatus('STOPPED');
    setEditingId(null);
    setShowForm(false);
  };

  const handleCreate = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();

    if (!serverId || !environmentId) {
      setError('Veuillez sélectionner un serveur et un environnement.');
      return;
    }

    try {
      setIsSubmitting(true);
      setError('');

      const data: CreateApplicationData = {
        name,
        version,
        serverId: Number(serverId),
        environmentId: Number(environmentId),
        status,
      };

      if (editingId !== null) {
        await updateApplication(editingId, data);
      } else {
        await createApplication(data);
      }

      resetForm();
      await applyFilters();
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Erreur lors de l’enregistrement de l’application',
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleEdit = (app: Application) => {
    setEditingId(app.id);
    setName(app.name);
    setVersion(app.version);
    setServerId(String(app.serverId));
    setEnvironmentId(String(app.environmentId));
    setStatus(app.status);
    setShowForm(true);
    setError('');
  };

  const handleDelete = async (app: Application) => {
    const confirmed = window.confirm(
      `Voulez-vous vraiment supprimer l'application "${app.name}" ?`,
    );

    if (!confirmed) return;

    try {
      setError('');
      await deleteApplication(app.id);
      await applyFilters();
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Erreur lors de la suppression de l’application',
      );
    }
  };

  const handleStatusChange = async (
    id: number,
    newStatus: ApplicationStatus,
  ) => {
    try {
      setError('');
      await updateApplicationStatus(id, newStatus);
      await applyFilters();
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Erreur lors du changement de statut',
      );
    }
  };

  const columns = [
    {
      header: 'Nom',
      render: (app: Application) => app.name,
    },
    {
      header: 'Version',
      render: (app: Application) => app.version,
    },
    {
      header: 'Serveur',
      render: (app: Application) => app.server?.name ?? `#${app.serverId}`,
    },
    {
      header: 'Environnement',
      render: (app: Application) =>
        app.environment?.name ?? `#${app.environmentId}`,
    },
    {
      header: 'Statut',
      render: (app: Application) =>
        canManage ? (
          <select
            value={app.status}
            onChange={(e) =>
              handleStatusChange(
                app.id,
                e.target.value as ApplicationStatus,
              )
            }
            className="rounded-lg border border-gray-300 bg-white px-2 py-1 text-sm text-gray-900"
          >
            <option value="STOPPED">STOPPED</option>
            <option value="RUNNING">RUNNING</option>
            <option value="DEPLOYING">DEPLOYING</option>
            <option value="ERROR">ERROR</option>
          </select>
        ) : (
          <span
            className={`rounded-full px-3 py-1 text-xs font-semibold ${
              app.status === 'RUNNING'
                ? 'bg-green-100 text-green-700'
                : app.status === 'ERROR'
                  ? 'bg-red-100 text-red-700'
                  : app.status === 'DEPLOYING'
                    ? 'bg-yellow-100 text-yellow-700'
                    : 'bg-gray-100 text-gray-700'
            }`}
          >
            {app.status}
          </span>
        ),
    },
    ...(canManage
      ? [
          {
            header: 'Actions',
            render: (app: Application) => (
              <div className="flex flex-wrap gap-2">
                <Button
                  onClick={() => handleEdit(app)}
                  variant="secondary"
                  className="px-3 py-1.5 text-sm"
                >
                  Modifier
                </Button>

                <Button
                  onClick={() => handleDelete(app)}
                  variant="danger"
                  className="px-3 py-1.5 text-sm"
                >
                  Supprimer
                </Button>
              </div>
            ),
          },
        ]
      : []),
  ];

  return (
    <ProtectedRoute>
      <DashboardLayout>
        <div className="space-y-6 p-6">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <h1 className="text-2xl font-bold text-gray-900">
                Applications
              </h1>

              <p className="mt-1 text-sm text-gray-500">
                Gestion des applications de la plateforme CloudOps.
              </p>
            </div>

            {canManage && (
              <Button
                onClick={() => {
                  if (showForm) {
                    resetForm();
                  } else {
                    resetForm();
                    setShowForm(true);
                  }
                }}
              >
                {showForm ? 'Fermer' : '+ Nouvelle application'}
              </Button>
            )}
          </div>

          {error && (
            <div className="rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-700">
              {error}
            </div>
          )}

          {showForm && canManage && (
            <form
              onSubmit={handleCreate}
              className="space-y-4 rounded-xl bg-white p-6 shadow-sm"
            >
              <h2 className="text-lg font-semibold text-gray-900">
                {editingId !== null
                  ? 'Modifier une application'
                  : 'Créer une application'}
              </h2>

              <div className="grid gap-4 md:grid-cols-2">
                <Input
                  id="application-name"
                  label="Nom de l'application"
                  value={name}
                  onChange={setName}
                  placeholder="CloudOps Dashboard"
                  required
                />

                <Input
                  id="application-version"
                  label="Version"
                  value={version}
                  onChange={setVersion}
                  placeholder="1.0.0"
                  required
                />

                <div className="flex flex-col gap-2">
                  <label
                    htmlFor="server"
                    className="font-medium text-gray-700"
                  >
                    Serveur
                  </label>

                  <select
                    id="server"
                    value={serverId}
                    onChange={(e) => setServerId(e.target.value)}
                    required
                    className="rounded-lg border border-gray-300 bg-white px-4 py-2.5 text-gray-900"
                  >
                    <option value="">Sélectionner un serveur</option>

                    {servers.map((server) => (
                      <option key={server.id} value={server.id}>
                        {server.name} ({server.provider})
                      </option>
                    ))}
                  </select>
                </div>

                <div className="flex flex-col gap-2">
                  <label
                    htmlFor="environment"
                    className="font-medium text-gray-700"
                  >
                    Environnement
                  </label>

                  <select
                    id="environment"
                    value={environmentId}
                    onChange={(e) => setEnvironmentId(e.target.value)}
                    required
                    className="rounded-lg border border-gray-300 bg-white px-4 py-2.5 text-gray-900"
                  >
                    <option value="">Sélectionner un environnement</option>

                    {environments.map((environment) => (
                      <option key={environment.id} value={environment.id}>
                        {environment.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="flex flex-col gap-2">
                  <label
                    htmlFor="status"
                    className="font-medium text-gray-700"
                  >
                    Statut
                  </label>

                  <select
                    id="status"
                    value={status}
                    onChange={(e) =>
                      setStatus(e.target.value as ApplicationStatus)
                    }
                    className="rounded-lg border border-gray-300 bg-white px-4 py-2.5 text-gray-900"
                  >
                    <option value="STOPPED">STOPPED</option>
                    <option value="RUNNING">RUNNING</option>
                    <option value="DEPLOYING">DEPLOYING</option>
                    <option value="ERROR">ERROR</option>
                  </select>
                </div>
              </div>

              <div className="flex gap-3">
                <Button type="submit" disabled={isSubmitting}>
                  {isSubmitting
                    ? 'Enregistrement...'
                    : editingId !== null
                      ? 'Enregistrer les modifications'
                      : 'Créer'}
                </Button>

                <Button
                  type="button"
                  variant="secondary"
                  onClick={resetForm}
                >
                  Annuler
                </Button>
              </div>
            </form>
          )}

          <div className="rounded-xl bg-white p-6 shadow-sm">
            <h2 className="mb-4 text-lg font-semibold text-gray-900">
              Filtres
            </h2>

            <div className="grid gap-4 md:grid-cols-4">
              <div className="flex flex-col gap-2">
                <label
                  htmlFor="filter-server"
                  className="text-sm font-medium text-gray-700"
                >
                  Serveur
                </label>

                <select
                  id="filter-server"
                  value={filterServerId}
                  onChange={(e) => setFilterServerId(e.target.value)}
                  className="w-full rounded-lg border border-gray-300 bg-white px-3 py-2.5 text-sm text-gray-900 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-100"
                >
                  <option value="" className="text-gray-500">
                    Tous les serveurs
                  </option>

                  {servers.map((server) => (
                    <option key={server.id} value={server.id}>
                      {server.name}
                    </option>
                  ))}
                </select>
              </div>

              <div className="flex flex-col gap-2">
                <label
                  htmlFor="filter-environment"
                  className="text-sm font-medium text-gray-700"
                >
                  Environnement
                </label>

                <select
                  id="filter-environment"
                  value={filterEnvironmentId}
                  onChange={(e) => setFilterEnvironmentId(e.target.value)}
                  className="w-full rounded-lg border border-gray-300 bg-white px-3 py-2.5 text-sm text-gray-900 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-100"
                >
                  <option value="" className="text-gray-500">
                    Tous les environnements
                  </option>

                  {environments.map((environment) => (
                    <option key={environment.id} value={environment.id}>
                      {environment.name}
                    </option>
                  ))}
                </select>
              </div>

              <div className="flex flex-col gap-2">
                <label
                  htmlFor="filter-status"
                  className="text-sm font-medium text-gray-700"
                >
                  Statut
                </label>

                <select
                  id="filter-status"
                  value={filterStatus}
                  onChange={(e) => setFilterStatus(e.target.value)}
                  className="w-full rounded-lg border border-gray-300 bg-white px-3 py-2.5 text-sm text-gray-900 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-100"
                >
                  <option value="" className="text-gray-500">
                    Tous les statuts
                  </option>
                  <option value="RUNNING">RUNNING</option>
                  <option value="STOPPED">STOPPED</option>
                  <option value="DEPLOYING">DEPLOYING</option>
                  <option value="ERROR">ERROR</option>
                </select>
              </div>

              <div className="flex items-end gap-2">
                <Button onClick={applyFilters}>
                  Filtrer
                </Button>

                <Button
                  variant="secondary"
                  onClick={resetFilters}
                >
                  Réinitialiser
                </Button>
              </div>
            </div>
          </div>

          <div className="rounded-xl bg-white p-6 shadow-sm">
            <h2 className="mb-4 text-lg font-semibold text-gray-900">
              Liste des applications
            </h2>

            {isLoading ? (
              <Loading message="Chargement des applications..." />
            ) : (
              <Table
                columns={columns}
                data={applications}
                getRowKey={(app) => app.id}
                emptyMessage="Aucune application disponible."
              />
            )}
          </div>
        </div>
      </DashboardLayout>
    </ProtectedRoute>
  );
}
