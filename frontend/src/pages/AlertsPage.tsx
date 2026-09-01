import { useState } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { CheckCircle, Clock, ShieldOff, Filter, AlertTriangle } from 'lucide-react'
import { alertsApi } from '../api'
import { RiskBadge, Spinner, EmptyState } from '../components/ui'
import { Modal } from '../components/AnalyzeModal'
import { useAuth } from '../hooks/useAuth'
import type { Alert, Page, RiskLevel } from '../types'

const SEVERITY_ICON: Record<RiskLevel, string> = {
  LOW: '🟢', MEDIUM: '🟡', HIGH: '🟠', CRITICAL: '🔴',
}

export default function AlertsPage() {
  const { user } = useAuth()
  const isViewer = user?.role === 'VIEWER'
  const [unresolvedOnly, setUnresolvedOnly] = useState(true)
  const [severityFilter, setSeverityFilter] = useState<string>('')
  const [confirmingAlert, setConfirmingAlert] = useState<Alert | null>(null)
  const queryClient = useQueryClient()

  const { data, isLoading } = useQuery<Page<Alert>>({
    queryKey: ['alerts', unresolvedOnly, severityFilter],
    queryFn:  () => alertsApi.getAll({
      unresolvedOnly, size: 40,
      ...(severityFilter ? { severity: severityFilter } : {}),
    }).then(r => r.data),
    refetchInterval: 15_000,
  })

  const resolveMutation = useMutation({
    mutationFn: (id: number) => alertsApi.resolve(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['alerts'] })
      setConfirmingAlert(null)
    },
  })

  const alerts = data?.content ?? []
  const critical = alerts.filter(a => a.severity === 'CRITICAL' && !a.resolved).length
  const high     = alerts.filter(a => a.severity === 'HIGH'     && !a.resolved).length

  return (
    <div className="space-y-5 max-w-4xl mx-auto">

      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-bold text-fg">Alertes</h1>
          <p className="text-sm text-fg3 mt-0.5">
            {data?.totalElements ?? '—'} alerte(s) · générées automatiquement
            pour les risques HIGH et CRITICAL
          </p>
        </div>
        {(critical > 0 || high > 0) && (
          <div className="flex items-center gap-2">
            {critical > 0 && (
              <span className="flex items-center gap-1.5 text-xs text-red-600 dark:text-red-400
                               bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900/50 rounded-lg px-2.5 py-1">
                🔴 {critical} critique{critical > 1 ? 's' : ''}
              </span>
            )}
            {high > 0 && (
              <span className="flex items-center gap-1.5 text-xs text-orange-600 dark:text-orange-400
                               bg-orange-50 dark:bg-orange-950/40 border border-orange-200 dark:border-orange-900/50 rounded-lg px-2.5 py-1">
                🟠 {high} haute{high > 1 ? 's' : ''}
              </span>
            )}
          </div>
        )}
      </div>

      {/* Filtres */}
      <div className="flex items-center gap-3">
        <button
          onClick={() => setUnresolvedOnly(v => !v)}
          className={`text-xs px-3 py-1.5 rounded-lg border transition-colors ${
            unresolvedOnly
              ? 'bg-brand-50 dark:bg-blue-600/20 border-brand-200 dark:border-blue-700 text-brand-500 dark:text-blue-400'
              : 'border-line2 text-fg2 hover:border-line2'
          }`}
        >
          {unresolvedOnly ? '✓ Non résolues' : 'Toutes les alertes'}
        </button>

        <div className="flex items-center gap-1.5">
          <Filter size={13} className="text-fg3" />
          <select
            value={severityFilter}
            onChange={e => setSeverityFilter(e.target.value)}
            className="bg-surface2 border border-line2 rounded-lg px-2 py-1.5
                       text-xs text-fg2 focus:outline-none focus:border-brand-500"
          >
            <option value="">Toutes sévérités</option>
            <option value="CRITICAL">🔴 Critique</option>
            <option value="HIGH">🟠 Haute</option>
            <option value="MEDIUM">🟡 Moyenne</option>
            <option value="LOW">🟢 Basse</option>
          </select>
        </div>
      </div>

      {/* Liste alertes */}
      <div className="space-y-2">
        {isLoading ? (
          <div className="flex justify-center py-16"><Spinner size={7} /></div>
        ) : !alerts.length ? (
          <div className="card">
            <EmptyState message="Aucune alerte — système opérationnel ✓" />
          </div>
        ) : (
          alerts.map((alert: Alert) => (
            <div key={alert.id}
                 className={`card transition-all ${
                   alert.resolved
                     ? 'opacity-40 border-line'
                     : alert.severity === 'CRITICAL'
                       ? 'border-red-300 dark:border-red-900/50 bg-red-50 dark:bg-red-950/10'
                       : alert.severity === 'HIGH'
                         ? 'border-orange-300 dark:border-orange-900/50 bg-orange-50 dark:bg-orange-950/10'
                         : ''
                 }`}>
              <div className="flex items-start gap-4">

                {/* Icône sévérité */}
                <div className="flex-shrink-0 text-lg mt-0.5">
                  {SEVERITY_ICON[alert.severity]}
                </div>

                {/* Contenu */}
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 mb-1">
                    <RiskBadge level={alert.severity} />
                    <span className="text-xs text-fg3 font-mono">
                      Tx #{alert.transactionId}
                    </span>
                    {alert.resolved && (
                      <span className="text-xs text-green-600 dark:text-green-500 flex items-center gap-1">
                        <CheckCircle size={11} />Résolue
                      </span>
                    )}
                  </div>
                  <p className="text-sm text-fg font-medium">{alert.message}</p>
                  <div className="flex items-center gap-3 mt-1.5">
                    <span className="text-[10px] text-fg3 flex items-center gap-1">
                      <Clock size={10} />
                      {new Date(alert.createdAt).toLocaleString('fr-FR')}
                    </span>
                    {alert.severity === 'CRITICAL' && !alert.resolved && (
                      <span className="text-[10px] text-red-600 dark:text-red-400">
                        ⚠ Nécessite une action immédiate
                      </span>
                    )}
                  </div>
                </div>

                {/* Action */}
                {!alert.resolved && !isViewer && (
                  <button
                    className="flex-shrink-0 flex items-center gap-1.5 text-xs
                               text-green-600 dark:text-green-400 hover:text-green-500 dark:hover:text-green-300
                               hover:bg-green-50 dark:hover:bg-green-950/30
                               px-3 py-1.5 rounded-lg border border-transparent
                               hover:border-green-300 dark:hover:border-green-900/50 transition-all
                               disabled:opacity-40 disabled:cursor-not-allowed"
                    onClick={() => setConfirmingAlert(alert)}
                    disabled={resolveMutation.isPending}
                  >
                    <CheckCircle size={13} />
                    Marquer résolue
                  </button>
                )}
              </div>
            </div>
          ))
        )}
      </div>

      {/* Info métier */}
      {!isLoading && (
        <div className="flex items-start gap-2 text-[10px] text-fg3 px-1">
          <ShieldOff size={11} className="mt-0.5 flex-shrink-0" />
          <span>
            Les alertes sont générées automatiquement quand P(fraude) ≥ seuil optimal
            ET/OU score anomalie ≥ 0.85. Le niveau CRITICAL requiert les deux conditions
            simultanément (XGBoost + Isolation Forest en accord).
          </span>
        </div>
      )}

      {/* Confirmation avant résolution */}
      {confirmingAlert && (
        <Modal title="Marquer cette alerte comme résolue ?" onClose={() => setConfirmingAlert(null)}>
          <div className="space-y-4">
            <div className="flex items-start gap-3 bg-orange-50 dark:bg-orange-950/30
                            border border-orange-200 dark:border-orange-900/50 rounded-lg px-3 py-2.5">
              <AlertTriangle size={16} className="text-orange-600 dark:text-orange-400 flex-shrink-0 mt-0.5" />
              <p className="text-xs text-fg2">
                Transaction <span className="font-mono">#{confirmingAlert.transactionId}</span> —{' '}
                {confirmingAlert.message}
                <br />
                Cette action est enregistrée avec ton nom d'utilisateur et l'heure actuelle,
                et ne peut pas être annulée depuis l'interface.
              </p>
            </div>
            <div className="flex justify-end gap-2">
              <button onClick={() => setConfirmingAlert(null)} className="btn-ghost border border-line">
                Annuler
              </button>
              <button
                onClick={() => resolveMutation.mutate(confirmingAlert.id)}
                disabled={resolveMutation.isPending}
                className="btn-primary !bg-green-600 hover:!bg-green-500 flex items-center gap-2"
              >
                <CheckCircle size={14} />
                {resolveMutation.isPending ? 'Confirmation...' : 'Confirmer la résolution'}
              </button>
            </div>
          </div>
        </Modal>
      )}
    </div>
  )
}
