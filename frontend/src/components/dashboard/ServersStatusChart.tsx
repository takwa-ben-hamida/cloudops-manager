'use client';

import {
  Cell,
  Legend,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
} from 'recharts';

import type { ServerStatus } from '@/lib/api';

// Couleur et libellé de chaque statut
const STATUSES: { status: ServerStatus; label: string; color: string }[] = [
  { status: 'RUNNING', label: 'En marche', color: '#22c55e' },
  { status: 'STOPPED', label: 'Arrêté', color: '#94a3b8' },
  { status: 'MAINTENANCE', label: 'Maintenance', color: '#eab308' },
  { status: 'ERROR', label: 'Erreur', color: '#ef4444' },
];

type Props = {
  byStatus: Record<ServerStatus, number>;
  total: number;
};

// Graphique circulaire : répartition des serveurs par statut
export default function ServersStatusChart({ byStatus, total }: Props) {
  const data = STATUSES.map((s) => ({
    name: s.label,
    value: byStatus[s.status] ?? 0,
    color: s.color,
  })).filter((d) => d.value > 0);

  return (
    <section className="rounded-xl bg-white p-6 shadow-sm">
      <h2 className="mb-4 text-xl font-semibold">Serveurs par statut</h2>

      {total === 0 ? (
        <p className="text-slate-500">Aucun serveur.</p>
      ) : (
        <div className="h-72 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <PieChart>
              <Pie
                data={data}
                dataKey="value"
                nameKey="name"
                innerRadius={60}
                outerRadius={100}
                paddingAngle={2}
                isAnimationActive={false}
                label={({ value }) => value}
              >
                {data.map((d) => (
                  <Cell key={d.name} fill={d.color} />
                ))}
              </Pie>
              <Tooltip />
              <Legend />
            </PieChart>
          </ResponsiveContainer>
        </div>
      )}
    </section>
  );
}