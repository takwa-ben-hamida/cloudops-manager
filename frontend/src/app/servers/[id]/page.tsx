
'use client';

import { useEffect, useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import Link from 'next/link';
import ProtectedRoute from '@/components/ProtectedRoute';
import DashboardLayout from '@/components/DashboardLayout';
import {
  api,
  getApplications,
  getMetrics,
  type Server,
  type Application,
  type Metric,
} from '@/lib/api';

type ServerWithProject = Server & {
  project?: {
    id: number;
    name: string;
  };
};

function ServerDetailsContent() {
  const params = useParams();
  const router = useRouter();
  const serverId = Number(params.id);

  const [server, setServer] = useState<ServerWithProject | null>(null);
  const [applications, setApplications] = useState<Application[]>([]);
  const [metrics, setMetrics] = useState<Metric[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!Number.isInteger(serverId) || serverId <= 0) {
      setError('Identifiant du serveur invalide.');
      setLoading(false);
      return;
    }

    const loadServerDetails = async () => {
      try {
        setLoading(true);
        setError('');

        const [serversData, applicationsData, metricsData] =
          await Promise.all([
            api.get<ServerWithProject[]>('/servers'),
            getApplications({ serverId }),
            getMetrics(),
          ]);

        const selectedServer = serversData.find(
          (item) => item.id === serverId,
        );

        if (!selectedServer) {
          setError('Serveur introuvable.');
          return;
        }

        setServer(selectedServer);
        setApplications(applicationsData);

        const serverMetrics = metricsData
          .filter((metric) => metric.serverId === serverId)
          .sort(
            (a, b) =>
              new Date(b.recordedAt).getTime() -
              new Date(a.recordedAt).getTime(),
          )
          .slice(0, 10);

        setMetrics(serverMetrics);
      } catch (err) {
        console.error(err);
        setError('Impossible de charger les détails du serveur.');
      } finally {
        setLoading(false);
      }
    };

    loadServerDetails();
  }, [serverId]);

  const statusStyles: Record<string, string> = {
    RUNNING: 'bg-green-100 text-green-700',
    STOPPED: 'bg-gray-100 text-gray-700',
    MAINTENANCE: 'bg-yellow-100 text-yellow-700',
    ERROR: 'bg-red-100 text-red-700',
  };

  const applicationStatusStyles: Record<string, string> = {
    RUNNING: 'bg-green-100 text-green-700',
    STOPPED: 'bg-gray-100 text-gray-700',
    DEPLOYING: 'bg-blue-100 text-blue-700',
    ERROR: 'bg-red-100 text-red-700',
  };

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center">
        <p className="text-gray-500">Chargement des détails du serveur...</p>
      </div>
    );
  }

  if (error || !server) {
    return (
      <div className="p-8">
        <p className="mb-4 text-red-600">{error || 'Serveur introuvable.'}</p>
        <button
          onClick={() => router.push('/servers')}
          className="rounded-lg bg-blue-600 px-4 py-2 text-white hover:bg-blue-700"
        >
          Retour aux serveurs
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-6 p-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <Link
            href="/servers"
            className="text-sm text-blue-600 hover:underline"
          >
            ← Retour aux serveurs
          </Link>
          <h1 className="mt-2 text-2xl font-bold text-gray-900">
            {server.name}
          </h1>
          <p className="text-sm text-gray-500">
            Détails du serveur #{server.id}
          </p>
        </div>

        <span
          className={`rounded-full px-3 py-1 text-sm font-medium ${
            statusStyles[server.status] || 'bg-gray-100 text-gray-700'
          }`}
        >
          {server.status}
        </span>
      </div>

      <section className="rounded-xl border border-gray-200 bg-white p-6 shadow-sm">
        <h2 className="mb-5 text-lg font-semibold text-gray-900">
          Informations du serveur
        </h2>

        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
          <InfoItem label="Nom" value={server.name} />
          <InfoItem label="Fournisseur" value={server.provider} />
          <InfoItem label="Région" value={server.region} />
          <InfoItem label="Adresse IP" value={server.ipAddress} />
          <InfoItem label="CPU" value={`${server.cpu} cores`} />
          <InfoItem label="RAM" value={`${server.ram} GB`} />
          <InfoItem label="Stockage" value={`${server.storage} GB`} />
          <InfoItem
            label="Projet"
            value={server.project?.name || `Projet #${server.projectId}`}
          />
        </div>
      </section>

      <section className="rounded-xl border border-gray-200 bg-white p-6 shadow-sm">
        <div className="mb-5 flex items-center justify-between">
          <h2 className="text-lg font-semibold text-gray-900">
            Applications hébergées
          </h2>
          <span className="rounded-full bg-blue-100 px-3 py-1 text-sm text-blue-700">
            {applications.length} application(s)
          </span>
        </div>

        {applications.length === 0 ? (
          <p className="py-6 text-center text-gray-500">
            Aucune application hébergée sur ce serveur.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b bg-gray-50 text-gray-600">
                <tr>
                  <th className="px-4 py-3">Nom</th>
                  <th className="px-4 py-3">Version</th>
                  <th className="px-4 py-3">Environnement</th>
                  <th className="px-4 py-3">Statut</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {applications.map((application) => (
                  <tr key={application.id}>
                    <td className="px-4 py-3 font-medium text-gray-900">
                      {application.name}
                    </td>
                    <td className="px-4 py-3 text-gray-600">
                      {application.version}
                    </td>
                    <td className="px-4 py-3 text-gray-600">
                      {application.environment?.name ||
                        `#${application.environmentId}`}
                    </td>
                    <td className="px-4 py-3">
                      <span
                        className={`rounded-full px-2 py-1 text-xs font-medium ${
                          applicationStatusStyles[application.status] ||
                          'bg-gray-100 text-gray-700'
                        }`}
                      >
                        {application.status}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <section className="rounded-xl border border-gray-200 bg-white p-6 shadow-sm">
        <div className="mb-5 flex items-center justify-between">
          <h2 className="text-lg font-semibold text-gray-900">
            Dernières métriques
          </h2>
          <span className="text-sm text-gray-500">
            10 dernières mesures maximum
          </span>
        </div>

        {metrics.length === 0 ? (
          <p className="py-6 text-center text-gray-500">
            Aucune métrique disponible pour ce serveur.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b bg-gray-50 text-gray-600">
                <tr>
                  <th className="px-4 py-3">Date</th>
                  <th className="px-4 py-3">Utilisation CPU</th>
                  <th className="px-4 py-3">Utilisation RAM</th>
                  <th className="px-4 py-3">Disponibilité</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {metrics.map((metric) => (
                  <tr key={metric.id}>
                    <td className="px-4 py-3 text-gray-600">
                      {new Date(metric.recordedAt).toLocaleString('fr-FR')}
                    </td>
                    <td className="px-4 py-3 font-medium text-gray-900">
                      {metric.cpuUsage}%
                    </td>
                    <td className="px-4 py-3 font-medium text-gray-900">
                      {metric.ramUsage}%
                    </td>
                    <td className="px-4 py-3">
                      <span
                        className={`rounded-full px-2 py-1 text-xs font-medium ${
                          metric.available
                            ? 'bg-green-100 text-green-700'
                            : 'bg-red-100 text-red-700'
                        }`}
                      >
                        {metric.available ? 'Disponible' : 'Indisponible'}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}

function InfoItem({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <p className="text-sm text-gray-500">{label}</p>
      <p className="mt-1 font-medium text-gray-900">{value}</p>
    </div>
  );
}

// Page dans le layout commun (Sidebar + Topbar), réservée aux utilisateurs connectés
export default function ServerDetailsPage() {
  return (
    <ProtectedRoute>
      <DashboardLayout>
        <ServerDetailsContent />
      </DashboardLayout>
    </ProtectedRoute>
  );
}

