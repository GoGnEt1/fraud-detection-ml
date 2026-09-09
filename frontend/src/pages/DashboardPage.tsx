import { useQuery } from '@tanstack/react-query'
import { Link } from 'react-router-dom'
import {
  AreaChart, Area, BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip,
  PieChart, Pie, Cell, ResponsiveContainer, Legend, RadarChart,
  Radar, PolarGrid, PolarAngleAxis, ReferenceLine
} from 'recharts'
import {
  ShieldAlert, TrendingUp, Bell, AlertTriangle,
  Activity, Target, Zap, Info, ChevronRight
} from 'lucide-react'
import { dashboardApi, transactionsApi, alertsApi } from '../api'
import { StatCard, RiskBadge, ProbBar, Spinner } from '../components/ui'
import { useTheme } from '../hooks/useTheme'
import { RISK_COLORS, ML_METRICS, RADAR_DATA, SHAP_FEATURES } from '../constants/ml'
import type { DashboardStats, Page, Transaction, Alert, RiskLevel } from '../types'

// Tooltip personnalisé recharts
function CustomTooltip({ active, payload, label }: {
  active?: boolean; payload?: Array<{name: string; value: number; color: string}>; label?: string
}) {
  if (!active || !payload?.length) return null
  return (
    <div className="bg-surface border border-line2 rounded-lg px-3 py-2 text-xs">
      <p className="text-fg2 mb-1">{label}</p>
      {payload.map(p => (
        <p key={p.name} style={{ color: p.color }}>
          {p.name}: <span className="font-semibold">{
            typeof p.value === 'number' && p.value < 2 ? p.value.toFixed(3) : p.value
          }</span>
        </p>
      ))}
    </div>
  )
}

export default function DashboardPage() {
  const { theme } = useTheme()
  const isDark = theme === 'dark'
  // Recharts prend des couleurs hex brutes (SVG), pas de classes Tailwind :
  // on dérive donc les teintes de grille/axes depuis le thème courant.
  const gridColor   = isDark ? '#262d37' : '#e1e4e9'
  const tickColor   = isDark ? '#9ca3af' : '#57606a'
  const legendColor = isDark ? '#9ca3af' : '#47525f'

  const { data: stats, isLoading } = useQuery<DashboardStats>({
    queryKey: ['dashboard-stats'],
    queryFn:  () => dashboardApi.getStats().then(r => r.data),
    refetchInterval: 30_000,
  })

  const { data: recentPage } = useQuery<Page<Transaction>>({
    queryKey: ['recent-transactions'],
    queryFn:  () => transactionsApi.getAll({ page: 0, size: 10 }).then(r => r.data),
    refetchInterval: 30_000,
  })

  const { data: fraudPage } = useQuery<Page<Transaction>>({
    queryKey: ['fraud-transactions'],
    queryFn:  () => transactionsApi.getFraud({ page: 0, size: 6 }).then(r => r.data),
  })

  const { data: alertsPage } = useQuery<Page<Alert>>({
    queryKey: ['alerts-recent'],
    queryFn:  () => alertsApi.getAll({ unresolvedOnly: true, size: 5 }).then(r => r.data),
    refetchInterval: 15_000,
  })

  if (isLoading) return (
    <div className="flex items-center justify-center h-64"><Spinner size={8} /></div>
  )

  const riskDistrib = (['LOW','MEDIUM','HIGH','CRITICAL'] as RiskLevel[]).map(level => ({
    name:  level,
    value: recentPage?.content?.filter(t => t.riskLevel === level).length ?? 0,
  })).filter(d => d.value > 0)

  const scoreTimeline = recentPage?.content?.slice().reverse().map((t, i) => ({
    name:    `T${i + 1}`,
    prob:    Math.round((t.fraudProbability ?? 0) * 100),
    anomaly: Math.round((t.anomalyScore ?? 0) * 100),
  })) ?? []

  return (
    <div className="space-y-6 max-w-7xl mx-auto">

      {/* ── En-tête avec contexte métier ───────────────────── */}
      <div className="flex items-start justify-between flex-wrap gap-3">
        <div>
          <h1 className="text-xl font-bold text-fg">Tableau de bord</h1>
          <p className="text-sm text-fg3 mt-0.5">
            Détection de fraude bancaire · Dataset UCI Credit Card 2013
          </p>
        </div>
        <div className="flex items-center gap-2 bg-brand-50 dark:bg-blue-950/40 border border-brand-200 dark:border-blue-900/50
                        rounded-lg px-3 py-1.5">
          <div className="w-2 h-2 bg-emerald-500 rounded-full animate-pulse" />
          <span className="text-xs text-brand-600 dark:text-blue-300 font-medium">XGBoost Optuna actif</span>
          <span className="text-xs text-fg3">AUPRC 0.815 · AUC 0.981</span>
        </div>
      </div>

      {/* ── Contexte du problème ────────────────────────────── */}
      <div className="card border-l-4 border-l-brand-500 bg-brand-50/60 dark:bg-blue-950/20">
        <div className="flex items-start gap-3">
          <Info size={16} className="text-brand-500 dark:text-blue-400 mt-0.5 flex-shrink-0" />
          <div className="text-xs text-fg2 leading-relaxed">
            <span className="text-brand-600 dark:text-blue-300 font-medium">Contexte :</span>{' '}
            Ce système analyse des transactions bancaires pour détecter les fraudes.
            Le défi principal est le <span className="text-fg">déséquilibre extrême des classes</span> :
            seulement <span className="text-red-600 dark:text-red-400 font-semibold">0.173% de fraudes</span> sur 283 726 transactions.
            Le modèle XGBoost optimisé par Optuna atteint un AUPRC de{' '}
            <span className="text-green-600 dark:text-green-400 font-semibold">0.815</span> — contre 0.683 pour
            une régression logistique naïve.
          </div>
        </div>
      </div>

      {/* ── KPIs temps réel ────────────────────────────────── */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard
          label="Transactions analysées"
          value={stats?.totalTransactions?.toLocaleString() ?? '—'}
          sub="via le système"
          icon={TrendingUp} color="blue"
        />
        <StatCard
          label="Fraudes détectées"
          value={stats?.fraudulentTransactions ?? '—'}
          sub={`Taux : ${stats?.fraudRate?.toFixed(3) ?? 0}%`}
          icon={ShieldAlert} color="red"
        />
        <StatCard
          label="Alertes actives"
          value={stats?.unresolvedAlerts ?? '—'}
          sub={`${stats?.criticalAlerts ?? 0} critiques`}
          icon={Bell} color="yellow"
        />
        <StatCard
          label="Haut risque"
          value={stats?.highRiskTransactions ?? '—'}
          sub={`P(fraude) moy. ${((stats?.avgFraudProbability ?? 0) * 100).toFixed(1)}%`}
          icon={AlertTriangle} color="green"
        />
      </div>

      {/* ── Scores ML en temps réel + Distribution risques ── */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">

        {/* Area chart scores ML */}
        <div className="card lg:col-span-2">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="text-sm font-semibold text-fg">
                Scores ML — dernières transactions
              </h2>
              <p className="text-xs text-fg3 mt-0.5">
                XGBoost P(fraude) + Isolation Forest (anomalie)
              </p>
            </div>
            <Activity size={14} className="text-fg3" />
          </div>
          <ResponsiveContainer width="100%" height={200}>
            <AreaChart data={scoreTimeline} margin={{ top: 5, right: 10, left: -20, bottom: 0 }}>
              <defs>
                <linearGradient id="gradProb" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%"  stopColor="#ef4444" stopOpacity={0.3} />
                  <stop offset="95%" stopColor="#ef4444" stopOpacity={0} />
                </linearGradient>
                <linearGradient id="gradAnomaly" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%"  stopColor="#f97316" stopOpacity={0.3} />
                  <stop offset="95%" stopColor="#f97316" stopOpacity={0} />
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" stroke={gridColor} />
              <XAxis dataKey="name" tick={{ fill: tickColor, fontSize: 10 }} />
              <YAxis tick={{ fill: tickColor, fontSize: 10 }} domain={[0, 100]} unit="%" />
              <Tooltip content={<CustomTooltip />} />
              <ReferenceLine y={50} stroke={tickColor} strokeDasharray="3 3" strokeWidth={0.8} />
              <Area type="monotone" dataKey="prob"    name="P(Fraude) XGB"
                    stroke="#ef4444" fill="url(#gradProb)"    strokeWidth={2} dot={false} />
              <Area type="monotone" dataKey="anomaly" name="Anomalie IF"
                    stroke="#f97316" fill="url(#gradAnomaly)" strokeWidth={2} dot={false} />
              <Legend wrapperStyle={{ fontSize: 11, color: legendColor }} />
            </AreaChart>
          </ResponsiveContainer>
        </div>

        {/* Pie risques */}
        <div className="card">
          <h2 className="text-sm font-semibold text-fg mb-1">
            Distribution des niveaux de risque
          </h2>
          <p className="text-xs text-fg3 mb-3">Transactions récentes</p>
          {riskDistrib.length > 0 ? (
            <ResponsiveContainer width="100%" height={190}>
              <PieChart>
                <Pie data={riskDistrib} cx="50%" cy="50%"
                     innerRadius={50} outerRadius={75}
                     dataKey="value" nameKey="name">
                  {riskDistrib.map(entry => (
                    <Cell key={entry.name} fill={RISK_COLORS[entry.name as RiskLevel]} />
                  ))}
                </Pie>
                <Tooltip content={<CustomTooltip />} />
                <Legend wrapperStyle={{ fontSize: 10, color: legendColor }} />
              </PieChart>
            </ResponsiveContainer>
          ) : (
            <div className="flex items-center justify-center h-44 text-xs text-fg3">
              Pas encore de données
            </div>
          )}
        </div>
      </div>

      {/* ── Performance des modèles ML (section EDA) ─────── */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">

        {/* Comparaison modèles — Bar chart */}
        <div className="card">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="text-sm font-semibold text-fg">
                Comparaison des modèles ML
              </h2>
              <p className="text-xs text-fg3 mt-0.5">
                4 approches testées · Métrique principale : AUPRC
              </p>
            </div>
            <Target size={14} className="text-fg3" />
          </div>
          <ResponsiveContainer width="100%" height={200}>
            <BarChart data={ML_METRICS} margin={{ top: 5, right: 10, left: -25, bottom: 5 }}
                      layout="vertical">
              <CartesianGrid strokeDasharray="3 3" stroke={gridColor} horizontal={false} />
              <XAxis type="number" domain={[0, 1]} tick={{ fill: tickColor, fontSize: 10 }} />
              <YAxis type="category" dataKey="model" width={90}
                     tick={{ fill: legendColor, fontSize: 10 }} />
              <Tooltip content={<CustomTooltip />} />
              <Bar dataKey="auprc" name="AUPRC" radius={[0, 3, 3, 0]}
                   fill="#3b82f6">
                {ML_METRICS.map((entry, i) => (
                  <Cell key={i}
                        fill={entry.model === 'XGBoost Optuna' ? '#22c55e' : '#3b82f6'} />
                ))}
              </Bar>
              <Bar dataKey="auc" name="ROC-AUC" fill="#6366f1" radius={[0, 3, 3, 0]} />
            </BarChart>
          </ResponsiveContainer>
          <p className="text-xs text-fg3 mt-2">
            Vert = modèle actif (XGBoost Optuna) · AUPRC privilégié sur données déséquilibrées
          </p>
        </div>

        {/* Radar chart */}
        <div className="card">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="text-sm font-semibold text-fg">
                Profil de performance — Radar
              </h2>
              <p className="text-xs text-fg3 mt-0.5">
                Comparaison multi-métriques (valeurs en %)
              </p>
            </div>
            <Zap size={14} className="text-fg3" />
          </div>
          <ResponsiveContainer width="100%" height={200}>
            <RadarChart data={RADAR_DATA} margin={{ top: 5, right: 20, left: 20, bottom: 5 }}>
              <PolarGrid stroke={gridColor} />
              <PolarAngleAxis dataKey="metric" tick={{ fill: legendColor, fontSize: 10 }} />
              <Radar name="Random Forest" dataKey="RF" stroke="#6366f1"
                     fill="#6366f1" fillOpacity={0.15} strokeWidth={1.5} />
              <Radar name="XGBoost" dataKey="XGB" stroke="#f97316"
                     fill="#f97316" fillOpacity={0.15} strokeWidth={1.5} />
              <Radar name="Optuna ★" dataKey="Optuna" stroke="#22c55e"
                     fill="#22c55e" fillOpacity={0.2} strokeWidth={2} />
              <Legend wrapperStyle={{ fontSize: 10, color: legendColor }} />
              <Tooltip content={<CustomTooltip />} />
            </RadarChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* ── SHAP Feature Importance ─────────────────────── */}
      <div className="card">
        <div className="flex items-center justify-between mb-4">
          <div>
            <h2 className="text-sm font-semibold text-fg">
              Importance des features — Valeurs SHAP
            </h2>
            <p className="text-xs text-fg3 mt-0.5">
              XGBoost Optuna · TreeExplainer · 500 transactions test
            </p>
          </div>
          <div className="flex items-center gap-3 text-xs">
            <span className="flex items-center gap-1">
              <span className="w-2 h-2 rounded-full bg-red-500 inline-block" />
              <span className="text-fg3">↑ Fraude</span>
            </span>
            <span className="flex items-center gap-1">
              <span className="w-2 h-2 rounded-full bg-blue-500 inline-block" />
              <span className="text-fg3">↓ Légitimité</span>
            </span>
            <Link to="/explicabilite"
                  className="flex items-center gap-1 text-brand-500 dark:text-brand-400
                             hover:text-brand-400 dark:hover:text-brand-300 font-medium ml-1">
              Analyse complète <ChevronRight size={12} />
            </Link>
          </div>
        </div>
        <div className="space-y-2">
          {SHAP_FEATURES.map((f, i) => {
            const barW = Math.round(f.importance / 0.342 * 100)
            const color = f.direction === 'fraud' ? '#ef4444'
                        : f.direction === 'legit' ? '#3b82f6' : '#f97316'
            return (
              <div key={f.feature} className="flex items-center gap-3">
                <span className="text-xs text-fg3 w-4 flex-shrink-0 text-right">
                  {i + 1}
                </span>
                <span className="text-xs font-mono text-fg2 w-24 flex-shrink-0">
                  {f.feature}
                </span>
                <div className="flex-1 h-4 bg-surface2 rounded-sm overflow-hidden">
                  <div className="h-full rounded-sm transition-all"
                       style={{ width: `${barW}%`, backgroundColor: color, opacity: 0.8 }} />
                </div>
                <span className="text-xs text-fg3 w-12 text-right">
                  {f.importance.toFixed(3)}
                </span>
              </div>
            )
          })}
        </div>
        <p className="text-xs text-fg3 mt-3">
          V14, V17, V12 — composantes PCA anonymisées, les plus discriminantes.
          Valeurs SHAP issues du notebook (TreeExplainer sur 500 échantillons test).
        </p>
      </div>

      {/* ── Alertes actives + Transactions frauduleuses ─── */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">

        {/* Alertes non résolues */}
        <div className="card">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-sm font-semibold text-fg">Alertes actives</h2>
            <span className="text-xs text-red-600 dark:text-red-400 bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900/50
                             rounded px-2 py-0.5">
              {stats?.unresolvedAlerts ?? 0} non résolues
            </span>
          </div>
          {alertsPage?.content?.length ? (
            <div className="space-y-2">
              {alertsPage.content.slice(0, 5).map((alert: Alert) => (
                <div key={alert.id}
                     className="flex items-center gap-3 px-3 py-2 bg-surface2/40
                                rounded-lg border border-line">
                  <RiskBadge level={alert.severity} />
                  <div className="flex-1 min-w-0">
                    <p className="text-xs text-fg2 truncate">{alert.message}</p>
                    <p className="text-[10px] text-fg3 mt-0.5">
                      {new Date(alert.createdAt).toLocaleString('fr-FR')}
                    </p>
                  </div>
                  <ChevronRight size={12} className="text-fg3 flex-shrink-0" />
                </div>
              ))}
            </div>
          ) : (
            <div className="flex items-center justify-center h-28 text-xs text-fg3">
              Aucune alerte active — système sain ✓
            </div>
          )}
        </div>

        {/* Fraudes récentes */}
        <div className="card">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-sm font-semibold text-fg">
              Transactions frauduleuses
            </h2>
            <span className="text-xs text-fg3">
              {stats?.fraudulentTransactions ?? 0} total
            </span>
          </div>
          {fraudPage?.content?.length ? (
            <div className="space-y-2">
              {fraudPage.content.map((tx: Transaction) => (
                <div key={tx.id}
                     className="flex items-center gap-3 px-3 py-2 bg-surface2/40
                                rounded-lg border border-line hover:bg-surface2
                                transition-colors">
                  <span className="text-xs text-fg3 font-mono w-10">
                    #{tx.id}
                  </span>
                  <span className="text-xs text-fg font-medium w-20">
                    {tx.amount?.toFixed(2)} €
                  </span>
                  <div className="flex-1">
                    <ProbBar value={tx.fraudProbability} />
                  </div>
                  <RiskBadge level={tx.riskLevel} />
                </div>
              ))}
            </div>
          ) : (
            <div className="flex items-center justify-center h-28 text-xs text-fg3">
              Aucune fraude détectée pour le moment
            </div>
          )}
        </div>
      </div>

      {/* ── Métriques clés du modèle final ─────────────── */}
      <div className="card bg-gradient-to-r from-brand-50 to-purple-50 dark:from-blue-950/30 dark:to-purple-950/20
                      border border-brand-200 dark:border-blue-900/30">
        <h2 className="text-sm font-semibold text-fg mb-4">
          Modèle actif — XGBoost Optuna · Résultats sur le jeu de test
        </h2>
        <div className="grid grid-cols-2 md:grid-cols-5 gap-4">
          {[
            { label: 'ROC-AUC',   value: '0.981', desc: 'Capacité de classement',        color: 'text-green-600 dark:text-green-400' },
            { label: 'AUPRC',     value: '0.815', desc: 'Précision-Rappel globale',       color: 'text-brand-500 dark:text-blue-400' },
            { label: 'F1-Score',  value: '0.807', desc: 'Équilibre Precision/Recall',     color: 'text-purple-600 dark:text-purple-400' },
            { label: 'Precision', value: '82%',   desc: 'Fraudes vraiment frauduleuses',  color: 'text-yellow-600 dark:text-yellow-400' },
            { label: 'Recall',    value: '79%',   desc: 'Fraudes effectivement détectées', color: 'text-orange-600 dark:text-orange-400' },
          ].map(m => (
            <div key={m.label} className="text-center">
              <p className={`text-2xl font-bold ${m.color}`}>{m.value}</p>
              <p className="text-xs font-semibold text-fg2 mt-1">{m.label}</p>
              <p className="text-[10px] text-fg3 mt-0.5">{m.desc}</p>
            </div>
          ))}
        </div>
        <div className="mt-4 pt-4 border-t border-line grid grid-cols-1 md:grid-cols-3 gap-3">
          {[
            { title: 'Optuna TPE', desc: '60 trials × 3-fold CV · optimise AUPRC sans data leakage' },
            { title: 'SMOTE dans le pipeline', desc: 'Surééchantillonnage synthétique appliqué dans chaque fold uniquement' },
            { title: 'Threshold tuning', desc: 'Seuil optimal F1 calculé sur la courbe Precision-Recall' },
          ].map(item => (
            <div key={item.title} className="flex gap-2">
              <div className="w-1.5 h-1.5 bg-brand-500 rounded-full mt-1.5 flex-shrink-0" />
              <div>
                <p className="text-xs font-medium text-fg2">{item.title}</p>
                <p className="text-[10px] text-fg3 mt-0.5">{item.desc}</p>
              </div>
            </div>
          ))}
        </div>
      </div>

    </div>
  )
}
