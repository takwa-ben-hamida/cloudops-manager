'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import ProtectedRoute from '@/components/ProtectedRoute';
import DashboardLayout from '@/components/DashboardLayout';
import {
  api,
  getApplications,
  getIncidents,
  getMetrics,
  getProjects,
  getServers,
  getTeams,
  type Application,
  type Incident,
  type Metric,
  type Project,
  type Server,
  type ServerStatus,
  type Team,
} from '@/lib/api';

// Alerte telle que renvoyée par GET /alerts
type Alert = {
  id: number;
  message: string;
  severity: 'INFO' | 'WARNING' | 'CRITICAL';
  status: 'OPEN' | 'ACKNOWLEDGED' | 'RESOLVED';
  createdAt: string;
};

type DashboardData = {
  projects: Project[];
  servers: Server[];
  applications: Application[];
  teams: Team[];
  metrics: Metric[];
  alerts: Alert[];
  incidents: Incident[];
};

const EMPTY: DashboardData = {
  projects: [],
  servers: [],
  applications: [],
  teams: [],
  metrics: [],
  alerts: [],
  incidents: [],
};

const SERVER_STATUSES: { status: ServerStatus; color: string }[] = [
  { status: 'RUNNING', color: 'bg-green-500' },
  { status: 'STOPPED', color: 'bg-gray-400' },
  { status: 'MAINTENANCE', color: 'bg-yellow-500' },
  { status: 'ERROR', color: 'bg-red-500' },
];

const SEVERITY_STYLES: Record<Alert['severity'], string> = {
  INFO: 'bg-blue-100 text-blue-700',
  WARNING: 'bg-yellow-100 text-yellow-700',
  CRITICAL: 'bg-red-100 text-red-700',
};

// Valeur d'une requête réussie, ou liste vide si elle a échoué
function valueOrEmpty<T>(result: PromiseSettledResult<T[]>): T[] {
  return result.status === 'fulfilled' ? result.value : [];
}

function average(values: number[]) {
  if (values.length === 0) return null;
  return values.reduce((sum, value) => sum + value, 0) / values.length;
}

export default function DashboardPage() {
  const [data, setData] = useState<DashboardData>(EMPTY);
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(0);

  // Charger toutes les données en parallèle.
  // allSettled : si une API échoue, les autres compteurs s'affichent quand même.
  useEffect(() => {
    Promise.allSettled([
      getProjects(),
      getServers(),
      getApplications(),
      getTeams(),
      getMetrics(),
      api.get<Alert[]>('/alerts'),
      getIncidents(),
    ])
      .then(
        ([
          projects,
          servers,
          applications,
          teams,
          metrics,
          alerts,
          incidents,
        ]) => {
          setData({
            projects: valueOrEmpty(projects),
            servers: valueOrEmpty(servers),
            applications: valueOrEmpty(applications),
            teams: valueOrEmpty(teams),
            metrics: valueOrEmpty(metrics),
            alerts: valueOrEmpty(alerts),
            incidents: valueOrEmpty(incidents),
          });
          setFailed(
            [
              projects,
              servers,
              applications,
              teams,
              metrics,
              alerts,
              incidents,
            ].filter((result) => result.status === 'rejected').length,
          );
        },
      )
      .finally(() => setLoading(false));
  }, []);

  const openAlerts = data.alerts.filter((a) => a.status !== 'RESOLVED');
  const criticalAlerts = openAlerts.filter((a) => a.severity === 'CRITICAL');
  const openIncidents = data.incidents.filter((i) => i.status !== 'RESOLVED');
  const runningApps = data.applications.filter((a) => a.status === 'RUNNING');
  const avgCpu = average(data.metrics.map((m) => m.cpuUsage));
  const avgRam = average(data.metrics.map((m) => m.ramUsage));

  const cards = [
    {
      label: 'Projets',
      value: data.projects.length,
      detail: `${data.teams.length} équipe(s)`,
      href: '/projects',
    },
    {
      label: 'Serveurs',
      value: data.servers.length,
      detail: `${data.servers.filter((s) => s.status === 'RUNNING').length} en marche`,
      href: '/servers',
    },
    {
      label: 'Applications',
      value: data.applications.length,
      detail: `${runningApps.length} en marche`,
      href: '/applications',
    },
    {
      label: 'Alertes ouvertes',
      value: openAlerts.length,
      detail: `${criticalAlerts.length} critique(s)`,
      href: '/alerts',
      danger: criticalAlerts.length > 0,
    },
    {
      label: 'Incidents ouverts',
      value: openIncidents.length,
      detail: `${data.incidents.length} au total`,
      href: '/incidents',
      danger: openIncidents.length > 0,
    },
    {
      label: 'CPU / RAM moyens',
      value:
        avgCpu === null
          ? '-'
          : `${avgCpu.toFixed(0)} % / ${avgRam?.toFixed(0)} %`,
      detail: `${data.metrics.length} métrique(s)`,
      href: '/monitoring',
    },
  ];

  return (
    <ProtectedRoute>
      <DashboardLayout>
        <div className="text-slate-800">
          <h1 className="text-3xl font-bold">Dashboard</h1>
          <p className="mt-2 text-slate-600">
            Vue d&apos;ensemble de votre infrastructure CloudOps Manager.
          </p>

          {failed > 0 && (
            <p className="mt-4 rounded bg-yellow-100 p-3 text-yellow-800">
              {failed} source(s) de données n&apos;ont pas pu être chargées :
              certains compteurs peuvent être incomplets.
            </p>
          )}

          {/* ---------- Cartes compteurs ---------- */}
          <div className="mt-8 grid grid-cols-1 gap-6 md:grid-cols-2 xl:grid-cols-3">
            {cards.map((card) => (
              <Link
                key={card.label}
                href={card.href}
                className="rounded-xl bg-white p-6 shadow-sm transition hover:shadow-md"
              >
                <p className="text-sm text-slate-500">{card.label}</p>
                <p
                  className={`mt-2 text-3xl font-bold ${
                    card.danger ? 'text-red-600' : 'text-slate-800'
                  }`}
                >
                  {loading ? '…' : card.value}
                </p>
                <p className="mt-1 text-sm text-slate-500">
                  {loading ? '' : card.detail}
                </p>
              </Link>
            ))}
          </div>

          <div className="mt-8 grid grid-cols-1 gap-6 xl:grid-cols-2">
            {/* ---------- État des serveurs ---------- */}
            <section className="rounded-xl bg-white p-6 shadow-sm">
              <h2 className="mb-4 text-xl font-semibold">État des serveurs</h2>

              {data.servers.length === 0 ? (
                <p className="text-slate-500">Aucun serveur.</p>
              ) : (
                <ul className="space-y-3">
                  {SERVER_STATUSES.map(({ status, color }) => {
                    const count = data.servers.filter(
                      (s) => s.status === status,
                    ).length;
                    const percent = (count / data.servers.length) * 100;

                    return (
                      <li key={status}>
                        <div className="mb-1 flex justify-between text-sm">
                          <span>{status}</span>
                          <span className="font-semibold">{count}</span>
                        </div>
                        <div className="h-2 rounded-full bg-slate-100">
                          <div
                            className={`h-2 rounded-full ${color}`}
                            style={{ width: `${percent}%` }}
                          />
                        </div>
                      </li>
                    );
                  })}
                </ul>
              )}
            </section>

            {/* ---------- Dernières alertes ---------- */}
            <section className="rounded-xl bg-white p-6 shadow-sm">
              <div className="mb-4 flex items-center justify-between">
                <h2 className="text-xl font-semibold">Alertes à traiter</h2>
                <Link href="/alerts" className="text-sm text-blue-600">
                  Tout voir →
                </Link>
              </div>

              {openAlerts.length === 0 ? (
                <p className="text-slate-500">Aucune alerte ouverte 🎉</p>
              ) : (
                <ul className="divide-y">
                  {openAlerts.slice(0, 5).map((alert) => (
                    <li
                      key={alert.id}
                      className="flex items-center justify-between gap-3 py-3"
                    >
                      <div>
                        <p>{alert.message}</p>
                        <p className="text-xs text-slate-500">
                          {new Date(alert.createdAt).toLocaleString('fr-FR')} ·{' '}
                          {alert.status}
                        </p>
                      </div>
                      <span
                        className={`rounded-full px-3 py-1 text-xs font-semibold ${SEVERITY_STYLES[alert.severity]}`}
                      >
                        {alert.severity}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          </div>
        </div>
      </DashboardLayout>
    </ProtectedRoute>
  );
}