import { useState } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { ChevronLeft, ChevronRight, Zap, Filter, Download, Search } from 'lucide-react'
import { transactionsApi } from '../api'
import { RiskBadge, ProbBar, Spinner, EmptyState } from '../components/ui'
import AnalyzeModal, { ExplainModal } from '../components/AnalyzeModal'
import type { Transaction, TransactionRequest, Page } from '../types'

const STATUS_LABELS: Record<string, string> = {
  PENDING: 'En attente', ANALYZED: 'Analysé',
  FLAGGED: 'Signalé', CLEARED: 'Validé', BLOCKED: 'Bloqué',
}

const STATUS_COLORS: Record<string, string> = {
  PENDING:  'text-fg2 bg-surface2',
  ANALYZED: 'text-brand-500 dark:text-blue-400 bg-brand-50 dark:bg-blue-950/50',
  FLAGGED:  'text-red-600   dark:text-red-400  bg-red-50   dark:bg-red-950/50',
  CLEARED:  'text-green-600 dark:text-green-400 bg-green-50 dark:bg-green-950/50',
  BLOCKED:  'text-orange-600 dark:text-orange-400 bg-orange-50 dark:bg-orange-950/50',
}

export default function TransactionsPage() {
  const [page, setPage]                = useState(0)
  const [search, setSearch]            = useState('')
  const [filterStatus, setFilterStatus] = useState('')
  const [showAnalyze, setShowAnalyze]  = useState(false)
  const [explainId, setExplainId]      = useState<number | null>(null)
  const queryClient = useQueryClient()

  const { data, isLoading } = useQuery<Page<Transaction>>({
    queryKey: ['transactions', page, filterStatus],
    queryFn:  () => transactionsApi.getAll({
      page, size: 15,
      ...(filterStatus ? { status: filterStatus } : {}),
    }).then(r => r.data),
  })

  const analyzeMutation = useMutation({
    mutationFn: (req: TransactionRequest) => transactionsApi.analyze(req),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['transactions'] })
      queryClient.invalidateQueries({ queryKey: ['dashboard-stats'] })
      setShowAnalyze(false)
    },
  })

  // Filtrage local par montant/id
  const filtered = data?.content?.filter(tx => {
    if (!search) return true
    return String(tx.id).includes(search) ||
           String(tx.amount).includes(search)
  }) ?? []

  return (
    <div className="space-y-5 max-w-6xl mx-auto">

      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-bold text-fg">Transactions</h1>
          <p className="text-sm text-fg3 mt-0.5">
            {data?.totalElements?.toLocaleString() ?? '—'} transactions analysées
          </p>
        </div>
        <button className="btn-primary flex items-center gap-2"
                onClick={() => setShowAnalyze(true)}>
          <Zap size={14} />
          Analyser une transaction
        </button>
      </div>

      {/* Filtres */}
      <div className="flex items-center gap-3">
        <div className="relative flex-1 max-w-xs">
          <Search size={13} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-fg3" />
          <input
            type="text" placeholder="Rechercher par ID ou montant..."
            value={search} onChange={e => setSearch(e.target.value)}
            className="w-full pl-8 pr-3 py-1.5 bg-surface2 border border-line2
                       rounded-lg text-xs text-fg placeholder-fg3
                       focus:outline-none focus:border-blue-500"
          />
        </div>
        <div className="flex items-center gap-1.5">
          <Filter size={13} className="text-fg3" />
          <select
            value={filterStatus} onChange={e => { setFilterStatus(e.target.value); setPage(0) }}
            className="bg-surface2 border border-line2 rounded-lg px-2 py-1.5
                       text-xs text-fg2 focus:outline-none focus:border-blue-500"
          >
            <option value="">Tous les statuts</option>
            {Object.entries(STATUS_LABELS).map(([k, v]) => (
              <option key={k} value={k}>{v}</option>
            ))}
          </select>
        </div>
        {(search || filterStatus) && (
          <button
            onClick={() => { setSearch(''); setFilterStatus(''); setPage(0) }}
            className="text-xs text-fg3 hover:text-fg transition-colors"
          >
            Réinitialiser
          </button>
        )}
      </div>

      {/* Table */}
      <div className="card p-0 overflow-hidden">
        {isLoading ? (
          <div className="flex justify-center py-16"><Spinner size={7} /></div>
        ) : !filtered.length ? (
          <EmptyState message="Aucune transaction pour le moment" />
        ) : (
          <>
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-line text-[10px] text-fg3
                               uppercase tracking-wider">
                  <th className="text-left px-5 py-3 font-medium">ID</th>
                  <th className="text-left px-4 py-3 font-medium">Montant</th>
                  <th className="text-left px-4 py-3 font-medium w-40">P(Fraude) XGB</th>
                  <th className="text-left px-4 py-3 font-medium w-40">Score Anomalie IF</th>
                  <th className="text-left px-4 py-3 font-medium">Risque</th>
                  <th className="text-left px-4 py-3 font-medium">Statut</th>
                  <th className="text-left px-4 py-3 font-medium">Analysé le</th>
                  <th className="px-4 py-3" />
                </tr>
              </thead>
              <tbody className="divide-y divide-line/50">
                {filtered.map((tx: Transaction) => (
                  <tr key={tx.id}
                      className={`transition-colors hover:bg-surface2/30
                                  ${tx.isFraud ? 'bg-red-50/70 dark:bg-red-950/10' : ''}`}>
                    <td className="px-5 py-3 text-fg2 font-mono text-xs">
                      #{tx.id}
                    </td>
                    <td className="px-4 py-3">
                      <span className="text-fg font-semibold">{tx.amount?.toFixed(2)}</span>
                      <span className="text-fg3 text-xs ml-1">€</span>
                    </td>
                    <td className="px-4 py-3 w-40">
                      {tx.fraudProbability != null
                        ? <ProbBar value={tx.fraudProbability} />
                        : <span className="text-xs text-fg3">—</span>
                      }
                    </td>
                    <td className="px-4 py-3 w-40">
                      {tx.anomalyScore != null
                        ? <ProbBar value={tx.anomalyScore} />
                        : <span className="text-xs text-fg3">—</span>
                      }
                    </td>
                    <td className="px-4 py-3">
                      <RiskBadge level={tx.riskLevel} />
                    </td>
                    <td className="px-4 py-3">
                      <span className={`text-[10px] px-1.5 py-0.5 rounded font-medium
                                        ${STATUS_COLORS[tx.status] ?? 'text-fg2 bg-surface2'}`}>
                        {STATUS_LABELS[tx.status] ?? tx.status}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-xs text-fg3">
                      {tx.analyzedAt
                        ? new Date(tx.analyzedAt).toLocaleString('fr-FR')
                        : '—'}
                    </td>
                    <td className="px-4 py-3">
                      {tx.fraudProbability != null && (
                        <button
                          className="btn-ghost text-xs py-1"
                          onClick={() => setExplainId(tx.id)}
                        >
                          SHAP
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>

            {/* Pagination */}
            {data && data.totalPages > 1 && (
              <div className="flex items-center justify-between px-5 py-3
                              border-t border-line bg-surface/30">
                <span className="text-xs text-fg3">
                  Page {(data.number ?? 0) + 1} / {data.totalPages} ·{' '}
                  {data.totalElements?.toLocaleString()} entrées
                </span>
                <div className="flex gap-1">
                  <button className="btn-ghost p-1.5"
                          onClick={() => setPage(p => p - 1)}
                          disabled={data.first}>
                    <ChevronLeft size={14} />
                  </button>
                  {/* Numéros de pages */}
                  {Array.from({ length: Math.min(5, data.totalPages) }, (_, i) => {
                    const p = Math.max(0, Math.min(
                      data.number - 2 + i,
                      data.totalPages - 1
                    ))
                    return (
                      <button key={p}
                              onClick={() => setPage(p)}
                              className={`text-xs w-7 h-7 rounded-lg transition-colors ${
                                p === data.number
                                  ? 'bg-blue-600 text-white'
                                  : 'btn-ghost'
                              }`}>
                        {p + 1}
                      </button>
                    )
                  })}
                  <button className="btn-ghost p-1.5"
                          onClick={() => setPage(p => p + 1)}
                          disabled={data.last}>
                    <ChevronRight size={14} />
                  </button>
                </div>
              </div>
            )}
          </>
        )}
      </div>

      {/* Légende des modèles */}
      <div className="flex items-center gap-6 text-[10px] text-fg3 px-1">
        <span className="flex items-center gap-1.5">
          <span className="w-3 h-1.5 bg-red-500 rounded" />
          P(Fraude) — XGBoost Optuna (supervisé)
        </span>
        <span className="flex items-center gap-1.5">
          <span className="w-3 h-1.5 bg-orange-500 rounded" />
          Score Anomalie — Isolation Forest (non supervisé)
        </span>
        <span className="flex items-center gap-1.5">
          <span className="w-2 h-2 bg-red-100 dark:bg-red-950/50 border border-red-300 dark:border-red-800 rounded" />
          Ligne rouge = transaction marquée comme fraude
        </span>
      </div>

      {/* Modals */}
      {showAnalyze && (
        <AnalyzeModal
          onClose={() => setShowAnalyze(false)}
          onSubmit={(data) => analyzeMutation.mutate(data)}
          loading={analyzeMutation.isPending}
          error={(analyzeMutation.error as {response?: {data?: {message?: string}}})
            ?.response?.data?.message}
        />
      )}
      {explainId !== null && (
        <ExplainModal id={explainId} onClose={() => setExplainId(null)} />
      )}
    </div>
  )
}
