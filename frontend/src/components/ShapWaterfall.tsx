import type { ShapFeature } from '../types'

interface ShapWaterfallProps {
  features:  ShapFeature[]
  baseValue?: number
}

// Visualisation en tornade des valeurs SHAP : barres rouges = poussent vers
// la fraude, barres bleues = poussent vers la légitimité. Utilisé à la fois
// dans le modal d'explication par transaction et dans la page Explicabilité.
export default function ShapWaterfall({ features, baseValue }: ShapWaterfallProps) {
  const maxAbs = Math.max(...features.map(f => Math.abs(f.shap_value)), 0.001)

  return (
    <div className="space-y-4">
      {baseValue !== undefined && (
        <p className="text-xs text-fg3">
          Valeur de base :{' '}
          <span className="text-fg2 font-mono">{baseValue.toFixed(4)}</span>
          {' '}— rouge = augmente P(fraude) · bleu = la diminue
        </p>
      )}
      <div className="space-y-2">
        {features.map((f) => {
          const pct = Math.abs(f.shap_value) / maxAbs * 100
          const pos = f.shap_value > 0
          return (
            <div key={f.feature} className="flex items-center gap-3">
              <span className="text-xs font-mono text-fg2 w-20 text-right flex-shrink-0">
                {f.feature}
              </span>
              <div className="flex-1 flex items-center gap-1">
                <div className="w-1/2 flex justify-end">
                  {!pos && <div className="h-4 rounded-l-sm bg-blue-600/70"
                                style={{ width: `${pct}%` }} />}
                </div>
                <div className="w-px h-4 bg-surface2 flex-shrink-0" />
                <div className="w-1/2">
                  {pos && <div className="h-4 rounded-r-sm bg-red-500/70"
                               style={{ width: `${pct}%` }} />}
                </div>
              </div>
              <span className={`text-xs font-mono w-16 flex-shrink-0 ${pos ? 'text-red-600 dark:text-red-400' : 'text-brand-500 dark:text-blue-400'}`}>
                {f.shap_value > 0 ? '+' : ''}{f.shap_value.toFixed(4)}
              </span>
            </div>
          )
        })}
      </div>
    </div>
  )
}
