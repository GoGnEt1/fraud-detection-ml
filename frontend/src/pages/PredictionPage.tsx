import { useState, useRef } from 'react'
import { useMutation } from '@tanstack/react-query'
import {
  UploadCloud, FileText, Shuffle, Loader2, ScanSearch,
  AlertTriangle, ShieldCheck, X, CheckCircle2, XCircle, Info, Download
} from 'lucide-react'
import { transactionsApi } from '../api'
import { Field, ExplainModal } from '../components/AnalyzeModal'
import { RiskBadge, ProbBar } from '../components/ui'
import { randomDemoTransaction } from '../constants/ml'
import { parseTransactionsCsv, runWithConcurrency, type ParsedCsvResult } from '../utils/csv'
import type { Transaction, TransactionRequest } from '../types'

// Trois VRAIES transactions de chaque catégorie (pas des valeurs aléatoires) —
// vérifiées avec les modèles entraînés. Utile pour une démo crédible :
// "Aléatoire" génère des V1-V28 sans aucun sens, un recruteur qui l'utilise
// verra presque toujours "légitime" et pensera que le modèle est cassé —
// alors qu'il se comporte juste normalement face à du bruit qui ne
// ressemble à rien.
type ExampleTx = { amount: number; time: number; features: Record<string, number> }

const EXAMPLE_FRAUDS: ExampleTx[] = [
  { amount: 118.3, time: 41237, features: { V1: -10.2817840384715, V2: 6.30238478416897, V3: -13.271718028752, V4: 8.92511547634157, V5: -9.97557831146449, V6: -2.83251346361162, V7: -12.7032526593299, V8: 6.70684583868978, V9: -7.07842395823848, V10: -12.8056831898117, V11: 6.78605830197451, V12: -13.0642398936784, V13: 1.1795245105938, V14: -13.694873039573, V15: 0.951479176238826, V16: -10.9542857275047, V17: -20.5835927904158, V18: -7.51726213169106, V19: 2.87235363605874, V20: -0.247647527731929, V21: 2.47941350799644, V22: 0.366932842343897, V23: 0.0428046480276363, V24: 0.478278891799746, V25: 0.157770817898023, V26: 0.329900959238367, V27: 0.163504340964582, V28: -0.485552212695879 } },
  { amount: 1354.25, time: 65385, features: { V1: -2.92382666427262, V2: 1.52483716405302, V3: -3.01875803326242, V4: 3.28929147538496, V5: -5.75554237361289, V6: 2.21827630310359, V7: -0.509995431790455, V8: -3.56944356866613, V9: -1.01659168855188, V10: -4.32053577559936, V11: 1.27720226474415, V12: -3.70174966668488, V13: -0.97186959353265, V14: -4.85777667212588, V15: 0.0906055221312176, V16: -2.80150199048762, V17: -4.18680753704806, V18: -1.64840609367465, V19: 1.1764455977519, V20: -0.447039406719925, V21: -0.511656805196235, V22: -0.12272408639124, V23: -4.28863899895194, V24: 0.563796657800838, V25: -0.949451350280346, V26: -0.204532177495445, V27: 1.51020648735902, V28: -0.324706012560446 } },
  { amount: 0.77, time: 146179, features: { V1: -0.0676716213886392, V2: 4.25118050159519, V3: -6.54038835224963, V4: 7.28365703710757, V5: 0.513540870943284, V6: -2.63506638788364, V7: -1.86591081008961, V8: 0.780271626602801, V9: -3.86824834701295, V10: -4.85148719411703, V11: 3.87116530391397, V12: -6.88763735718558, V13: -1.7905001483675, V14: -11.2723158701978, V15: 1.30136314876439, V16: -1.68983647758912, V17: -0.0529325394075147, V18: 0.778734824784494, V19: 0.242162496030838, V20: 0.519403972453402, V21: 0.415436545379518, V22: -0.469937601482284, V23: 0.0071280404084919, V24: -0.388147290740708, V25: -0.493397940502339, V26: 0.466467724945289, V27: 0.566369687106408, V28: 0.262990466192685 } },
]

const EXAMPLE_LEGITS: ExampleTx[] = [
  { amount: 2.28, time: 152873, features: { V1: -0.750676440774801, V2: 1.40625031403007, V3: -0.116570712237929, V4: -0.970257759091018, V5: 0.963459130170401, V6: -0.849464629948644, V7: 0.935088848136105, V8: 0.227217524408006, V9: -0.707641998349362, V10: -1.63981879853495, V11: -0.795098437756903, V12: 0.448834731661797, V13: 0.932494726127192, V14: -0.843347536196378, V15: -0.674531757290278, V16: 0.558244173837126, V17: 0.320248258652499, V18: -0.302122416589491, V19: -0.607788197522915, V20: -0.168436453456208, V21: -0.233586672394642, V22: -0.791239593012821, V23: -0.0684209182442214, V24: 0.590649531817034, V25: -0.140533572994497, V26: 0.0616942597125352, V27: -0.064467916075385, V28: 0.0896041306871896 } },
  { amount: 11.85, time: 19189, features: { V1: 1.22278303163309, V2: -0.418278754914883, V3: 0.763006653453308, V4: -0.677434151837037, V5: -0.802093581661352, V6: -0.0242114124010758, V7: -0.819716545736941, V8: 0.123005754432521, V9: 3.31562321357087, V10: -1.46438085546878, V11: 0.0499978080979145, V12: -2.48072924850225, V13: 0.503198264921936, V14: 1.51764390404172, V15: 0.955860205392946, V16: -0.551065719980895, V17: 0.737718652225433, V18: 0.333513965095994, V19: 0.201419492872658, V20: -0.236340229763978, V21: -0.177457536567393, V22: -0.058223969399695, V23: -0.0563217293775268, V24: -0.532936777150772, V25: 0.432344539172206, V26: -0.659375659871198, V27: 0.0729837404027757, V28: 0.0193921690927553 } },
  { amount: 210.0, time: 39337, features: { V1: 1.09892811390377, V2: -1.80565862886404, V3: 0.43660845649429, V4: -1.33924053140522, V5: -1.85645202631365, V6: -0.249460834484785, V7: -1.1253546903602, V8: -0.0017022406809495, V9: -1.77763641992586, V10: 1.52676564620499, V11: 0.781347216542174, V12: -0.633225921776318, V13: 0.0256444056890923, V14: -0.158047801642109, V15: 0.236435224584416, V16: 0.171052403638317, V17: 0.0469154223646388, V18: 1.05395851174099, V19: -0.102416111132357, V20: 0.0679075342279922, V21: 0.12542221296986, V22: 0.274242939324566, V23: -0.254074889822943, V24: -0.0075952076330158, V25: 0.312426889848365, V26: -0.0701187133634691, V27: 0.0052398748969725, V28: 0.0454774748534099 } },
]

type Tab = 'manual' | 'csv'

export default function PredictionPage() {
  const [tab, setTab] = useState<Tab>('manual')

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-lg font-bold text-fg">Prédiction en temps réel</h1>
        <p className="text-xs text-fg3 mt-0.5">
          Score une transaction via le modèle XGBoost Optuna — saisie manuelle ou import CSV en masse.
        </p>
      </div>

      <div className="inline-flex items-center gap-1 bg-surface2 rounded-lg p-1">
        {([
          { id: 'manual', label: 'Saisie manuelle', icon: ScanSearch },
          { id: 'csv',    label: 'Import CSV',       icon: UploadCloud },
        ] as const).map(({ id, label, icon: Icon }) => (
          <button key={id} onClick={() => setTab(id)}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium transition-colors
                       ${tab === id ? 'bg-surface text-fg shadow-sm' : 'text-fg2 hover:text-fg'}`}>
            <Icon size={13} />{label}
          </button>
        ))}
      </div>

      {tab === 'manual' ? <ManualTab /> : <CsvTab />}
    </div>
  )
}

// ═══════════════════════════════════════════════════════════════
//  Onglet Saisie manuelle
// ═══════════════════════════════════════════════════════════════
function ManualTab() {
  const [amount, setAmount]     = useState('149.62')
  const [time, setTime]         = useState('406')
  const [features, setFeatures] = useState<Record<string, number>>(() => randomDemoTransaction().features)
  const [result, setResult]     = useState<Transaction | null>(null)
  const [showShap, setShowShap] = useState(false)
  const [fraudIdx, setFraudIdx] = useState(0)
  const [legitIdx, setLegitIdx] = useState(0)

  const mutation = useMutation({
    mutationFn: (data: TransactionRequest) => transactionsApi.analyze(data).then(r => r.data),
    onSuccess:  (data) => setResult(data),
  })

  const randomize = () => {
    const demo = randomDemoTransaction()
    setAmount(String(demo.amount))
    setTime(String(demo.time))
    setFeatures(demo.features)
    setResult(null)
  }

  const loadExample = (example: ExampleTx) => {
    setAmount(String(example.amount))
    setTime(String(example.time))
    setFeatures(example.features)
    setResult(null)
  }

  const loadNextFraud = () => {
    const next = (fraudIdx + 1) % EXAMPLE_FRAUDS.length
    setFraudIdx(next)
    loadExample(EXAMPLE_FRAUDS[next])
  }
  const loadNextLegit = () => {
    const next = (legitIdx + 1) % EXAMPLE_LEGITS.length
    setLegitIdx(next)
    loadExample(EXAMPLE_LEGITS[next])
  }

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    mutation.mutate({ amount: parseFloat(amount), time: parseFloat(time), features })
  }

  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
      {/* ── Formulaire ─────────────────────────────────── */}
      <form onSubmit={handleSubmit} className="card space-y-4">
        <div className="flex items-center justify-between flex-wrap gap-2">
          <h2 className="text-sm font-semibold text-fg">Détails de la transaction</h2>
          <div className="flex items-center gap-1.5">
            <button type="button" onClick={loadNextFraud}
                    className="btn-ghost !text-red-600 dark:!text-red-400 flex items-center gap-1.5 !px-2.5 !py-1
                               border border-red-200 dark:border-red-900/50">
              <AlertTriangle size={12} />Exemple fraude ({fraudIdx + 1}/{EXAMPLE_FRAUDS.length})
            </button>
            <button type="button" onClick={loadNextLegit}
                    className="btn-ghost !text-green-600 dark:!text-green-400 flex items-center gap-1.5 !px-2.5 !py-1
                               border border-green-200 dark:border-green-900/50">
              <ShieldCheck size={12} />Exemple légitime ({legitIdx + 1}/{EXAMPLE_LEGITS.length})
            </button>
            <button type="button" onClick={randomize}
                    title="Génère des V1-V28 aléatoires — utile pour tester l'UI, pas pour juger le modèle"
                    className="btn-ghost flex items-center gap-1.5 !px-2.5 !py-1">
              <Shuffle size={12} />Aléatoire
            </button>
          </div>
        </div>
        <p className="text-[10px] text-fg3 -mt-2">
          "Exemple fraude/légitime" charge de <span className="font-medium">vraies</span> transactions
          du dataset (vérifiées) — reclique pour voir les 3 exemples de chaque catégorie —
          "Aléatoire" génère du bruit sans signal, utile seulement pour tester
          l'interface, pas pour juger la qualité du modèle.
        </p>

        <div className="grid grid-cols-2 gap-3">
          <Field label="Montant (€)" value={amount} onChange={setAmount}
                 type="number" step="0.01" min="0" required />
          <Field label="Temps (secondes)" value={time} onChange={setTime}
                 type="number" min="0" required />
        </div>

        <div>
          <p className="text-xs text-fg3 mb-2">Features PCA (V1–V28)</p>
          <div className="grid grid-cols-4 gap-1.5 max-h-52 overflow-y-auto pr-1">
            {Object.entries(features).map(([k, v]) => (
              <div key={k} className="bg-surface2 rounded px-2 py-1">
                <p className="text-[9px] text-fg3">{k}</p>
                <input
                  type="number" step="0.0001" value={v}
                  onChange={e => setFeatures(f => ({ ...f, [k]: parseFloat(e.target.value) || 0 }))}
                  className="w-full bg-transparent text-xs text-fg2 font-mono focus:outline-none"
                />
              </div>
            ))}
          </div>
        </div>

        {mutation.isError && (
          <p className="text-xs text-red-600 dark:text-red-400 bg-red-50 dark:bg-red-950/40
                        border border-red-200 dark:border-red-900 rounded-lg px-3 py-2">
            Échec de l'analyse — vérifie que le backend et le service ML sont bien démarrés.
          </p>
        )}

        <button type="submit" disabled={mutation.isPending}
                className="btn-primary w-full flex items-center justify-center gap-2">
          {mutation.isPending && <Loader2 size={14} className="animate-spin" />}
          {mutation.isPending ? 'Analyse en cours...' : 'Analyser la transaction'}
        </button>
      </form>

      {/* ── Résultat ───────────────────────────────────── */}
      <div className="card flex flex-col">
        <h2 className="text-sm font-semibold text-fg mb-4">Résultat</h2>

        {!result ? (
          <div className="flex-1 flex flex-col items-center justify-center gap-2 text-fg3 py-10">
            <ScanSearch size={28} className="opacity-30" />
            <p className="text-sm">En attente d'une analyse</p>
            <p className="text-xs opacity-70">Le verdict du modèle s'affichera ici</p>
          </div>
        ) : (
          <div className="flex-1 flex flex-col gap-4">
            <div className={`flex items-center gap-3 rounded-xl px-4 py-3.5 border
                            ${result.isFraud
                              ? 'bg-red-50 dark:bg-red-950/30 border-red-200 dark:border-red-900'
                              : 'bg-green-50 dark:bg-green-950/30 border-green-200 dark:border-green-900'}`}>
              {result.isFraud
                ? <AlertTriangle size={22} className="text-red-600 dark:text-red-400 flex-shrink-0" />
                : <ShieldCheck   size={22} className="text-green-600 dark:text-green-400 flex-shrink-0" />}
              <div>
                <p className={`text-sm font-bold ${result.isFraud
                                  ? 'text-red-700 dark:text-red-400' : 'text-green-700 dark:text-green-400'}`}>
                  {result.isFraud ? 'Fraude probable' : 'Transaction légitime'}
                </p>
                <p className="text-xs text-fg3">Transaction #{result.id} · {result.status}</p>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="bg-surface2 rounded-lg p-3">
                <p className="text-[10px] text-fg3 uppercase tracking-wider mb-1">Probabilité de fraude</p>
                <ProbBar value={result.fraudProbability} />
              </div>
              <div className="bg-surface2 rounded-lg p-3">
                <p className="text-[10px] text-fg3 uppercase tracking-wider mb-1">Niveau de risque</p>
                <RiskBadge level={result.riskLevel} />
              </div>
            </div>

            {result.anomalyScore !== null && (
              <div className="bg-surface2 rounded-lg p-3">
                <p className="text-[10px] text-fg3 uppercase tracking-wider mb-1">Score d'anomalie</p>
                <p className="text-sm font-mono text-fg2">{result.anomalyScore.toFixed(4)}</p>
              </div>
            )}

            {result.fraudProbability !== null && result.fraudProbability < 0.1
              && result.anomalyScore !== null && result.anomalyScore >= 0.6
              && (result.riskLevel === 'HIGH' || result.riskLevel === 'MEDIUM' || result.riskLevel === 'CRITICAL') && (
              <p className="flex items-start gap-2 text-[11px] text-fg2 bg-brand-50 dark:bg-blue-950/30
                            border border-brand-200 dark:border-blue-900/40 rounded-lg px-3 py-2.5">
                <Info size={13} className="text-brand-500 dark:text-blue-400 flex-shrink-0 mt-0.5" />
                XGBoost ne reconnaît aucun pattern de fraude appris (P≈0%) — le niveau de risque vient
                ici uniquement d'Isolation Forest, qui détecte cette transaction comme statistiquement
                atypique. Les deux modèles sont indépendants : regarde l'explication SHAP pour voir
                lequel des deux a parlé.
              </p>
            )}

            <button onClick={() => setShowShap(true)}
                    className="btn-ghost w-full justify-center border border-line">
              Voir l'explication SHAP →
            </button>
          </div>
        )}
      </div>

      {showShap && result && (
        <ExplainModal id={result.id} onClose={() => setShowShap(false)} />
      )}
    </div>
  )
}

// ═══════════════════════════════════════════════════════════════
//  Onglet Import CSV
// ═══════════════════════════════════════════════════════════════
type BatchRow = { input: TransactionRequest; transaction?: Transaction; error?: string }

function CsvTab() {
  const fileRef = useRef<HTMLInputElement>(null)
  const [fileName, setFileName]   = useState<string | null>(null)
  const [parsed, setParsed]       = useState<ParsedCsvResult | null>(null)
  const [running, setRunning]     = useState(false)
  const [progress, setProgress]   = useState({ done: 0, total: 0 })
  const [results, setResults]     = useState<BatchRow[] | null>(null)
  const [shapId, setShapId]       = useState<number | null>(null)
  const [isDragging, setIsDragging] = useState(false)

  const handleFile = async (file: File) => {
    setFileName(file.name)
    setResults(null)
    const text = await file.text()
    setParsed(parseTransactionsCsv(text))
  }

  const handleDrop = (e: React.DragEvent<HTMLLabelElement>) => {
    e.preventDefault()
    setIsDragging(false)
    const file = e.dataTransfer.files?.[0]
    if (file) handleFile(file)
  }

  const runBatch = async () => {
    if (!parsed || parsed.rows.length === 0) return
    setRunning(true)
    setProgress({ done: 0, total: parsed.rows.length })
    setResults(null)

    const rows = await runWithConcurrency<TransactionRequest, BatchRow>(
      parsed.rows, 3,
      async (input) => {
        try {
          const { data } = await transactionsApi.analyze(input)
          return { input, transaction: data }
        } catch {
          return { input, error: 'Échec de l\'analyse' }
        }
      },
      (done, total) => setProgress({ done, total })
    )

    setResults(rows)
    setRunning(false)
  }

  const reset = () => {
    setFileName(null); setParsed(null); setResults(null)
    if (fileRef.current) fileRef.current.value = ''
  }

  const fraudCount = results?.filter(r => r.transaction?.isFraud).length ?? 0
  const errorCount = results?.filter(r => r.error).length ?? 0

  return (
    <div className="space-y-5">
      {/* ── Zone d'import ──────────────────────────────── */}
      <div className="card">
        <div className="flex items-center justify-between mb-3 flex-wrap gap-2">
          <div>
            <h2 className="text-sm font-semibold text-fg">Import CSV en masse</h2>
            <p className="text-xs text-fg3 mt-0.5">
              Colonnes attendues : <code className="text-fg2">amount, time, V1…V28</code>
              {' '}(en-têtes insensibles à la casse)
            </p>
          </div>
          <div className="flex items-center gap-1.5">
            <a href="/sample-transactions.csv" download
               className="btn-ghost flex items-center gap-1.5 !px-2.5 !py-1 border border-line">
              <Download size={12} />Exemple CSV
            </a>
            {fileName && (
              <button onClick={reset} className="btn-ghost flex items-center gap-1.5 !px-2.5 !py-1">
                <X size={12} />Réinitialiser
              </button>
            )}
          </div>
        </div>

        {!fileName ? (
          <label
            onDragOver={e => { e.preventDefault(); setIsDragging(true) }}
            onDragLeave={() => setIsDragging(false)}
            onDrop={handleDrop}
            className={`flex flex-col items-center justify-center gap-2 border-2 border-dashed
                       rounded-xl py-10 cursor-pointer transition-colors
                       ${isDragging
                         ? 'border-brand-500 bg-brand-50 dark:bg-blue-950/20'
                         : 'border-line2 hover:border-brand-500 hover:bg-surface2/50'}`}>
            <UploadCloud size={26} className="text-fg3" />
            <p className="text-sm text-fg2">Clique pour choisir un fichier .csv</p>
            <p className="text-xs text-fg3">ou glisse-dépose le ici</p>
            <input ref={fileRef} type="file" accept=".csv" className="hidden"
                   onChange={e => e.target.files?.[0] && handleFile(e.target.files[0])} />
          </label>
        ) : (
          <div className="flex items-center gap-3 bg-surface2 rounded-lg px-4 py-3">
            <FileText size={18} className="text-brand-500 dark:text-brand-400 flex-shrink-0" />
            <div className="min-w-0 flex-1">
              <p className="text-sm text-fg truncate">{fileName}</p>
              <p className="text-xs text-fg3">
                {parsed?.rows.length ?? 0} transaction(s) détectée(s)
                {parsed && parsed.skippedLines > 0 && ` · ${parsed.skippedLines} ligne(s) ignorée(s)`}
              </p>
            </div>
          </div>
        )}

        {parsed && parsed.missingColumns.length > 0 && (
          <p className="mt-3 flex items-start gap-2 text-xs text-orange-700 dark:text-orange-400
                        bg-orange-50 dark:bg-orange-950/30 border border-orange-200 dark:border-orange-900/50
                        rounded-lg px-3 py-2">
            <Info size={13} className="flex-shrink-0 mt-0.5" />
            Colonnes absentes (remplacées par 0) : {parsed.missingColumns.join(', ')}
          </p>
        )}

        {parsed && parsed.rows.length > 0 && !results && (
          <>
            <div className="overflow-x-auto mt-4 rounded-lg border border-line">
              <table className="w-full text-xs">
                <thead className="bg-surface2 text-fg3">
                  <tr>
                    <th className="text-left px-3 py-2 font-medium">#</th>
                    <th className="text-left px-3 py-2 font-medium">Montant</th>
                    <th className="text-left px-3 py-2 font-medium">Temps</th>
                    <th className="text-left px-3 py-2 font-medium">V1</th>
                    <th className="text-left px-3 py-2 font-medium">V2</th>
                    <th className="text-left px-3 py-2 font-medium">V3</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line/50">
                  {parsed.rows.slice(0, 6).map((r, i) => (
                    <tr key={i}>
                      <td className="px-3 py-1.5 text-fg3">{i + 1}</td>
                      <td className="px-3 py-1.5 text-fg2">{r.amount.toFixed(2)} €</td>
                      <td className="px-3 py-1.5 text-fg2">{r.time}</td>
                      <td className="px-3 py-1.5 text-fg2 font-mono">{r.features.V1?.toFixed(3)}</td>
                      <td className="px-3 py-1.5 text-fg2 font-mono">{r.features.V2?.toFixed(3)}</td>
                      <td className="px-3 py-1.5 text-fg2 font-mono">{r.features.V3?.toFixed(3)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
              {parsed.rows.length > 6 && (
                <p className="text-[10px] text-fg3 text-center py-1.5 bg-surface2">
                  + {parsed.rows.length - 6} autre(s) ligne(s)
                </p>
              )}
            </div>

            <button onClick={runBatch} disabled={running}
                    className="btn-primary w-full mt-4 flex items-center justify-center gap-2">
              {running
                ? <><Loader2 size={14} className="animate-spin" />Analyse {progress.done}/{progress.total}…</>
                : `Lancer l'analyse du lot (${parsed.rows.length})`}
            </button>
            {running && (
              <div className="h-1 bg-surface2 rounded-full overflow-hidden mt-2">
                <div className="h-full bg-brand-500 transition-all"
                     style={{ width: `${(progress.done / Math.max(progress.total, 1)) * 100}%` }} />
              </div>
            )}
          </>
        )}
      </div>

      {/* ── Résultats du lot ───────────────────────────── */}
      {results && (
        <div className="card">
          <h2 className="text-sm font-semibold text-fg mb-4">Résultats</h2>
          <div className="grid grid-cols-4 gap-3 mb-4">
            <ResultStat label="Analysées" value={results.length} />
            <ResultStat label="Fraudes détectées" value={fraudCount} tone="danger" />
            <ResultStat label="Taux" value={`${((fraudCount / Math.max(results.length, 1)) * 100).toFixed(1)}%`} />
            <ResultStat label="Erreurs" value={errorCount} tone={errorCount ? 'warning' : undefined} />
          </div>

          <div className="overflow-x-auto rounded-lg border border-line max-h-96 overflow-y-auto">
            <table className="w-full text-xs">
              <thead className="bg-surface2 text-fg3 sticky top-0">
                <tr>
                  <th className="text-left px-3 py-2 font-medium">#</th>
                  <th className="text-left px-3 py-2 font-medium">Montant</th>
                  <th className="text-left px-3 py-2 font-medium">Probabilité</th>
                  <th className="text-left px-3 py-2 font-medium">Risque</th>
                  <th className="text-left px-3 py-2 font-medium">Verdict</th>
                  <th className="px-3 py-2" />
                </tr>
              </thead>
              <tbody className="divide-y divide-line/50">
                {results.map((r, i) => (
                  <tr key={i} className={r.transaction?.isFraud ? 'bg-red-50/70 dark:bg-red-950/10' : ''}>
                    <td className="px-3 py-2 text-fg3">{i + 1}</td>
                    <td className="px-3 py-2 text-fg2">{r.input.amount.toFixed(2)} €</td>
                    <td className="px-3 py-2 w-32">
                      {r.transaction ? <ProbBar value={r.transaction.fraudProbability} /> : '—'}
                    </td>
                    <td className="px-3 py-2">
                      {r.transaction ? <RiskBadge level={r.transaction.riskLevel} /> : '—'}
                    </td>
                    <td className="px-3 py-2">
                      {r.error ? (
                        <span className="flex items-center gap-1 text-red-600 dark:text-red-400">
                          <XCircle size={12} />{r.error}
                        </span>
                      ) : r.transaction?.isFraud ? (
                        <span className="flex items-center gap-1 text-red-600 dark:text-red-400 font-medium">
                          <AlertTriangle size={12} />Fraude
                        </span>
                      ) : (
                        <span className="flex items-center gap-1 text-green-600 dark:text-green-400">
                          <CheckCircle2 size={12} />Légitime
                        </span>
                      )}
                    </td>
                    <td className="px-3 py-2 text-right">
                      {r.transaction && (
                        <button onClick={() => setShapId(r.transaction!.id)}
                                className="text-brand-500 dark:text-brand-400 hover:underline text-xs">
                          SHAP
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {shapId !== null && <ExplainModal id={shapId} onClose={() => setShapId(null)} />}
    </div>
  )
}

function ResultStat({ label, value, tone }: { label: string; value: string | number; tone?: 'danger' | 'warning' }) {
  const color = tone === 'danger' ? 'text-red-600 dark:text-red-400'
              : tone === 'warning' ? 'text-orange-600 dark:text-orange-400'
              : 'text-fg'
  return (
    <div className="bg-surface2 rounded-lg p-3">
      <p className="text-[10px] text-fg3 uppercase tracking-wider mb-1">{label}</p>
      <p className={`text-lg font-bold ${color}`}>{value}</p>
    </div>
  )
}
