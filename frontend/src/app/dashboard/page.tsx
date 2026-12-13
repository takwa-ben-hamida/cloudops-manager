'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import ProtectedRoute from '@/components/ProtectedRoute';
import DashboardLayout from '@/components/DashboardLayout';
import ServersStatusChart from '@/components/dashboard/ServersStatusChart';
import AlertsSeverityChart from '@/components/dashboard/AlertsSeverityChart';
import {
  api,
  getDashboardSummary,
  type DashboardSummary,
} from '@/lib/api';

// Alerte telle que renvoyée par GET /alerts
type Alert = {
  id: number;
  message: string;
  severity: 'INFO' | 'WARNING' | 'CRITICAL';
  status: 'OPEN' | 'ACKNOWLEDGED' | 'RESOLVED';
  createdAt: string;
};

const SEVERITY_STYLES: Record<Alert['severity'], string> = {
  INFO: 'bg-blue-100 text-blue-700',
  WARNING: 'bg-yellow-100 text-yellow-700',
  CRITICAL: 'bg-red-100 text-red-700',
};

export default function DashboardPage() {
  const [summary, setSummary] = useState<DashboardSummary | null>(null);
  const [alerts, setAlerts] = useState<Alert[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  // 2 requêtes : le résumé (compteurs + graphiques) et la liste des alertes
  useEffect(() => {
    Promise.allSettled([getDashboardSummary(), api.get<Alert[]>('/alerts')])
      .then(([summaryResult, alertsResult]) => {
        if (summaryResult.status === 'fulfilled') {
          setSummary(summaryResult.value);
        } else {
          setError('Impossible de charger le résumé du tableau de bord.');
        }

        if (alertsResult.status === 'fulfilled') {
          setAlerts(alertsResult.value);
        }
      })
      .finally(() => setLoading(false));
  }, []);

  const openAlerts = alerts.filter((a) => a.status !== 'RESOLVED');

  const cards = summary
    ? [
        {
          label: 'Projets',
          value: summary.projects,
          detail: 'Voir les projets',
          href: '/projects',
        },
        {
          label: 'Serveurs',
          value: summary.servers.total,
          detail: `${summary.servers.byStatus.RUNNING} en marche`,
          href: '/servers',
        },
        {
          label: 'Applications',
          value: summary.applications.total,
          detail: `${summary.applications.byStatus.RUNNING} en marche`,
          href: '/applications',
        },
        {
          label: 'Alertes ouvertes',
          value: summary.alerts.open,
          detail: `${summary.alerts.openBySeverity.CRITICAL} critique(s)`,
          href: '/alerts',
          danger: summary.alerts.openBySeverity.CRITICAL > 0,
        },
        {
          label: 'Incidents ouverts',
          value: summary.incidents.open,
          detail: 'Voir les incidents',
          href: '/incidents',
          danger: summary.incidents.open > 0,
        },
        {
          label: 'CPU / RAM moyens (24 h)',
          value:
            summary.last24h.avgCpu === null
              ? '-'
              : `${summary.last24h.avgCpu} % / ${summary.last24h.avgRam} %`,
          detail: `${summary.last24h.metricsCount} mesure(s) sur 24 h`,
          href: '/monitoring',
        },
      ]
    : [];

  return (
    <ProtectedRoute>
      <DashboardLayout>
        <div className="text-slate-800">
          <h1 className="text-3xl font-bold">Dashboard</h1>
          <p className="mt-2 text-slate-600">
            Vue d&apos;ensemble de votre infrastructure CloudOps Manager.
          </p>

          {error && (
            <p className="mt-4 rounded bg-red-100 p-3 text-red-700">{error}</p>
          )}

          {loading && <p className="mt-8 text-slate-500">Chargement…</p>}

          {summary && (
            <>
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
                      {card.value}
                    </p>
                    <p className="mt-1 text-sm text-slate-500">{card.detail}</p>
                  </Link>
                ))}
              </div>

              {/* ---------- Graphiques ---------- */}
              <div className="mt-8 grid grid-cols-1 gap-6 xl:grid-cols-2">
                <ServersStatusChart
                  byStatus={summary.servers.byStatus}
                  total={summary.servers.total}
                />
                <AlertsSeverityChart
                  openBySeverity={summary.alerts.openBySeverity}
                />
              </div>
            </>
          )}

          {/* ---------- Dernières alertes ---------- */}
          {!loading && (
            <section className="mt-8 rounded-xl bg-white p-6 shadow-sm">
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
          )}
        </div>
      </DashboardLayout>
    </ProtectedRoute>
  );
}