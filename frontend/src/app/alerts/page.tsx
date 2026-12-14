'use client';

import { useEffect, useState, type FormEvent } from 'react';
import ProtectedRoute from '@/components/ProtectedRoute';
import DashboardLayout from '@/components/DashboardLayout';
import CanManage from '@/components/CanManage';
import { api, ApiError, type Server } from '@/lib/api';

// ---------- Types (réponses du backend /alerts) ----------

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

const STATUSES: AlertStatus[] = ['OPEN', 'ACKNOWLEDGED', 'RESOLVED'];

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

const EMPTY_RULE = {
  name: '',
  type: 'CPU' as MetricType,
  threshold: '',
  serverId: '',
};

function errorText(err: unknown, fallback: string) {
  return err instanceof ApiError ? err.message : fallback;
}

export default function AlertsPage() {
  const [alerts, setAlerts] = useState<Alert[]>([]);
  const [rules, setRules] = useState<AlertRule[]>([]);
  const [servers, setServers] = useState<Server[]>([]);
  const [statusFilter, setStatusFilter] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  // Formulaire de règle
  const [ruleForm, setRuleForm] = useState(EMPTY_RULE);
  const [formErrors, setFormErrors] = useState<string[]>([]);
  const [submitting, setSubmitting] = useState(false);

  // Charger les règles et les serveurs une seule fois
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

  // Recharger les alertes à chaque changement de filtre
  useEffect(() => {
    const path = statusFilter ? `/alerts?status=${statusFilter}` : '/alerts';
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
  }, [statusFilter]);

  // ---------- Règles ----------

  async function handleCreateRule(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setFormErrors([]);
    setSubmitting(true);

    try {
      const created = await api.post<AlertRule>('/alerts/rules', {
        name: ruleForm.name.trim(),
        type: ruleForm.type,
        threshold: Number(ruleForm.threshold),
        serverId: Number(ruleForm.serverId),
      });
      setRules((previous) => [created, ...previous]);
      setRuleForm(EMPTY_RULE);
    } catch (err) {
      setFormErrors(
        err instanceof ApiError ? err.messages : ['Une erreur est survenue'],
      );
    } finally {
      setSubmitting(false);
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
        previous.map((item) => (item.id === updated.id ? updated : item)),
      );
    } catch (err) {
      setActionError(errorText(err, 'Action impossible'));
    }
  }

  // ---------- Alertes ----------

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
          .map((item) => (item.id === updated.id ? updated : item))
          // Si un filtre est actif, retirer l'alerte qui n'y correspond plus
          .filter((item) => !statusFilter || item.status === statusFilter),
      );
    } catch (err) {
      setActionError(errorText(err, 'Action impossible'));
    }
  }

  const openCount = alerts.filter((a) => a.status === 'OPEN').length;
  const inputClass = 'w-full rounded border border-gray-400 bg-white p-2';

  return (
    <ProtectedRoute>
      <DashboardLayout>
        <div className="max-w-6xl text-slate-800">
          <h1 className="mb-6 text-3xl font-bold">Alertes</h1>

          {error && (
            <p className="mb-4 rounded bg-red-100 p-3 text-red-700">{error}</p>
          )}

          {actionError && (
            <p className="mb-4 rounded bg-red-100 p-3 text-red-700">
              {actionError}
            </p>
          )}

          {/* ---------- Règles d'alerte ---------- */}
          <section className="mb-10">
            <h2 className="mb-4 text-2xl font-semibold">
              Règles d&apos;alerte
            </h2>

            <CanManage>
              <form
                onSubmit={handleCreateRule}
                className="mb-6 space-y-4 rounded-xl bg-white p-6 shadow-sm"
              >
                <h3 className="text-lg font-semibold">Nouvelle règle</h3>
                <p className="text-sm text-gray-500">
                  Une alerte est créée automatiquement quand une métrique du
                  serveur dépasse le seuil (CRITICAL à partir de 90 %).
                </p>

                {formErrors.length > 0 && (
                  <ul className="rounded bg-red-100 p-3 text-red-700">
                    {formErrors.map((message) => (
                      <li key={message}>{message}</li>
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
                        setRuleForm({ ...ruleForm, name: e.target.value })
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
                    <label htmlFor="ruleThreshold" className="mb-1 block">
                      Seuil (%) *
                    </label>
                    <input
                      id="ruleThreshold"
                      type="number"
                      min={0}
                      max={100}
                      value={ruleForm.threshold}
                      onChange={(e) =>
                        setRuleForm({ ...ruleForm, threshold: e.target.value })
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
                        setRuleForm({ ...ruleForm, serverId: e.target.value })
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

                <button
                  type="submit"
                  disabled={submitting}
                  className="rounded bg-blue-600 px-4 py-2 text-white disabled:opacity-50"
                >
                  {submitting ? 'Enregistrement...' : 'Créer la règle'}
                </button>
              </form>
            </CanManage>

            {rules.length === 0 ? (
              <p>Aucune règle pour le moment.</p>
            ) : (
              <table className="w-full overflow-hidden rounded-xl bg-white text-left shadow-sm">
                <thead>
                  <tr className="border-b bg-gray-100 text-gray-800">
                    <th className="p-3">Nom</th>
                    <th className="p-3">Condition</th>
                    <th className="p-3">Serveur</th>
                    <th className="p-3">État</th>
                    <CanManage>
                      <th className="p-3">Action</th>
                    </CanManage>
                  </tr>
                </thead>
                <tbody>
                  {rules.map((rule) => (
                    <tr key={rule.id} className="border-b">
                      <td className="p-3 font-medium">{rule.name}</td>
                      <td className="p-3">
                        {rule.type} &gt; {rule.threshold} %
                      </td>
                      <td className="p-3">
                        {rule.server?.name ?? `Serveur n° ${rule.serverId}`}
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
                          <button
                            onClick={() => handleToggleRule(rule)}
                            className="rounded bg-slate-600 px-3 py-1 text-white"
                          >
                            {rule.enabled ? 'Désactiver' : 'Activer'}
                          </button>
                        </td>
                      </CanManage>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </section>

          {/* ---------- Alertes ---------- */}
          <section>
            <div className="mb-4 flex flex-wrap items-end justify-between gap-4">
              <h2 className="text-2xl font-semibold">
                Alertes{' '}
                {openCount > 0 && (
                  <span className="ml-2 rounded-full bg-red-600 px-3 py-1 text-base text-white">
                    {openCount} ouverte{openCount > 1 ? 's' : ''}
                  </span>
                )}
              </h2>

              <div>
                <label htmlFor="statusFilter" className="mb-1 block">
                  Filtrer par statut
                </label>
                <select
                  id="statusFilter"
                  value={statusFilter}
                  onChange={(e) => setStatusFilter(e.target.value)}
                  className="rounded border border-gray-400 bg-white p-2"
                >
                  <option value="">Tous les statuts</option>
                  {STATUSES.map((status) => (
                    <option key={status} value={status}>
                      {status}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {loading && <p>Chargement...</p>}

            {!loading && alerts.length === 0 && (
              <p>Aucune alerte pour le moment.</p>
            )}

            {alerts.length > 0 && (
              <table className="w-full overflow-hidden rounded-xl bg-white text-left shadow-sm">
                <thead>
                  <tr className="border-b bg-gray-100 text-gray-800">
                    <th className="p-3">ID</th>
                    <th className="p-3">Date</th>
                    <th className="p-3">Message</th>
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
                      <td className="p-3 font-semibold text-gray-700">
                        #{alert.id}
                      </td>

                      <td className="p-3 text-sm">
                        {new Date(alert.createdAt).toLocaleString('fr-FR')}
                      </td>

                      <td className="p-3">{alert.message}</td>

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
                        <td className="flex gap-2 p-3">
                          {alert.status === 'OPEN' && (
                            <button
                              onClick={() => changeAlertStatus(alert, 'acknowledge')}
                              className="rounded bg-orange-500 px-3 py-1 text-white"
                            >
                              Prendre en charge
                            </button>
                          )}

                          {alert.status !== 'RESOLVED' && (
                            <button
                              onClick={() => changeAlertStatus(alert, 'resolve')}
                              className="rounded bg-green-600 px-3 py-1 text-white"
                            >
                              Résoudre
                            </button>
                          )}
                        </td>
                      </CanManage>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </section>
        </div>
      </DashboardLayout>
    </ProtectedRoute>
  );
}