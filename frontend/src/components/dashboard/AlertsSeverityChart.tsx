'use client';

import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';

type Severity = 'INFO' | 'WARNING' | 'CRITICAL';

// Couleur et libellé de chaque gravité
const SEVERITIES: { severity: Severity; label: string; color: string }[] = [
  { severity: 'INFO', label: 'Info', color: '#3b82f6' },
  { severity: 'WARNING', label: 'Avertissement', color: '#eab308' },
  { severity: 'CRITICAL', label: 'Critique', color: '#ef4444' },
];

type Props = {
  openBySeverity: Record<Severity, number>;
};

// Graphique en barres : alertes non résolues par gravité
export default function AlertsSeverityChart({ openBySeverity }: Props) {
  const data = SEVERITIES.map((s) => ({
    name: s.label,
    value: openBySeverity[s.severity] ?? 0,
    color: s.color,
  }));

  return (
    <section className="rounded-xl bg-white p-6 shadow-sm">
      <h2 className="mb-4 text-xl font-semibold">
        Alertes ouvertes par gravité
      </h2>

      <div className="h-72 w-full">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={data}>
            <CartesianGrid strokeDasharray="3 3" vertical={false} />
            <XAxis dataKey="name" />
            <YAxis allowDecimals={false} />
            <Tooltip cursor={{ fill: '#f1f5f9' }} />
            <Bar
              dataKey="value"
              name="Alertes"
              radius={[6, 6, 0, 0]}
              isAnimationActive={false}
            >
              {data.map((d) => (
                <Cell key={d.name} fill={d.color} />
              ))}
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      </div>
    </section>
  );
}