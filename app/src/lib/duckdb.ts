import * as duckdb from '@duckdb/duckdb-wasm'
const DUCKDB_WASM_URL = 'https://cdn.jsdelivr.net/npm/@duckdb/duckdb-wasm@1.33.1-dev57.0/dist/duckdb-mvp.wasm'
import workerUrl from '@duckdb/duckdb-wasm/dist/duckdb-browser-mvp.worker.js?url'
let dbPromise: Promise<any> | null = null
export function getDb() {
  if (!dbPromise) dbPromise = (async () => {
    const bundle = await duckdb.selectBundle({ mvp: { mainModule: DUCKDB_WASM_URL, mainWorker: workerUrl } } as any)
    const worker = new Worker(new URL(bundle.mainWorker!, import.meta.url), { type: 'module' })
    const db = new duckdb.AsyncDuckDB(new duckdb.ConsoleLogger(), worker)
    await db.instantiate(bundle.mainModule, bundle.pthreadWorker)
    return db
  })()
  return dbPromise
}

// Hard cap on joined rows. The UI must say when the result is cut at this cap.
export const JOIN_ROW_CAP = 200000
export const qid = (s: string) => '"' + s.replaceAll('"','""') + '"'

// Explicit SELECT list that mirrors localJoinRows (lib/join.ts) exactly:
// left columns first, the right key is dropped, other right columns are
// selected with a _r suffix when the left side already has that name, and
// unmatched sides are padded so outer joins line up with the JS preview.
export function buildJoinSelect(leftCols: string[], rightCols: string[], _leftKey: string, rightKey: string): string {
  const parts: string[] = leftCols.map(c => 'l.' + qid(c) + ' AS ' + qid(c))
  rightCols.filter(c => c !== rightKey).forEach(c => {
    const out = leftCols.includes(c) ? c + '_r' : c
    parts.push('r.' + qid(c) + ' AS ' + qid(out))
  })
  return parts.join(', ')
}

export async function duckJoin(_leftName: string, leftRows: Record<string,any>[], _rightName: string, rightRows: Record<string,any>[], leftKey: string, rightKey: string, joinType: string, leftCols?: string[], rightCols?: string[]) {
  const db = await getDb(); const conn = await db.connect()
  try {
    await db.registerFileText('left.json', JSON.stringify(leftRows))
    await db.registerFileText('right.json', JSON.stringify(rightRows))
    // Fixed view names: two datasets with the same sanitised name cannot collide.
    await conn.query(`CREATE OR REPLACE VIEW "left_input" AS SELECT * FROM read_json_auto('left.json')`)
    await conn.query(`CREATE OR REPLACE VIEW "right_input" AS SELECT * FROM read_json_auto('right.json')`)
    const jt = String(joinType).toLowerCase()
    if (jt !== 'inner' && jt !== 'left' && jt !== 'right' && jt !== 'full') throw new Error('Unknown join type: ' + joinType)
    const sql = jt==='full' ? 'FULL OUTER JOIN' : jt === 'inner' ? 'INNER JOIN' : jt === 'left' ? 'LEFT JOIN' : 'RIGHT JOIN'
    const lc = leftCols && leftCols.length ? leftCols : [...new Set(leftRows.flatMap(r=>Object.keys(r)))]
    const rc = rightCols && rightCols.length ? rightCols : [...new Set(rightRows.flatMap(r=>Object.keys(r)))]
    const selectList = buildJoinSelect(lc, rc, leftKey, rightKey)
    const res = await conn.query(`SELECT ${selectList} FROM "left_input" l ${sql} "right_input" r ON l.${qid(leftKey)} = r.${qid(rightKey)} LIMIT ${JOIN_ROW_CAP}`)
    const rows = (res.toArray() as any[]).map((r:any)=> typeof r.toJSON==='function' ? r.toJSON() : {...r})
    return rows as Record<string,any>[]
  } finally { await conn.close() }
}

export async function exportParquet(rows: Record<string,any>[], _cols?: string[]): Promise<Uint8Array> {
  const db = await getDb(); const conn = await db.connect()
  try {
    await db.registerFileText('export.json', JSON.stringify(rows))
    await conn.query(`COPY (SELECT * FROM read_json_auto('export.json')) TO 'export.parquet' (FORMAT PARQUET)`)
    const bytes = await db.copyFileToBuffer('export.parquet')
    return bytes
  } finally { await conn.close() }
}
