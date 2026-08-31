import type { TransactionRequest } from '../types'

export interface ParsedCsvResult {
  rows:            TransactionRequest[]
  missingColumns:  string[]   // colonnes V1-V28 absentes (défaut = 0, signalé à l'utilisateur)
  skippedLines:    number     // lignes ignorées (vides ou illisibles)
  headers:         string[]
}

// Parseur volontairement simple : adapté à des exports CSV "plats" (pas de
// virgules ni de guillemets à l'intérieur des valeurs), ce qui couvre le
// format standard du dataset amount/time/V1..V28 utilisé par ce projet.
export function parseTransactionsCsv(text: string): ParsedCsvResult {
  const lines = text.split(/\r?\n/).filter(l => l.trim().length > 0)
  if (lines.length === 0) {
    return { rows: [], missingColumns: [], skippedLines: 0, headers: [] }
  }

  const headers = lines[0].split(',').map(h => h.trim().toLowerCase())
  const expectedV = Array.from({ length: 28 }, (_, i) => `v${i + 1}`)
  const missingColumns = expectedV.filter(c => !headers.includes(c)).map(c => c.toUpperCase())

  const amountIdx = headers.indexOf('amount')
  const timeIdx   = headers.indexOf('time')

  const rows: TransactionRequest[] = []
  let skippedLines = 0

  for (let i = 1; i < lines.length; i++) {
    const cells = lines[i].split(',').map(c => c.trim())
    if (cells.length < 2) { skippedLines++; continue }

    const amount = amountIdx >= 0 ? parseFloat(cells[amountIdx]) : NaN
    const time   = timeIdx   >= 0 ? parseFloat(cells[timeIdx])   : 0

    if (Number.isNaN(amount)) { skippedLines++; continue }

    const features: Record<string, number> = {}
    expectedV.forEach((v, vi) => {
      const idx = headers.indexOf(v)
      const raw = idx >= 0 ? parseFloat(cells[idx]) : 0
      features[`V${vi + 1}`] = Number.isNaN(raw) ? 0 : raw
    })

    rows.push({ amount, time: Number.isNaN(time) ? 0 : time, features })
  }

  return { rows, missingColumns, skippedLines, headers }
}

// Exécute les appels d'analyse par lots avec une concurrence limitée,
// pour ne pas saturer le backend sur un gros CSV (pas d'endpoint batch
// côté Spring Boot pour l'instant — piste d'amélioration citée dans le rapport).
export async function runWithConcurrency<T, R>(
  items: T[],
  limit: number,
  worker: (item: T, index: number) => Promise<R>,
  onProgress?: (done: number, total: number) => void
): Promise<R[]> {
  const results: R[] = new Array(items.length)
  let cursor = 0
  let done = 0

  async function runOne() {
    while (cursor < items.length) {
      const idx = cursor++
      results[idx] = await worker(items[idx], idx)
      done++
      onProgress?.(done, items.length)
    }
  }

  await Promise.all(Array.from({ length: Math.min(limit, items.length) }, runOne))
  return results
}
