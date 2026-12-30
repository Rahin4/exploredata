import type { Row, Profile } from './data'

export interface RowFilter {
  col: string
  label: string
  test: (v: any) => boolean
}

const isMissing = (v: any) => v === null || v === undefined || (typeof v === 'string' && v.trim() === '')

// Build a row filter from one bar of a column chart.
// The profile gives the bin edges (numeric), the top values (category) or the months (date).
export function filterFromBar(p: Profile, index: number): RowFilter | null {
  if (!Number.isInteger(index) || index < 0) return null

  if (p.type === 'numeric') {
    if (p.min === undefined || p.max === undefined || p.min === p.max) return null
    const bins = 10
    const width = (p.max - p.min) / bins
    if (index >= bins) return null
    const lo = p.min + index * width
    const hi = lo + width
    const isLast = index === bins - 1
    const label = `${Math.round(lo * 100) / 100} to ${Math.round(hi * 100) / 100}`
    return {
      col: p.col,
      label,
      test: (v) => {
        if (isMissing(v)) return false
        const n = Number(v)
        if (Number.isNaN(n)) return false
        return isLast ? n >= lo && n <= hi : n >= lo && n < hi
      },
    }
  }

  if (p.type === 'date') {
    const label = p.binLabels[index]
    if (label === undefined) return null
    return {
      col: p.col,
      label,
      test: (v) => {
        if (isMissing(v)) return false
        const d = new Date(String(v))
        const k = Number.isNaN(d.getTime())
          ? String(v).slice(0, 7)
          : `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`
        return k === label
      },
    }
  }

  // Category, text and constant columns: the bar is a value from the top list.
  const label = p.top[index]?.label
  if (label === undefined) return null
  return { col: p.col, label, test: (v) => String(v) === label }
}

export function applyFilter(rows: Row[], filter: RowFilter | null): Row[] {
  if (!filter) return rows
  return rows.filter(r => filter.test(r[filter.col]))
}
