import * as XLSX from 'xlsx'
import { uid, type Dataset, type Row } from './data'
import { getDb } from './duckdb'


export const PARQUET_ROW_CAP = 200000
async function parquetToRows(file: File): Promise<{ rows: Row[]; truncated: boolean }> {
  const db = await getDb(); const conn = await db.connect()
  try {
    await db.registerFileBuffer('upload.parquet', new Uint8Array(await file.arrayBuffer()))
    const res = await conn.query('SELECT * FROM read_parquet(' + String.fromCharCode(39) + 'upload.parquet' + String.fromCharCode(39) + ') LIMIT ' + (PARQUET_ROW_CAP + 1))
    const raw = res.toArray() as any[]
    const truncated = raw.length > PARQUET_ROW_CAP
    const rows = (truncated ? raw.slice(0, PARQUET_ROW_CAP) : raw).map((r: any) => typeof r.toJSON === 'function' ? r.toJSON() : { ...r })
    return { rows, truncated }
  } finally { await conn.close() }
}

export function parseXml(text: string): Row[] {
  const doc = new DOMParser().parseFromString(text, 'text/xml')
  if (doc.querySelector('parsererror')) throw new Error('Invalid XML')
  const root = doc.documentElement
  const itemEls = Array.from(root.children)
  if (!itemEls.length) return []
  // If children are all same tag (records), each record's children/attrs become fields
  const rows: Row[] = itemEls.map(el => {
    const row: Row = {}
    Array.from(el.attributes).forEach(a => { row[a.name] = a.value })
    Array.from(el.children).forEach(ch => { row[ch.tagName] = ch.textContent?.trim() ?? null })
    if (!Object.keys(row).length && el.textContent?.trim()) row['value'] = el.textContent.trim()
    return row
  })
  return rows
}

export async function importFile(file: File): Promise<Dataset[]> {
  const lower = file.name.toLowerCase()
  const base = file.name.replace(/\.[^.]+$/, '')
  const mk = (rows: Row[], suffix = ''): Dataset => {
    const cleanRows = rows.map(r => Object.fromEntries(Object.entries(r).map(([k,v])=>[k, (v===''||v===undefined)?null:v])))
    const columns = [...new Set(cleanRows.flatMap(r=>Object.keys(r)))]
    return { id: uid(), name: base + suffix, source: file.name + suffix, rows: cleanRows, columns, version: 1 }
  }
  if (/\.(xlsx|xls|xlsb|xlsm|ods)$/.test(lower)) {
    const buf = await file.arrayBuffer()
    const wb = XLSX.read(buf, { type: 'array', cellDates: true })
    if (!wb.SheetNames.length) throw new Error('Workbook has no sheets')
    // First sheet = main dataset; other sheets imported too so nothing is hidden
    return wb.SheetNames.map(sn => {
      const ws = wb.Sheets[sn]
      const rows = XLSX.utils.sheet_to_json<Row>(ws, { defval: null, raw: true })
      const ds = mk(rows.map(r=>Object.fromEntries(Object.entries(r).map(([k,v])=>[String(k).trim(), v])) ) as Row[])
      if (wb.SheetNames.length > 1) { ds.name = sn; ds.source = file.name }
      return ds
    }).filter(d=>d.rows.length)
  }
  if (lower.endsWith('.parquet') || lower.endsWith('.pq')) {
    const pr = await parquetToRows(file)
    const ds = mk(pr.rows)
    if (pr.truncated) ds.source = file.name + ' (first ' + PARQUET_ROW_CAP.toLocaleString() + ' rows only - file is larger)'
    return [ds]
  }
  if (lower.endsWith('.ndjson') || lower.endsWith('.jsonl')) {
    const text = await file.text()
    const rows = text.split(/\r?\n/).map(l=>l.trim()).filter(Boolean).map(l=>JSON.parse(l))
    return [mk(rows)]
  }
  if (lower.endsWith('.xml')) {
    return [mk(parseXml(await file.text()))]
  }
  throw new Error(`Unsupported format: ${file.name}`)
}
export const ACCEPT = '.csv,.tsv,.txt,.json,.ndjson,.jsonl,.xlsx,.xls,.xlsb,.xlsm,.ods,.parquet,.pq,.xml,text/csv,application/json,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,application/vnd.ms-excel'