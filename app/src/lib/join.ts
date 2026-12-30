import type { Row, Dataset } from './data'

// Missing keys never match anything, in any join type.
const isMissingKey = (v: any) => v === null || v === undefined || (typeof v === 'string' && v.trim() === '')

// In-memory join. One place for the logic so tests can check the row counts.
// Row counts must agree with keyDiagnostics() for every join type.
export function localJoinRows(left: Dataset, right: Dataset, leftKey: string, rightKey: string, joinType: string): Row[] {
  const index = new Map<string, Row[]>()
  right.rows.forEach(r => {
    if (isMissingKey(r[rightKey])) return
    const k = String(r[rightKey])
    const list = index.get(k)
    if (list) list.push(r)
    else index.set(k, [r])
  })

  const out: Row[] = []
  const matchedRight = new Set<Row>()

  left.rows.forEach(lr => {
    const keyOk = !isMissingKey(lr[leftKey])
    const matches = keyOk ? index.get(String(lr[leftKey])) ?? [] : []
    if (!matches.length) {
      // Left and full joins keep left rows that have no match.
      if (joinType === 'left' || joinType === 'full') out.push({ ...lr })
      return
    }
    matches.forEach(rr => {
      matchedRight.add(rr)
      const merged: Row = { ...lr }
      Object.entries(rr).forEach(([c, v]) => {
        if (c === rightKey) return
        const name = left.columns.includes(c) && right.columns.includes(c) ? c + '_r' : c
        merged[name] = v
      })
      out.push(merged)
    })
  })

  // Right and full joins also keep every right row that did not match.
  if (joinType === 'full' || joinType === 'right') {
    right.rows.forEach(rr => { if (!matchedRight.has(rr)) out.push({ ...rr }) })
  }

  return out
}
