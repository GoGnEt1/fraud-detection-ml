import { LucideIcon, ChevronLeft, ChevronRight } from 'lucide-react'
import type { RiskLevel } from '../../types'

const RISK_STYLES: Record<RiskLevel, string> = {
  LOW:      'bg-green-50  dark:bg-green-900/40  text-green-600  dark:text-green-400  border border-green-200 dark:border-green-800/60',
  MEDIUM:   'bg-yellow-50 dark:bg-yellow-900/40 text-yellow-700 dark:text-yellow-400 border border-yellow-200 dark:border-yellow-800/60',
  HIGH:     'bg-orange-50 dark:bg-orange-900/40 text-orange-600 dark:text-orange-400 border border-orange-200 dark:border-orange-800/60',
  CRITICAL: 'bg-red-50    dark:bg-red-900/40    text-red-600    dark:text-red-400    border border-red-200 dark:border-red-800/60',
}

export function RiskBadge({ level }: { level?: RiskLevel | null }) {
  if (!level) return (
    <span className="badge bg-surface2 text-fg3 border border-line">N/A</span>
  )
  return <span className={`badge ${RISK_STYLES[level]}`}>{level}</span>
}

type Color = 'blue' | 'red' | 'yellow' | 'green'
const COLOR_STYLES: Record<Color, string> = {
  blue:   'text-brand-500 dark:text-brand-400 bg-brand-50 dark:bg-brand-900/30   border-brand-100 dark:border-brand-700/30',
  red:    'text-red-600   dark:text-red-400   bg-red-50   dark:bg-red-950/40    border-red-200   dark:border-red-900/30',
  yellow: 'text-yellow-700 dark:text-yellow-400 bg-yellow-50 dark:bg-yellow-950/40 border-yellow-200 dark:border-yellow-900/30',
  green:  'text-green-600 dark:text-green-400 bg-green-50 dark:bg-green-950/40  border-green-200 dark:border-green-900/30',
}

interface StatCardProps {
  label: string
  value: string | number
  sub?:  string
  icon?: LucideIcon
  color?: Color
}

export function StatCard({ label, value, sub, icon: Icon, color = 'blue' }: StatCardProps) {
  // Découpage robuste : chaque groupe (text-*, bg-*, border-*) peut contenir plusieurs classes (light + dark:)
  const groups = COLOR_STYLES[color].split(/\s+/).reduce<{ text: string[]; bg: string[]; border: string[] }>(
    (acc, cls) => {
      if (cls.includes('text-')) acc.text.push(cls)
      else if (cls.includes('border-')) acc.border.push(cls)
      else if (cls.includes('bg-')) acc.bg.push(cls)
      return acc
    },
    { text: [], bg: [], border: [] }
  )

  return (
    <div className="card flex items-start gap-4">
      {Icon && (
        <div className={`p-2.5 rounded-xl ${groups.bg.join(' ')} border ${groups.border.join(' ')}`}>
          <Icon size={18} className={groups.text.join(' ')} />
        </div>
      )}
      <div className="min-w-0 flex-1">
        <p className="text-[10px] text-fg3 uppercase tracking-wider truncate font-medium">
          {label}
        </p>
        <p className="text-2xl font-bold text-fg mt-0.5 leading-none">{value}</p>
        {sub && <p className="text-[10px] text-fg3 mt-1">{sub}</p>}
      </div>
    </div>
  )
}

export function Spinner({ size = 5 }: { size?: number }) {
  return (
    <div className={`w-${size} h-${size} border-2 border-line2 border-t-brand-500
                     rounded-full animate-spin`} />
  )
}

export function EmptyState({ message = 'Aucune donnée' }: { message?: string }) {
  return (
    <div className="flex flex-col items-center justify-center py-16 gap-2 text-fg3">
      <div className="text-3xl opacity-30">📭</div>
      <p className="text-sm">{message}</p>
    </div>
  )
}

export function ProbBar({ value }: { value?: number | null }) {
  const pct   = Math.round((value ?? 0) * 100)
  const color = pct >= 80 ? 'bg-red-500' : pct >= 50 ? 'bg-orange-500'
              : pct >= 30 ? 'bg-yellow-500' : 'bg-green-500'
  return (
    <div className="flex items-center gap-2">
      <div className="flex-1 h-1.5 bg-surface2 rounded-full overflow-hidden">
        <div className={`h-full rounded-full transition-all ${color}`}
             style={{ width: `${pct}%` }} />
      </div>
      <span className="text-[10px] text-fg2 w-7 text-right tabular-nums">{pct}%</span>
    </div>
  )
}

// ── Pagination avec ellipsis ─────────────────────────────────────
// < 8 pages : tous les numéros affichés.
// >= 8 pages : 1 2 3 ... [voisins de la page courante] ... n-2 n-1 n
function buildPageList(current: number, total: number): (number | '…')[] {
  if (total < 8) return Array.from({ length: total }, (_, i) => i)

  const boundary = new Set<number>([0, 1, 2, total - 3, total - 2, total - 1])
  const siblings = new Set<number>([current - 1, current, current + 1])
  const shown = [...new Set([...boundary, ...siblings])]
    .filter(p => p >= 0 && p < total)
    .sort((a, b) => a - b)

  const withEllipsis: (number | '…')[] = []
  shown.forEach((p, i) => {
    if (i > 0 && p - shown[i - 1] > 1) withEllipsis.push('…')
    withEllipsis.push(p)
  })
  return withEllipsis
}

interface PaginationProps {
  page:      number   // 0-indexed
  totalPages: number
  onChange:  (page: number) => void
}

export function Pagination({ page, totalPages, onChange }: PaginationProps) {
  if (totalPages <= 1) return null
  const pages = buildPageList(page, totalPages)

  return (
    <div className="flex items-center gap-1 flex-wrap">
      <button className="btn-ghost p-1.5 disabled:opacity-40 disabled:cursor-not-allowed"
              onClick={() => onChange(page - 1)} disabled={page === 0}
              aria-label="Page précédente">
        <ChevronLeft size={14} />
      </button>

      {pages.map((p, i) =>
        p === '…' ? (
          <span key={`ellipsis-${i}`} className="text-xs text-fg3 w-7 text-center select-none">…</span>
        ) : (
          <button key={p}
                  onClick={() => onChange(p)}
                  aria-current={p === page ? 'page' : undefined}
                  className={`text-xs w-7 h-7 rounded-lg transition-colors ${
                    p === page ? 'bg-brand-500 text-white' : 'btn-ghost'
                  }`}>
            {p + 1}
          </button>
        )
      )}

      <button className="btn-ghost p-1.5 disabled:opacity-40 disabled:cursor-not-allowed"
              onClick={() => onChange(page + 1)} disabled={page === totalPages - 1}
              aria-label="Page suivante">
        <ChevronRight size={14} />
      </button>
    </div>
  )
}
