import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { X, Loader2 } from 'lucide-react'
import { transactionsApi } from '../api'
import { Spinner } from './ui'
import ShapWaterfall from './ShapWaterfall'
import type { TransactionRequest, ShapExplanation } from '../types'

export const DEMO_FEATURES: Record<string, number> = {
  V1:-1.3598, V2:-0.0728, V3:2.5363,  V4:1.3782,  V5:-0.3383,
  V6:0.4624,  V7:0.2396,  V8:0.0987,  V9:0.3638,  V10:0.0908,
  V11:-0.5516,V12:-0.6178,V13:-0.9914,V14:-0.3112, V15:1.4682,
  V16:-0.4704,V17:0.2076, V18:0.0258, V19:0.4040,  V20:0.2514,
  V21:-0.0183,V22:0.2778, V23:-0.1105,V24:0.0669,  V25:0.1285,
  V26:-0.1892,V27:0.1336, V28:-0.0211,
}

// ── Modal générique ───────────────────────────────────────────
interface ModalProps {
  title:    string
  onClose:  () => void
  children: React.ReactNode
  wide?:    boolean
}

export function Modal({ title, onClose, children, wide = false }: ModalProps) {
  return (
    <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-50
                    flex items-center justify-center p-4">
      <div className={`bg-surface border border-line rounded-2xl w-full
                       ${wide ? 'max-w-2xl' : 'max-w-lg'} max-h-[90vh] overflow-y-auto`}>
        <div className="flex items-center justify-between px-5 py-4 border-b border-line">
          <h2 className="text-sm font-semibold text-fg">{title}</h2>
          <button onClick={onClose} className="text-fg3 hover:text-fg transition-colors">
            <X size={18} />
          </button>
        </div>
        <div className="p-5">{children}</div>
      </div>
    </div>
  )
}

interface FieldProps extends Omit<React.InputHTMLAttributes<HTMLInputElement>, 'onChange'> {
  label:    string
  value:    string
  onChange: (v: string) => void
}

export function Field({ label, value, onChange, ...rest }: FieldProps) {
  return (
    <div>
      <label className="block text-xs text-fg2 mb-1.5">{label}</label>
      <input value={value} onChange={e => onChange(e.target.value)}
        className="w-full bg-surface2 border border-line2 rounded-lg px-3 py-2
                   text-sm text-fg focus:outline-none focus:border-brand-500"
        {...rest} />
    </div>
  )
}

// ═══════════════════════════════════════════════════════════════
//  AnalyzeModal
// ═══════════════════════════════════════════════════════════════
interface AnalyzeModalProps {
  onClose:  () => void
  onSubmit: (data: TransactionRequest) => void
  loading:  boolean
  error?:   string
}

export default function AnalyzeModal({ onClose, onSubmit, loading, error }: AnalyzeModalProps) {
  const [amount, setAmount] = useState('149.62')
  const [time,   setTime]   = useState('406')

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    onSubmit({ amount: parseFloat(amount), time: parseFloat(time), features: DEMO_FEATURES })
  }

  return (
    <Modal title="Analyser une transaction" onClose={onClose}>
      <form onSubmit={handleSubmit} className="space-y-4">
        <p className="text-xs text-fg3 bg-surface2/60 rounded-lg px-3 py-2">
          Features V1–V28 pré-remplies avec un exemple du dataset UCI Credit Card Fraud.
        </p>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Montant (€)" value={amount} onChange={setAmount}
                 type="number" step="0.01" min="0" />
          <Field label="Temps (secondes)" value={time} onChange={setTime}
                 type="number" min="0" />
        </div>

        <div>
          <p className="text-xs text-fg3 mb-2">Features PCA (V1–V28) — lecture seule</p>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5 max-h-36 overflow-y-auto pr-1">
            {Object.entries(DEMO_FEATURES).map(([k, v]) => (
              <div key={k} className="bg-surface2 rounded px-2 py-1">
                <p className="text-[9px] text-fg3">{k}</p>
                <p className="text-xs text-fg2 font-mono">{v}</p>
              </div>
            ))}
          </div>
        </div>

        {error && (
          <p className="text-xs text-red-600 dark:text-red-400 bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900 rounded-lg px-3 py-2">
            {error}
          </p>
        )}
        <div className="flex gap-2 pt-1">
          <button type="button" className="btn-ghost flex-1" onClick={onClose}>Annuler</button>
          <button type="submit" disabled={loading}
                  className="btn-primary flex-1 flex items-center justify-center gap-2">
            {loading && <Loader2 size={14} className="animate-spin" />}
            {loading ? 'Analyse...' : 'Analyser'}
          </button>
        </div>
      </form>
    </Modal>
  )
}

// ═══════════════════════════════════════════════════════════════
//  ExplainModal — visualisation SHAP
// ═══════════════════════════════════════════════════════════════
export function ExplainModal({ id, onClose }: { id: number; onClose: () => void }) {
  const { data, isLoading } = useQuery<ShapExplanation>({
    queryKey: ['explain', id],
    queryFn:  () => transactionsApi.explain(id).then(r => r.data),
  })

  return (
    <Modal title={`Explication SHAP — Transaction #${id}`} onClose={onClose} wide>
      {isLoading ? (
        <div className="flex justify-center py-10"><Spinner size={7} /></div>
      ) : (
        <ShapWaterfall features={data?.top_features ?? []} baseValue={data?.base_value} />
      )}
    </Modal>
  )
}
