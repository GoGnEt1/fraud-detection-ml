import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, Cell, ResponsiveContainer
} from 'recharts'
import { Search, Loader2, Info, Brain } from 'lucide-react'
import { transactionsApi } from '../api'
import { Spinner } from '../components/ui'
import ShapWaterfall from '../components/ShapWaterfall'
import { useTheme } from '../hooks/useTheme'
import { SHAP_FEATURES } from '../constants/ml'
import type { ShapExplanation } from '../types'

const DIRECTION_COLOR: Record<string, string> = {
  fraud: '#ef4444', legit: '#3b82f6', mixed: '#f97316',
}

export default function ExplicabilityPage() {
  const { theme } = useTheme()
  const isDark = theme === 'dark'
  const gridColor = isDark ? '#262d37' : '#e1e4e9'
  const tickColor = isDark ? '#9ca3af' : '#57606a'

  const [idInput, setIdInput] = useState('')
  const [activeId, setActiveId] = useState<number | null>(null)

  const { data, isFetching, isError } = useQuery<ShapExplanation>({
    queryKey: ['explore-explain', activeId],
    queryFn:  () => transactionsApi.explain(activeId!).then(r => r.data),
    enabled:  activeId !== null,
  })

  const handleExplore = (e: React.FormEvent) => {
    e.preventDefault()
    const id = parseInt(idInput, 10)
    if (!Number.isNaN(id)) setActiveId(id)
  }

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-lg font-bold text-fg">Explicabilité du modèle</h1>
        <p className="text-xs text-fg3 mt-0.5">
          Comprendre pourquoi XGBoost Optuna classe une transaction comme frauduleuse — via SHAP (SHapley Additive exPlanations).
        </p>
      </div>

      {/* ── Méthodologie ───────────────────────────────── */}
      <div className="card border-l-4 border-l-brand-500 bg-brand-50/60 dark:bg-blue-950/20">
        <div className="flex items-start gap-3">
          <Brain size={18} className="text-brand-500 dark:text-blue-400 mt-0.5 flex-shrink-0" />
          <div className="text-xs text-fg2 leading-relaxed space-y-1.5">
            <p>
              <span className="text-brand-600 dark:text-blue-300 font-medium">TreeExplainer</span>{' '}
              calcule, pour chaque transaction, la contribution exacte de chaque feature à l'écart entre
              une prédiction de référence (valeur de base) et le score final du modèle. La somme de toutes
              les contributions SHAP reconstruit précisément ce score.
            </p>
            <p>
              Une valeur SHAP <span className="text-red-600 dark:text-red-400 font-medium">positive (rouge)</span> pousse
              la prédiction vers la fraude ; une valeur <span className="text-brand-500 dark:text-blue-400 font-medium">négative (bleue)</span> la
              pousse vers une transaction légitime.
            </p>
          </div>
        </div>
      </div>

      {/* ── Importance globale ─────────────────────────── */}
      <div className="card">
        <div className="flex items-center justify-between mb-1">
          <h2 className="text-sm font-semibold text-fg">Importance globale des features</h2>
          <div className="flex items-center gap-3 text-xs">
            {Object.entries({ fraud: 'Fraude', legit: 'Légitimité', mixed: 'Mixte' }).map(([k, l]) => (
              <span key={k} className="flex items-center gap-1">
                <span className="w-2 h-2 rounded-full inline-block" style={{ background: DIRECTION_COLOR[k] }} />
                <span className="text-fg3">{l}</span>
              </span>
            ))}
          </div>
        </div>
        <p className="text-xs text-fg3 mb-4">
          Moyenne des |valeurs SHAP| sur l'échantillon de test (500 transactions) — plus la barre est longue,
          plus la feature pèse dans les décisions du modèle.
        </p>
        <ResponsiveContainer width="100%" height={280}>
          <BarChart data={SHAP_FEATURES} layout="vertical" margin={{ left: 8, right: 16 }}>
            <CartesianGrid strokeDasharray="3 3" stroke={gridColor} horizontal={false} />
            <XAxis type="number" tick={{ fill: tickColor, fontSize: 10 }} />
            <YAxis type="category" dataKey="feature" width={90}
                   tick={{ fill: tickColor, fontSize: 11, fontFamily: 'monospace' }} />
            <Tooltip
              contentStyle={{
                background: isDark ? '#11161d' : '#ffffff',
                border: `1px solid ${gridColor}`, borderRadius: 8, fontSize: 12,
              }}
            />
            <Bar dataKey="importance" radius={[0, 4, 4, 0]}>
              {SHAP_FEATURES.map((f) => (
                <Cell key={f.feature} fill={DIRECTION_COLOR[f.direction]} fillOpacity={0.85} />
              ))}
            </Bar>
          </BarChart>
        </ResponsiveContainer>
        <p className="flex items-start gap-2 text-[11px] text-fg3 mt-3 bg-surface2 rounded-lg px-3 py-2">
          <Info size={12} className="flex-shrink-0 mt-0.5" />
          V1–V28 sont des composantes PCA anonymisées par l'établissement source pour préserver la
          confidentialité des transactions réelles — seuls <code>amount</code> et <code>time</code> sont
          des features originales non transformées.
        </p>
      </div>

      {/* ── Explorer une transaction ────────────────────── */}
      <div className="card">
        <h2 className="text-sm font-semibold text-fg mb-1">Explorer une transaction</h2>
        <p className="text-xs text-fg3 mb-4">
          Entre l'identifiant d'une transaction déjà analysée pour voir le détail de sa décision.
        </p>
        <form onSubmit={handleExplore} className="flex gap-2 mb-4">
          <input
            type="number" min="1" value={idInput} placeholder="ex. 1024"
            onChange={e => setIdInput(e.target.value)}
            className="input max-w-[160px]"
          />
          <button type="submit" disabled={isFetching || !idInput}
                  className="btn-primary flex items-center gap-2">
            {isFetching ? <Loader2 size={14} className="animate-spin" /> : <Search size={14} />}
            Expliquer
          </button>
        </form>

        {isFetching && (
          <div className="flex justify-center py-8"><Spinner size={7} /></div>
        )}
        {isError && (
          <p className="text-xs text-red-600 dark:text-red-400 bg-red-50 dark:bg-red-950/40
                        border border-red-200 dark:border-red-900 rounded-lg px-3 py-2">
            Transaction introuvable, ou pas encore analysée par le modèle.
          </p>
        )}
        {data && !isFetching && (
          <ShapWaterfall features={data.top_features} baseValue={data.base_value} />
        )}
        {!data && !isFetching && !isError && activeId === null && (
          <div className="flex flex-col items-center justify-center gap-2 text-fg3 py-8">
            <Search size={22} className="opacity-30" />
            <p className="text-xs">Aucune transaction sélectionnée</p>
          </div>
        )}
      </div>
    </div>
  )
}
