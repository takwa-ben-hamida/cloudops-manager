'use client';

import MetricsChart from '@/components/monitoring/MetricsChart';
import { useCallback, useEffect, useState, type FormEvent } from 'react';

import ProtectedRoute from '@/components/ProtectedRoute';
import DashboardLayout from '@/components/DashboardLayout';
import CanManage from '@/components/CanManage';
import Button from '@/components/Button';
import Input from '@/components/Input';
import Table from '@/components/Table';
import Loading from '@/components/Loading';
import {
  getMetrics,
  getServerStats,
  createMetric,
  getServers,
  type Metric,
  type Server,
  type ServerStats,
} from '@/lib/api';

// Périodes proposées dans le filtre (durée en millisecondes)
const PERIODS = [
  { value: '1h', label: 'Dernière heure', ms: 60 * 60 * 1000 },
  { value: '24h', label: 'Dernières 24 h', ms: 24 * 60 * 60 * 1000 },
  { value: '7d', label: '7 derniers jours', ms: 7 * 24 * 60 * 60 * 1000 },
  { value: 'all', label: 'Tout', ms: 0 },
];

// Statistiques affichées dans les cartes
type Summary = {
  count: number;
  avgCpu: number | null;
  maxCpu: number | null;
  avgRam: number | null;
  maxRam: number | null;
  availability: number | null;
};

// Calcul local (quand "Tous les serveurs" est choisi)
function computeSummary(metrics: Metric[]): Summary {
  const count = metrics.length;

  if (count === 0) {
    return {
      count: 0,
      avgCpu: null,
      maxCpu: null,
      avgRam: null,
      maxRam: null,
      availability: null,
    };
  }

  const round = (value: number) => Math.round(value * 10) / 10;
  const cpu = metrics.map((m) => m.cpuUsage);
  const ram = metrics.map((m) => m.ramUsage);

  return {
    count,
    avgCpu: round(cpu.reduce((a, b) => a + b, 0) / count),
    maxCpu: Math.max(...cpu),
    avgRam: round(ram.reduce((a, b) => a + b, 0) / count),
    maxRam: Math.max(...ram),
    availability: round(
      (metrics.filter((m) => m.available).length / count) * 100,
    ),
  };
}

const formatPercent = (value: number | null) =>
  value === null ? '—' : `${value}%`;

export default function MonitoringPage() {
  const [metrics, setMetrics] = useState<Metric[]>([]);
  const [servers, setServers] = useState<Server[]>([]);
  const [stats, setStats] = useState<ServerStats | null>(null);

  // Filtres
  const [filterServerId, setFilterServerId] = useState('');
  const [period, setPeriod] = useState('24h');

  const [isLoading, setIsLoading] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [showForm, setShowForm] = useState(false);

  const [cpuUsage, setCpuUsage] = useState('');
  const [ramUsage, setRamUsage] = useState('');
  const [serverId, setServerId] = useState('');
  const [available, setAvailable] = useState('true');

  const [error, setError] = useState('');

  // Charger les serveurs une seule fois (pour les listes déroulantes)
  useEffect(() => {
    getServers()
      .then(setServers)
      .catch(() => setError('Erreur lors du chargement des serveurs'));
  }, []);

  // Charger les métriques (et les stats) selon les filtres
  const loadData = useCallback(async () => {
    try {
      setIsLoading(true);
      setError('');

      const selected = PERIODS.find((p) => p.value === period);
      const from =
        selected && selected.ms > 0
          ? new Date(Date.now() - selected.ms).toISOString()
          : undefined;

      const selectedServerId = filterServerId
        ? Number(filterServerId)
        : undefined;

      const [metricsData, statsData] = await Promise.all([
        getMetrics({ serverId: selectedServerId, from }),
        selectedServerId
          ? getServerStats(selectedServerId, { from })
          : Promise.resolve(null),
      ]);

      setMetrics(metricsData);
      setStats(statsData);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Erreur lors du chargement des métriques',
      );
    } finally {
      setIsLoading(false);
    }
  }, [filterServerId, period]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleCreate = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();

    if (!serverId) {
      setError('Veuillez sélectionner un serveur.');
      return;
    }

    try {
      setIsSubmitting(true);
      setError('');

      await createMetric({
        cpuUsage: Number(cpuUsage),
        ramUsage: Number(ramUsage),
        serverId: Number(serverId),
        available: available === 'true',
      });

      setCpuUsage('');
      setRamUsage('');
      setServerId('');
      setAvailable('true');
      setShowForm(false);

      await loadData();
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Erreur lors de l’ajout de la métrique',
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  const columns = [
    {
      header: 'Serveur',
      render: (metric: Metric) =>
        metric.server?.name ?? `#${metric.serverId}`,
    },
    {
      header: 'CPU',
      render: (metric: Metric) => `${metric.cpuUsage}%`,
    },
    {
      header: 'RAM',
      render: (metric: Metric) => `${metric.ramUsage}%`,
    },
    {
      header: 'Disponibilité',
      render: (metric: Metric) => (
        <span
          className={`rounded-full px-3 py-1 text-xs font-semibold ${
            metric.available
              ? 'bg-green-100 text-green-700'
              : 'bg-red-100 text-red-700'
          }`}
        >
          {metric.available ? 'Disponible' : 'Indisponible'}
        </span>
      ),
    },
    {
      header: 'Date',
      render: (metric: Metric) =>
        new Date(metric.recordedAt).toLocaleString('fr-FR'),
    },
  ];

  // Un serveur choisi : stats du backend. Sinon : calcul local.
  const summary: Summary = stats ?? computeSummary(metrics);

  const selectedServerName = servers.find(
    (s) => String(s.id) === filterServerId,
  )?.name;

  return (
    <ProtectedRoute>
      <DashboardLayout>
        <div className="space-y-6 p-6">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <h1 className="text-2xl font-bold text-gray-900">
                Monitoring
              </h1>
              <p className="mt-1 text-sm text-gray-500">
                Suivi des métriques CPU, RAM et disponibilité des serveurs.
              </p>
            </div>

              <CanManage>
              <Button onClick={() => setShowForm(!showForm)}>
                {showForm ? 'Fermer' : '+ Ajouter une métrique'}
              </Button>
            </CanManage>
          </div>

          {/* Filtres */}
          <div className="flex flex-wrap items-end gap-4 rounded-xl bg-white p-4 shadow-sm">
            <div className="flex flex-col gap-1">
              <label
                htmlFor="filterServer"
                className="text-sm font-medium text-gray-700"
              >
                Serveur
              </label>
              <select
                id="filterServer"
                value={filterServerId}
                onChange={(e) => setFilterServerId(e.target.value)}
                className="rounded-lg border border-gray-300 px-4 py-2 text-gray-900"
              >
                <option value="">Tous les serveurs</option>
                {servers.map((server) => (
                  <option key={server.id} value={server.id}>
                    {server.name}
                  </option>
                ))}
              </select>
            </div>

            <div className="flex flex-col gap-1">
              <label
                htmlFor="filterPeriod"
                className="text-sm font-medium text-gray-700"
              >
                Période
              </label>
              <select
                id="filterPeriod"
                value={period}
                onChange={(e) => setPeriod(e.target.value)}
                className="rounded-lg border border-gray-300 px-4 py-2 text-gray-900"
              >
                {PERIODS.map((p) => (
                  <option key={p.value} value={p.value}>
                    {p.label}
                  </option>
                ))}
              </select>
            </div>

            <Button variant="secondary" onClick={loadData}>
              Actualiser
            </Button>
          </div>

          {error && (
            <div className="rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-700">
              {error}
            </div>
          )}

          {/* Cartes statistiques */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <div className="rounded-xl bg-white p-5 shadow-sm">
              <p className="text-sm text-gray-500">CPU moyen</p>
              <p className="mt-2 text-2xl font-bold text-blue-600">
                {formatPercent(summary.avgCpu)}
              </p>
              <p className="mt-1 text-xs text-gray-500">
                Max : {formatPercent(summary.maxCpu)}
              </p>
            </div>

            <div className="rounded-xl bg-white p-5 shadow-sm">
              <p className="text-sm text-gray-500">RAM moyenne</p>
              <p className="mt-2 text-2xl font-bold text-purple-600">
                {formatPercent(summary.avgRam)}
              </p>
              <p className="mt-1 text-xs text-gray-500">
                Max : {formatPercent(summary.maxRam)}
              </p>
            </div>

            <div className="rounded-xl bg-white p-5 shadow-sm">
              <p className="text-sm text-gray-500">Disponibilité</p>
              <p className="mt-2 text-2xl font-bold text-green-600">
                {formatPercent(summary.availability)}
              </p>
              <p className="mt-1 text-xs text-gray-500">
                des mesures sur la période
              </p>
            </div>

            <div className="rounded-xl bg-white p-5 shadow-sm">
              <p className="text-sm text-gray-500">Nombre de mesures</p>
              <p className="mt-2 text-2xl font-bold text-gray-900">
                {summary.count}
              </p>
              <p className="mt-1 text-xs text-gray-500">
                {selectedServerName ?? 'Tous les serveurs'}
              </p>
            </div>
          </div>

          <MetricsChart
            metrics={metrics}
            title={
              selectedServerName
                ? `Évolution CPU et RAM : ${selectedServerName}`
                : 'Évolution CPU et RAM (tous les serveurs)'
            }
          />

          {showForm && (
            <form
              onSubmit={handleCreate}
              className="space-y-4 rounded-xl bg-white p-6 shadow-sm"
            >
              <h2 className="text-lg font-semibold text-gray-900">
                Ajouter une métrique
              </h2>

              <div className="grid gap-4 md:grid-cols-2">
                <Input
                  id="cpuUsage"
                  label="Utilisation CPU (%)"
                  type="number"
                  value={cpuUsage}
                  onChange={setCpuUsage}
                  placeholder="45"
                  required
                />

                <Input
                  id="ramUsage"
                  label="Utilisation RAM (%)"
                  type="number"
                  value={ramUsage}
                  onChange={setRamUsage}
                  placeholder="60"
                  required
                />

                <div className="flex flex-col gap-2">
                  <label htmlFor="serverId" className="font-medium text-gray-700">
                    Serveur
                  </label>

                  <select
                    id="serverId"
                    value={serverId}
                    onChange={(e) => setServerId(e.target.value)}
                    required
                    className="rounded-lg border border-gray-300 px-4 py-2.5 text-gray-900"
                  >
                    <option value="">Sélectionner un serveur</option>
                    {servers.map((server) => (
                      <option key={server.id} value={server.id}>
                        {server.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="flex flex-col gap-2">
                  <label htmlFor="available" className="font-medium text-gray-700">
                    Disponibilité
                  </label>

                  <select
                    id="available"
                    value={available}
                    onChange={(e) => setAvailable(e.target.value)}
                    className="rounded-lg border border-gray-300 px-4 py-2.5 text-gray-900"
                  >
                    <option value="true">Disponible</option>
                    <option value="false">Indisponible</option>
                  </select>
                </div>
              </div>

              <div className="flex gap-3">
                <Button type="submit" disabled={isSubmitting}>
                  {isSubmitting ? 'Ajout...' : 'Ajouter'}
                </Button>

                <Button
                  type="button"
                  variant="secondary"
                  onClick={() => setShowForm(false)}
                >
                  Annuler
                </Button>
              </div>
            </form>
          )}

          <div className="rounded-xl bg-white p-6 shadow-sm">
            <h2 className="mb-4 text-lg font-semibold text-gray-900">
              Liste des métriques
            </h2>

            {isLoading ? (
              <Loading message="Chargement des métriques..." />
            ) : (
              <Table
                columns={columns}
                data={metrics}
                getRowKey={(metric) => metric.id}
                emptyMessage="Aucune métrique sur cette période."
              />
            )}
          </div>
        </div>
      </DashboardLayout>
    </ProtectedRoute>
  );
}