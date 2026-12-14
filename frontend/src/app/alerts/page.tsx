
'use client';

import { useEffect, useState, type FormEvent } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import ProtectedRoute from '@/components/ProtectedRoute';
import DashboardLayout from '@/components/DashboardLayout';
import CanManage from '@/components/CanManage';
import { api, ApiError, type Server } from '@/lib/api';

// ---------- Types ----------

type MetricType = 'CPU' | 'RAM';
type AlertSeverity = 'INFO' | 'WARNING' | 'CRITICAL';
type AlertStatus = 'OPEN' | 'ACKNOWLEDGED' | 'RESOLVED';

type AlertRule = {
  id: number;
  name: string;
  type: MetricType;
  threshold: number;
  enabled: boolean;
  serverId: number;
  server?: Server;
};

type Alert = {
  id: number;
  message: string;
  severity: AlertSeverity;
  status: AlertStatus;
  value: number;
  serverId: number;
  createdAt: string;
  resolvedAt: string | null;
  server?: Server;
  rule?: AlertRule;
};

type RuleForm = {
  name: string;
  type: MetricType;
  threshold: string;
  serverId: string;
};

const STATUSES: AlertStatus[] = [
  'OPEN',
  'ACKNOWLEDGED',
  'RESOLVED',
];

const SEVERITIES: AlertSeverity[] = [
  'INFO',
  'WARNING',
  'CRITICAL',
];

const SEVERITY_STYLES: Record<AlertSeverity, string> = {
  INFO: 'bg-blue-100 text-blue-700',
  WARNING: 'bg-yellow-100 text-yellow-700',
  CRITICAL: 'bg-red-100 text-red-700',
};

const STATUS_STYLES: Record<AlertStatus, string> = {
  OPEN: 'bg-red-100 text-red-700',
  ACKNOWLEDGED: 'bg-orange-100 text-orange-700',
  RESOLVED: 'bg-green-100 text-green-700',
};

const EMPTY_RULE: RuleForm = {
  name: '',
  type: 'CPU',
  threshold: '',
  serverId: '',
};

const inputClass =
  'w-full rounded border border-gray-300 bg-white p-2';

function errorText(err: unknown, fallback: string) {
  return err instanceof ApiError ? err.message : fallback;
}

// Générer les 7 derniers jours pour le graphique
function getLastSevenDays(alerts: Alert[]) {
  const today = new Date();
  const days: {
    date: string;
    label: string;
    count: number;
  }[] = [];

  for (let i = 6; i >= 0; i--) {
    const date = new Date(
      today.getFullYear(),
      today.getMonth(),
      today.getDate() - i,
    );

    const dateKey = [
      date.getFullYear(),
      String(date.getMonth() + 1).padStart(2, '0'),
      String(date.getDate()).padStart(2, '0'),
    ].join('-');

    const count = alerts.filter((alert) => {
      const alertDate = new Date(alert.createdAt);

      return (
        alertDate.getFullYear() === date.getFullYear() &&
        alertDate.getMonth() === date.getMonth() &&
        alertDate.getDate() === date.getDate()
      );
    }).length;

    days.push({
      date: dateKey,
      label: date.toLocaleDateString('fr-FR', {
        day: '2-digit',
        month: '2-digit',
      }),
      count,
    });
  }

  return days;
}

export default function AlertsPage() {
  const [alerts, setAlerts] = useState<Alert[]>([]);
  const [rules, setRules] = useState<AlertRule[]>([]);
  const [servers, setServers] = useState<Server[]>([]);

  // Filtres
  const [statusFilter, setStatusFilter] = useState('');
  const [severityFilter, setSeverityFilter] = useState('');
  const [serverFilter, setServerFilter] = useState('');

  // Données indépendantes des filtres pour le graphique
  const [chartAlerts, setChartAlerts] = useState<Alert[]>([]);

  // Modification d'une règle
  const [editingRuleId, setEditingRuleId] = useState<number | null>(null);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  // Formulaire de règle
  const [ruleForm, setRuleForm] = useState<RuleForm>(EMPTY_RULE);
  const [formErrors, setFormErrors] = useState<string[]>([]);
  const [submitting, setSubmitting] = useState(false);

  // ---------- Chargement initial ----------

  useEffect(() => {
    Promise.all([
      api.get<AlertRule[]>('/alerts/rules'),
      api.get<Server[]>('/servers'),
    ])
      .then(([rulesData, serversData]) => {
        setRules(rulesData);
        setServers(serversData);
      })
      .catch((err) =>
        setError(errorText(err, 'Impossible de charger les règles')),
      );
  }, []);

  // ---------- Chargement des alertes filtrées ----------

  useEffect(() => {
    const params = new URLSearchParams();

    if (statusFilter) params.set('status', statusFilter);
    if (severityFilter) params.set('severity', severityFilter);
    if (serverFilter) params.set('serverId', serverFilter);

    const query = params.toString();
    const path = query ? `/alerts?${query}` : '/alerts';

    setLoading(true);

    api
      .get<Alert[]>(path)
      .then((data) => {
        setAlerts(data);
        setError(null);
      })
      .catch((err) =>
        setError(errorText(err, 'Impossible de charger les alertes')),
      )
      .finally(() => setLoading(false));
  }, [statusFilter, severityFilter, serverFilter]);

  // ---------- Chargement de toutes les alertes pour le graphique ----------

  useEffect(() => {
    api
      .get<Alert[]>('/alerts')
      .then(setChartAlerts)
      .catch((err) =>
        setActionError(
          errorText(err, 'Impossible de charger les données du graphique'),
        ),
      );
  }, []);

  // ---------- Règles d'alerte ----------

  function resetRuleForm() {
    setRuleForm(EMPTY_RULE);
    setEditingRuleId(null);
    setFormErrors([]);
  }

  function handleEditRule(rule: AlertRule) {
    setEditingRuleId(rule.id);

    setRuleForm({
      name: rule.name,
      type: rule.type,
      threshold: String(rule.threshold),
      serverId: String(rule.serverId),
    });

    setFormErrors([]);
    setActionError(null);

    window.scrollTo({
      top: 0,
      behavior: 'smooth',
    });
  }

  async function handleSubmitRule(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    setFormErrors([]);
    setSubmitting(true);
    setActionError(null);

    const data = {
      name: ruleForm.name.trim(),
      type: ruleForm.type,
      threshold: Number(ruleForm.threshold),
      serverId: Number(ruleForm.serverId),
    };

    try {
      if (editingRuleId !== null) {
        const updated = await api.patch<AlertRule>(
          `/alerts/rules/${editingRuleId}`,
          data,
        );

        setRules((previous) =>
          previous.map((rule) =>
            rule.id === updated.id ? updated : rule,
          ),
        );
      } else {
        const created = await api.post<AlertRule>(
          '/alerts/rules',
          data,
        );

        setRules((previous) => [created, ...previous]);
      }

      resetRuleForm();
    } catch (err) {
      setFormErrors(
        err instanceof ApiError
          ? err.messages
          : ['Une erreur est survenue'],
      );
    } finally {
      setSubmitting(false);
    }
  }

  async function handleDeleteRule(rule: AlertRule) {
    const confirmed = window.confirm(
      `Voulez-vous vraiment supprimer la règle "${rule.name}" ?`,
    );

    if (!confirmed) return;

    setActionError(null);

    try {
      await api.delete(`/alerts/rules/${rule.id}`);

      setRules((previous) =>
        previous.filter((item) => item.id !== rule.id),
      );

      if (editingRuleId === rule.id) {
        resetRuleForm();
      }
    } catch (err) {
      setActionError(
        errorText(
          err,
          'Impossible de supprimer cette règle. Elle est peut-être associée à des alertes.',
        ),
      );
    }
  }

  async function handleToggleRule(rule: AlertRule) {
    setActionError(null);

    try {
      const updated = await api.patch<AlertRule>(
        `/alerts/rules/${rule.id}/toggle`,
        {},
      );

      setRules((previous) =>
        previous.map((item) =>
          item.id === updated.id ? updated : item,
        ),
      );
    } catch (err) {
      setActionError(errorText(err, 'Action impossible'));
    }
  }

  // ---------- Gestion des alertes ----------

  async function changeAlertStatus(
    alert: Alert,
    action: 'acknowledge' | 'resolve',
  ) {
    setActionError(null);

    try {
      const updated = await api.patch<Alert>(
        `/alerts/${alert.id}/${action}`,
        {},
      );

      setAlerts((previous) =>
        previous
          .map((item) =>
            item.id === updated.id ? updated : item,
          )
          .filter(
            (item) =>
              (!statusFilter || item.status === statusFilter) &&
              (!severityFilter || item.severity === severityFilter) &&
              (!serverFilter ||
                item.serverId === Number(serverFilter)),
          ),
      );

      setChartAlerts((previous) =>
        previous.map((item) =>
          item.id === updated.id ? updated : item,
        ),
      );
    } catch (err) {
      setActionError(errorText(err, 'Action impossible'));
    }
  }

  // ---------- Données du tableau de bord ----------

  const openCount = alerts.filter(
    (alert) => alert.status === 'OPEN',
  ).length;

  const chartData = getLastSevenDays(chartAlerts);

  return (
    <ProtectedRoute>
      <DashboardLayout>
        <div className="max-w-6xl text-slate-800">
          <h1 className="mb-6 text-3xl font-bold">
            Alertes
          </h1>

          {error && (
            <p className="mb-4 rounded bg-red-100 p-3 text-red-700">
              {error}
            </p>
          )}

          {actionError && (
            <p className="mb-4 rounded bg-red-100 p-3 text-red-700">
              {actionError}
            </p>
          )}

          {/* ---------- Graphique des alertes ---------- */}

          <section className="mb-10 rounded-xl bg-white p-6 shadow-sm">
            <h2 className="mb-2 text-2xl font-semibold">
              Évolution des alertes
            </h2>

            <p className="mb-6 text-sm text-gray-500">
              Nombre d'alertes créées durant les 7 derniers jours.
            </p>

            <div className="h-72 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={chartData}>
                  <CartesianGrid strokeDasharray="3 3" />
                  <XAxis dataKey="label" />
                  <YAxis allowDecimals={false} />
                  <Tooltip
                    formatter={(value) => [
                      `${value ?? 0} alerte(s)`,
                      'Nombre',
                    ]}
                  />
                  <Bar
                    dataKey="count"
                    name="Alertes"
                    fill="#2563eb"
                    radius={[6, 6, 0, 0]}
                  />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </section>

          {/* ---------- Règles d'alerte ---------- */}

          <section className="mb-10">
            <h2 className="mb-4 text-2xl font-semibold">
              Règles d'alerte
            </h2>

            <CanManage>
              <form
                onSubmit={handleSubmitRule}
                className="mb-6 space-y-4 rounded-xl bg-white p-6 shadow-sm"
              >
                <h3 className="text-lg font-semibold">
                  {editingRuleId !== null
                    ? 'Modifier la règle'
                    : 'Nouvelle règle'}
                </h3>

                <p className="text-sm text-gray-500">
                  Une alerte est créée automatiquement quand une
                  métrique du serveur dépasse le seuil.
                </p>

                {formErrors.length > 0 && (
                  <ul className="rounded bg-red-100 p-3 text-red-700">
                    {formErrors.map((message, index) => (
                      <li key={`${index}-${message}`}>
                        {message}
                      </li>
                    ))}
                  </ul>
                )}

                <div className="grid grid-cols-1 gap-4 md:grid-cols-4">
                  <div>
                    <label htmlFor="ruleName" className="mb-1 block">
                      Nom *
                    </label>
                    <input
                      id="ruleName"
                      value={ruleForm.name}
                      onChange={(e) =>
                        setRuleForm({
                          ...ruleForm,
                          name: e.target.value,
                        })
                      }
                      required
                      placeholder="Ex. : CPU élevé"
                      className={inputClass}
                    />
                  </div>

                  <div>
                    <label htmlFor="ruleType" className="mb-1 block">
                      Métrique *
                    </label>
                    <select
                      id="ruleType"
                      value={ruleForm.type}
                      onChange={(e) =>
                        setRuleForm({
                          ...ruleForm,
                          type: e.target.value as MetricType,
                        })
                      }
                      className={inputClass}
                    >
                      <option value="CPU">CPU</option>
                      <option value="RAM">RAM</option>
                    </select>
                  </div>

                  <div>
                    <label
                      htmlFor="ruleThreshold"
                      className="mb-1 block"
                    >
                      Seuil (%) *
                    </label>
                    <input
                      id="ruleThreshold"
                      type="number"
                      min={0}
                      max={100}
                      value={ruleForm.threshold}
                      onChange={(e) =>
                        setRuleForm({
                          ...ruleForm,
                          threshold: e.target.value,
                        })
                      }
                      required
                      placeholder="Ex. : 80"
                      className={inputClass}
                    />
                  </div>

                  <div>
                    <label htmlFor="ruleServer" className="mb-1 block">
                      Serveur *
                    </label>
                    <select
                      id="ruleServer"
                      value={ruleForm.serverId}
                      onChange={(e) =>
                        setRuleForm({
                          ...ruleForm,
                          serverId: e.target.value,
                        })
                      }
                      required
                      className={inputClass}
                    >
                      <option value="">Choisir un serveur</option>
                      {servers.map((server) => (
                        <option key={server.id} value={server.id}>
                          {server.name} (n° {server.id})
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div className="flex flex-wrap gap-2">
                  <button
                    type="submit"
                    disabled={submitting}
                    className="rounded bg-blue-600 px-4 py-2 text-white disabled:opacity-50"
                  >
                    {submitting
                      ? 'Enregistrement...'
                      : editingRuleId !== null
                        ? 'Enregistrer les modifications'
                        : 'Créer la règle'}
                  </button>

                  {editingRuleId !== null && (
                    <button
                      type="button"
                      onClick={resetRuleForm}
                      className="rounded bg-gray-500 px-4 py-2 text-white"
                    >
                      Annuler
                    </button>
                  )}
                </div>
              </form>
            </CanManage>

            {rules.length === 0 ? (
              <p>Aucune règle pour le moment.</p>
            ) : (
              <div className="overflow-x-auto rounded-xl bg-white shadow-sm">
                <table className="w-full text-left">
                  <thead>
                    <tr className="border-b bg-gray-100 text-gray-800">
                      <th className="p-3">Nom</th>
                      <th className="p-3">Condition</th>
                      <th className="p-3">Serveur</th>
                      <th className="p-3">État</th>
                      <CanManage>
                        <th className="p-3">Actions</th>
                      </CanManage>
                    </tr>
                  </thead>

                  <tbody>
                    {rules.map((rule) => (
                      <tr key={rule.id} className="border-b">
                        <td className="p-3 font-medium">
                          {rule.name}
                        </td>

                        <td className="p-3">
                          {rule.type} &gt; {rule.threshold} %
                        </td>

                        <td className="p-3">
                          {rule.server?.name ??
                            `Serveur n° ${rule.serverId}`}
                        </td>

                        <td className="p-3">
                          <span
                            className={`rounded-full px-3 py-1 text-sm font-semibold ${
                              rule.enabled
                                ? 'bg-green-100 text-green-700'
                                : 'bg-gray-200 text-gray-700'
                            }`}
                          >
                            {rule.enabled ? 'Active' : 'Désactivée'}
                          </span>
                        </td>

                        <CanManage>
                          <td className="p-3">
                            <div className="flex flex-wrap gap-2">
                              <button
                                onClick={() => handleEditRule(rule)}
                                className="rounded bg-blue-600 px-3 py-1 text-white"
                              >
                                Modifier
                              </button>

                              <button
                                onClick={() => handleToggleRule(rule)}
                                className="rounded bg-slate-600 px-3 py-1 text-white"
                              >
                                {rule.enabled
                                  ? 'Désactiver'
                                  : 'Activer'}
                              </button>

                              <button
                                onClick={() => handleDeleteRule(rule)}
                                className="rounded bg-red-600 px-3 py-1 text-white"
                              >
                                Supprimer
                              </button>
                            </div>
                          </td>
                        </CanManage>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>

          {/* ---------- Liste des alertes ---------- */}

          <section>
            <div className="mb-4 flex flex-wrap items-end justify-between gap-4">
              <h2 className="text-2xl font-semibold">
                Alertes
                {openCount > 0 && (
                  <span className="ml-2 rounded-full bg-red-600 px-3 py-1 text-base text-white">
                    {openCount} ouverte{openCount > 1 ? 's' : ''}
                  </span>
                )}
              </h2>
            </div>

            {/* Filtres */}

            <div className="mb-6 grid grid-cols-1 gap-4 rounded-xl bg-white p-4 shadow-sm md:grid-cols-3">
              <div>
                <label
                  htmlFor="statusFilter"
                  className="mb-1 block font-medium"
                >
                  Filtrer par statut
                </label>

                <select
                  id="statusFilter"
                  value={statusFilter}
                  onChange={(e) => setStatusFilter(e.target.value)}
                  className={inputClass}
                >
                  <option value="">Tous les statuts</option>
                  {STATUSES.map((status) => (
                    <option key={status} value={status}>
                      {status}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label
                  htmlFor="severityFilter"
                  className="mb-1 block font-medium"
                >
                  Filtrer par gravité
                </label>

                <select
                  id="severityFilter"
                  value={severityFilter}
                  onChange={(e) => setSeverityFilter(e.target.value)}
                  className={inputClass}
                >
                  <option value="">Toutes les gravités</option>
                  {SEVERITIES.map((severity) => (
                    <option key={severity} value={severity}>
                      {severity}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label
                  htmlFor="serverFilter"
                  className="mb-1 block font-medium"
                >
                  Filtrer par serveur
                </label>

                <select
                  id="serverFilter"
                  value={serverFilter}
                  onChange={(e) => setServerFilter(e.target.value)}
                  className={inputClass}
                >
                  <option value="">Tous les serveurs</option>
                  {servers.map((server) => (
                    <option key={server.id} value={server.id}>
                      {server.name}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {loading && <p>Chargement...</p>}

            {!loading && alerts.length === 0 && (
              <div className="rounded-xl border border-slate-200 bg-white p-8 text-center shadow-sm">
                <p className="text-lg font-semibold text-slate-700">
                  Aucune alerte trouvée
                </p>
                <p className="mt-2 text-sm text-slate-500">
                  Aucune alerte ne correspond aux filtres sélectionnés.
                </p>
              </div>
            )}

            {!loading && alerts.length > 0 && (
              <div className="overflow-x-auto rounded-xl bg-white shadow-sm">
                <table className="w-full text-left">
                  <thead>
                    <tr className="border-b bg-gray-100 text-gray-800">
                      <th className="p-3">Date</th>
                      <th className="p-3">Message</th>
                      <th className="p-3">Serveur</th>
                      <th className="p-3">Gravité</th>
                      <th className="p-3">Statut</th>
                      <CanManage>
                        <th className="p-3">Actions</th>
                      </CanManage>
                    </tr>
                  </thead>

                  <tbody>
                    {alerts.map((alert) => (
                      <tr key={alert.id} className="border-b">
                        <td className="p-3 text-sm">
                          {new Date(alert.createdAt).toLocaleString(
                            'fr-FR',
                          )}
                        </td>

                        <td className="p-3">
                          {alert.message}
                        </td>

                        <td className="p-3">
                          {alert.server?.name ??
                            `Serveur n° ${alert.serverId}`}
                        </td>

                        <td className="p-3">
                          <span
                            className={`rounded-full px-3 py-1 text-sm font-semibold ${SEVERITY_STYLES[alert.severity]}`}
                          >
                            {alert.severity}
                          </span>
                        </td>

                        <td className="p-3">
                          <span
                            className={`rounded-full px-3 py-1 text-sm font-semibold ${STATUS_STYLES[alert.status]}`}
                          >
                            {alert.status}
                          </span>
                        </td>

                        <CanManage>
                          <td className="p-3">
                            <div className="flex flex-wrap gap-2">
                              {alert.status === 'OPEN' && (
                                <button
                                  onClick={() =>
                                    changeAlertStatus(
                                      alert,
                                      'acknowledge',
                                    )
                                  }
                                  className="rounded bg-orange-500 px-3 py-1 text-white"
                                >
                                  Prendre en charge
                                </button>
                              )}

                              {alert.status !== 'RESOLVED' && (
                                <button
                                  onClick={() =>
                                    changeAlertStatus(
                                      alert,
                                      'resolve',
                                    )
                                  }
                                  className="rounded bg-green-600 px-3 py-1 text-white"
                                >
                                  Résoudre
                                </button>
                              )}
                            </div>
                          </td>
                        </CanManage>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </div>
      </DashboardLayout>
    </ProtectedRoute>
  );
}
