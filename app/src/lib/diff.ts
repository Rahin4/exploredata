import type { Row } from './data'

export interface FieldChange { col: string; before: any; after: any }
export interface SampleChange { kind: 'changed' | 'removed'; fields: FieldChange[] }
export interface ChangePreview {
  label: string
  beforeRows: number
  afterRows: number
  changedRows: number
  changedCells: number
  samples: SampleChange[]
}

// Type-aware compare: "5" and 5 are different values, null and "" are the same.
const norm = (v: any) => v === null || v === undefined || v === '' ? 'empty' : typeof v + ':' + String(v)

export function buildPreview(before: Row[], after: Row[], label: string, maxSamples = 5): ChangePreview {
  let changedRows = 0
  let changedCells = 0
  const samples: SampleChange[] = []

  if (before.length === after.length) {
    // Same row count: compare row by row (clean actions keep the row order).
    for (let i = 0; i < before.length; i++) {
      const fields: FieldChange[] = []
      const cols = new Set([...Object.keys(before[i]), ...Object.keys(after[i])])
      cols.forEach(c => {
        if (norm(before[i][c]) !== norm(after[i][c])) fields.push({ col: c, before: before[i][c], after: after[i][c] })
      })
      if (fields.length) {
        changedRows++
        changedCells += fields.length
        if (samples.length < maxSamples) samples.push({ kind: 'changed', fields })
      }
    }
  } else {
    // Row count changed: report the rows that are gone.
    const left = new Map<string, number>()
    after.forEach(r => { const k = JSON.stringify(r); left.set(k, (left.get(k) ?? 0) + 1) })
    before.forEach(r => {
      const k = JSON.stringify(r)
      const n = left.get(k) ?? 0
      if (n > 0) { left.set(k, n - 1); return }
      changedRows++
      changedCells += Object.keys(r).length
      if (samples.length < maxSamples) samples.push({ kind: 'removed', fields: Object.keys(r).map(c => ({ col: c, before: r[c], after: undefined })) })
    })
  }

  return { label, beforeRows: before.length, afterRows: after.length, changedRows, changedCells, samples }
}
