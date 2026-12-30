import { useMemo, useState } from 'react'
import { profile, numFmt, fmt, type Dataset, type Row } from '../lib/data'
import { isMissing, toNum } from '../lib/stats'
import { buildPreview, type ChangePreview } from '../lib/diff'
import Select from './Select'

function medianOf(vals: number[]): number { const s = [...vals].sort((a, b) => a - b); return s.length ? s[Math.floor(s.length / 2)] : 0 }
function modeOf(vals: any[]): any { const m = new Map<string, { v: any; n: number }>(); vals.forEach(v => { const k = String(v); const e = m.get(k) || { v, n: 0 }; e.n++; m.set(k, e) }); let best: any = null; m.forEach(e => { if (!best || e.n > best.n) best = e }); return best ? best.v : null }

interface Pending { rows: Row[]; preview: ChangePreview }

export default function CleanPanel({ ds, onApply }: { ds: Dataset; onApply: (rows: Row[], label: string) => void }) {
  const profiles = useMemo(() => ds.columns.map(c => profile(ds, c)), [ds])
  const [col, setCol] = useState(ds.columns.find(c => profile(ds, c).missing > 0) || ds.columns[0] || '')
  const [fillMode, setFillMode] = useState<'value' | 'mean' | 'median' | 'mode' | 'forward' | 'zero' | 'remove'>('value')
  const [fillValue, setFillValue] = useState('')
  const [textMode, setTextMode] = useState<'trim' | 'lower' | 'upper' | 'title' | 'replace'>('trim')
  const [find, setFind] = useState(''); const [replaceWith, setReplaceWith] = useState('')
  const [sentinels, setSentinels] = useState('NA, N/A, -, .., null, ?')
  const [capMode, setCapMode] = useState<'cap' | 'remove'>('cap')
  const [dateFmt, setDateFmt] = useState('auto')
  const [newColName, setNewColName] = useState('new_column')
  const [exprColA, setExprColA] = useState(ds.columns[0] || ''); const [exprColB, setExprColB] = useState(ds.columns[1] || ds.columns[0] || ''); const [exprOp, setExprOp] = useState('+')
  const [filterCol, setFilterCol] = useState(ds.columns[0] || ''); const [filterOp, setFilterOp] = useState('>='); const [filterVal, setFilterVal] = useState('')
  const [renameTo, setRenameTo] = useState('')
  const [pending, setPending] = useState<Pending | null>(null)
  const effCol = ds.columns.includes(col) ? col : (ds.columns[0] || '')
  const activeProfile = profiles.find(p => p.col === effCol)

  // Every clean action first builds a preview. Nothing changes until Apply.
  const stage = (label: string, rows: Row[]) => setPending({ rows, preview: buildPreview(ds.rows, rows, label) })
  const cancel = () => setPending(null)
  const apply = () => { if (!pending) return; onApply(pending.rows, pending.preview.label); setPending(null) }

  function doFill() {
    if (!col) return
    const present = ds.rows.map(r => r[col]).filter(v => !isMissing(v))
    const nums = present.map(toNum).filter(v => v !== null) as number[]
    let fillVal: any = fillValue
    if (fillMode === 'mean') fillVal = nums.length ? Math.round(nums.reduce((a, b) => a + b, 0) / nums.length * 100) / 100 : null
    if (fillMode === 'median') fillVal = nums.length ? medianOf(nums) : null
    if (fillMode === 'mode') fillVal = modeOf(present)
    if (fillMode === 'zero') fillVal = 0
    let last: any = null, filled = 0
    const rows = ds.rows.map(r => {
      const copy = { ...r }
      if (fillMode === 'forward') { if (!isMissing(copy[col])) last = copy[col]; else if (last !== null) { copy[col] = last; filled++ } }
      else if (isMissing(copy[col])) { if (fillMode === 'remove') return null; copy[col] = fillVal; filled++ }
      return copy
    }).filter(Boolean) as Row[]
    const label = fillMode === 'remove' ? `Removed ${ds.rows.length - rows.length} rows where "${col}" is empty`
      : fillMode === 'forward' ? `Filled "${col}" downward from the row above (${filled} cell${filled === 1 ? '' : 's'})`
        : `Filled empty "${col}" with ${fillMode === 'value' ? ('"' + fillValue + '"') : fillMode} (${filled} cell${filled === 1 ? '' : 's'})`
    stage(label, rows)
  }
  function doText() {
    if (!col) return
    let changed = 0
    const rows = ds.rows.map(r => {
      const copy = { ...r }; if (typeof copy[col] === 'string') { const before = copy[col] as string; let after = before
        if (textMode === 'trim') after = before.trim().replace(/\s+/g, ' ')
        if (textMode === 'lower') after = before.toLowerCase()
        if (textMode === 'upper') after = before.toUpperCase()
        if (textMode === 'title') after = before.toLowerCase().replace(/\b\w/g, c => c.toUpperCase())
        if (textMode === 'replace' && find) after = before.split(find).join(replaceWith)
        if (after !== before) changed++; copy[col] = after }
      return copy
    })
    stage(`Text fix on "${col}": ${textMode}${textMode === 'replace' ? ` "${find}" -> "${replaceWith}"` : ''} (${changed} cells changed)`, rows)
  }
  function doSentinels() {
    const list = sentinels.split(',').map(s => s.trim()).filter(Boolean); let changed = 0
    const rows = ds.rows.map(r => { const copy = { ...r }; ds.columns.forEach(c => { if (typeof copy[c] === 'string' && list.includes(copy[c].trim())) { copy[c] = null; changed++ } }); return copy })
    stage(`Turned codes (${list.join(', ')}) into empty cells (${changed} cells)`, rows)
  }
  function doCast() {
    if (!col) return
    const rows = ds.rows.map(r => { const copy = { ...r }; const v = copy[col]; if (isMissing(v)) copy[col] = null; else { const n = Number(String(v).replace(/,/g, '')); copy[col] = isNaN(n) ? v : n } return copy })
    let failed = 0; ds.rows.forEach(r => { const v = r[col]; if (!isMissing(v) && isNaN(Number(String(v).replace(/,/g, '')))) failed++ })
    stage(`Changed "${col}" to numbers where possible${failed ? ` — ${failed} value(s) could not be converted and were left as text` : ''}`, rows)
  }
  function doOutliers() {
    if (!col || !activeProfile || activeProfile.iqr === undefined || activeProfile.q1 === undefined || activeProfile.q3 === undefined) return
    const lo = activeProfile.q1 - 1.5 * activeProfile.iqr, hi = activeProfile.q3 + 1.5 * activeProfile.iqr
    let affected = 0
    const rows = ds.rows.map(r => { const copy = { ...r }; const v = toNum(copy[col]); if (v === null) return copy
      if (v < lo || v > hi) { affected++; if (capMode === 'cap') copy[col] = v < lo ? lo : hi; else return null } return copy }).filter(Boolean) as Row[]
    stage(capMode === 'cap' ? `Capped outliers in "${col}" to [${lo}, ${hi}] (${affected} cells)` : `Removed ${affected} outlier rows in "${col}"`, rows)
  }
  function doRound() {
    if (!col) return
    const rows = ds.rows.map(r => { const copy = { ...r }; const v = toNum(copy[col]); if (v !== null) copy[col] = Math.round(v * 100) / 100; return copy })
    stage(`Rounded "${col}" to 2 decimal places`, rows)
  }
  function doDate() {
    if (!col) return
    const rows = ds.rows.map(r => {
      const copy = { ...r }; const v = copy[col]; if (isMissing(v)) { copy[col] = null; return copy }
      let d: Date
      if (dateFmt === 'auto') d = new Date(String(v))
      else if (dateFmt === 'dmy') { const parts = String(v).split(/[-/]/); d = parts.length === 3 ? new Date(`${parts[2]}-${parts[1]}-${parts[0]}`) : new Date(String(v)) }
      else if (dateFmt === 'mdy') { const parts = String(v).split(/[-/]/); d = parts.length === 3 ? new Date(`${parts[2]}-${parts[0]}-${parts[1]}`) : new Date(String(v)) }
      else d = new Date(String(v))
      copy[col] = isNaN(d.getTime()) ? v : d.toISOString().slice(0, 10); return copy
    })
    stage(`Parsed "${col}" as dates (${dateFmt})`, rows)
  }
  function doDedupe() { const seen = new Set<string>(); const rows = ds.rows.filter(r => { const k = JSON.stringify(r); if (seen.has(k)) return false; seen.add(k); return true }); stage(`Removed ${ds.rows.length - rows.length} exact duplicate rows`, rows) }
  function doDropCol() { const rows = ds.rows.map(r => { const c = { ...r }; delete c[col]; return c }); stage(`Dropped column "${col}"`, rows) }
  function doRename() { if (!renameTo.trim()) return; const rows = ds.rows.map(r => { const c: Row = {}; Object.entries(r).forEach(([k, v]) => c[k === col ? renameTo.trim() : k] = v); return c }); stage(`Renamed "${col}" to "${renameTo.trim()}"`, rows) }
  function doCalc() {
    if (!newColName.trim() || !exprColA) return
    const rows = ds.rows.map(r => {
      const a = toNum(r[exprColA]), b = toNum(r[exprColB]); let v: any = null
      if (a !== null && b !== null) { if (exprOp === '+') v = a + b; if (exprOp === '-') v = a - b; if (exprOp === '*') v = a * b; if (exprOp === '/') v = b === 0 ? null : Math.round(a / b * 10000) / 10000 }
      return { ...r, [newColName.trim()]: v }
    })
    stage(`New column "${newColName.trim()}" = ${exprColA} ${exprOp} ${exprColB}`, rows)
  }
  function doFilter() {
    const rows = ds.rows.filter(r => {
      const v = r[filterCol]; const a = toNum(v), b = Number(filterVal)
      if (a !== null && !isNaN(b)) { if (filterOp === '>=') return a >= b; if (filterOp === '<=') return a <= b; if (filterOp === '>') return a > b; if (filterOp === '<') return a < b; if (filterOp === '=') return a === b; if (filterOp === '!=') return a !== b }
      const s = String(v ?? ''); if (filterOp === 'contains') return s.toLowerCase().includes(filterVal.toLowerCase()); if (filterOp === '=') return s === filterVal; if (filterOp === '!=') return s !== filterVal; return true
    })
    const warn = rows.length === ds.rows.length && ['>=','<=','>','<'].includes(filterOp) && profiles.find(p => p.col === filterCol)?.type !== 'numeric' ? ' WARNING: "'+filterCol+'" is text, so >= / <= keep every row — use =, != or contains for text.' : ''
    stage(`Kept ${rows.length} of ${ds.rows.length} rows: ${filterCol} ${filterOp} "${filterVal}"${warn}`, rows)
  }

  const noChange = pending !== null && pending.preview.changedRows === 0 && pending.preview.beforeRows === pending.preview.afterRows

  const inputStyle = { background: 'var(--input)', color: 'var(--text)', border: '1px solid var(--border)', borderRadius: 10, padding: 9 }

  return <section className="panel panelspaced">
    <h3>Clean — fix problems step by step</h3>
    <p className="muted" style={{ marginTop: 0 }}>Pick a column and a fix. You will see a preview first: rows before, rows after, and sample rows. Nothing changes until you press <b>Apply</b>. Press <b>Cancel</b> to keep the data as it is.</p>

    {pending && (
      <div className="cleanpreview" role="region" aria-live="polite" aria-label="Preview of the clean action">
        <div className="previewhead">
          <h4>Preview — {pending.preview.label}</h4>
          <span className="chip">{noChange ? 'No change' : 'Not applied yet'}</span>
        </div>
        <div className="diag">
          <div><b>{numFmt(pending.preview.beforeRows)}</b><span>rows before</span></div>
          <div><b>{numFmt(pending.preview.afterRows)}</b><span>rows after</span></div>
          <div><b>{numFmt(pending.preview.changedRows)}</b><span>rows affected</span></div>
          <div><b>{numFmt(pending.preview.changedCells)}</b><span>cells changed</span></div>
        </div>
        {pending.preview.samples.length > 0 ? (
          <div className="prevsamples">
            <p className="muted" style={{ margin: '10px 0 4px' }}>Sample rows (up to 5). Before → after.</p>
            {pending.preview.samples.map((s, si) => (
              <div key={si} className="prevsample">
                <div className="prevtitle">{s.kind === 'removed' ? `Sample ${si + 1} — row removed` : `Sample ${si + 1} — row changed`}</div>
                {s.fields.slice(0, 6).map(f => (
                  <div key={f.col} className="prevrow">
                    <span className="prevcol">{f.col}</span>
                    <span className="prevbefore" title={fmt(f.before)}>{fmt(f.before)}</span>
                    <span className="prevarrow">→</span>
                    <span className="prevafter" title={fmt(f.after)}>{fmt(f.after)}</span>
                  </div>
                ))}
                {s.fields.length > 6 && <div className="muted">+{s.fields.length - 6} more column(s) changed</div>}
              </div>
            ))}
          </div>
        ) : <p className="muted">This action will not change any value. Check your settings.</p>}
        <div className="prevbuttons">
          <button className="btn secondary" onClick={cancel}>Cancel</button>
          <button className="btn" onClick={apply} disabled={noChange}>Apply change</button>
        </div>
      </div>
    )}

    <div className="vizcontrols">
      <div><label htmlFor="clean-col">Column to work on</label><Select id="clean-col" value={effCol} onChange={setCol} options={ds.columns.map(c=>{const p=profile(ds,c); return {value:c,label:c,badge:p.type,hint:p.missingPct>0?p.missingPct+'% empty':'all filled'}})} ariaLabel="Column to work on" placeholder="Choose a column to clean" /><p className="muted" style={{ marginTop: 6 }}>{activeProfile ? `${activeProfile.type} · ${numFmt(activeProfile.missing)} empty (${activeProfile.missingPct}%) · ${numFmt(activeProfile.unique)} different values` : ''}</p></div>
      <div><label htmlFor="clean-fill">Fill empty cells with</label><Select id="clean-fill" value={fillMode} onChange={v=>setFillMode(v as any)} options={[{value:'value',label:'Type a value',hint:'You choose what to put in'},{value:'mean',label:'Average (mean)',hint:'Best for numeric columns'},{value:'median',label:'Middle value (median)',hint:'Safer with outliers'},{value:'mode',label:'Most common value',hint:'Best for text/categories'},{value:'forward',label:'Value above (fill down)',hint:'Copy the cell above'},{value:'zero',label:'Zero (0)',hint:'Use when blank really means 0'},{value:'remove',label:'Remove those rows',hint:'Deletes rows with gaps'}]} ariaLabel="Fill empty cells with" />{fillMode === 'value' && <input type="text" value={fillValue} placeholder="Value to fill, e.g. Unknown" onChange={e => setFillValue(e.target.value)} style={{ ...inputStyle, marginTop: 8, width: '100%' }} />}<button className="btn" style={{ marginTop: 8 }} onClick={doFill}>Fill empty cells</button></div>
      <div><label htmlFor="clean-text">Text fix</label><Select id="clean-text" value={textMode} onChange={v=>setTextMode(v as any)} options={[{value:'trim',label:'Trim extra spaces',hint:'Removes leading/trailing spaces'},{value:'lower',label:'lowercase'},{value:'upper',label:'UPPERCASE'},{value:'title',label:'Title Case'},{value:'replace',label:'Find & replace',hint:'Swap one text for another'}]} ariaLabel="Text fix" />{textMode === 'replace' && <div className="inlineform" style={{ marginTop: 8 }}><input type="text" placeholder="Find" value={find} onChange={e => setFind(e.target.value)} style={{ ...inputStyle, flex: 1 }} /><input type="text" placeholder="Replace with" value={replaceWith} onChange={e => setReplaceWith(e.target.value)} style={{ ...inputStyle, flex: 1 }} /></div>}<button className="btn secondary" style={{ marginTop: 8 }} onClick={doText}>Apply text fix</button></div>
      <div><label>Quick fixes for this column</label><div style={{ display: 'flex', flexDirection: 'column', gap: 7 }}><button className="btn secondary" onClick={doCast}>Change to numbers</button><button className="btn secondary" onClick={doRound}>Round to 2 decimals</button><button className="btn secondary" onClick={doDedupe}>Remove duplicate rows</button></div></div>
    </div>

    <div className="analysisgrid">
      <div className="panel" style={{ boxShadow: 'none' }}><h3>Empty words, dates and outliers</h3>
        <label>Words that mean "empty" (in all columns)</label><input type="text" value={sentinels} onChange={e => setSentinels(e.target.value)} style={{ ...inputStyle, width: '100%' }} />
        <button className="btn secondary" style={{ marginTop: 8 }} onClick={doSentinels}>Turn them into empty cells</button>
        <label style={{ marginTop: 14 }}>Read this column as dates</label><select className="dd-native" value={dateFmt} onChange={e => setDateFmt(e.target.value)}><option value="auto">Auto (YYYY-MM-DD)</option><option value="dmy">Day / Month / Year</option><option value="mdy">Month / Day / Year</option></select>
        <button className="btn secondary" style={{ marginTop: 8 }} onClick={doDate}>Convert to dates</button>
        <label style={{ marginTop: 14 }}>Extreme values (outliers) in "{col}"</label><p className="muted">{activeProfile?.outlierCount !== undefined ? `${activeProfile.outlierCount} possible outliers (${activeProfile.outlierPct}%)` : 'No numeric outliers detected for this column.'}</p>
        <select className="dd-native" value={capMode} onChange={e => setCapMode(e.target.value as any)}><option value="cap">Cap them at the limit</option><option value="remove">Remove those rows</option></select>
        <button className="btn secondary" style={{ marginTop: 8 }} onClick={doOutliers} disabled={!activeProfile || activeProfile.outlierCount === undefined}>Fix outliers</button>
      </div>
      <div className="panel" style={{ boxShadow: 'none' }}><h3>New column, filter, rename, drop</h3>
        <label>New calculated column</label>
        <div className="mixgrid calc"><select className="dd-native" value={exprColA} onChange={e => setExprColA(e.target.value)}>{ds.columns.map(c => <option key={c}>{c}</option>)}</select><select className="dd-native" value={exprOp} onChange={e => setExprOp(e.target.value)}><option>+</option><option>-</option><option>*</option><option>/</option></select><select className="dd-native" value={exprColB} onChange={e => setExprColB(e.target.value)}>{ds.columns.map(c => <option key={c}>{c}</option>)}</select></div>
        <input type="text" value={newColName} onChange={e => setNewColName(e.target.value)} placeholder="Name for the new column" style={{ ...inputStyle, width: '100%', marginTop: 8 }} />
        <button className="btn secondary" style={{ marginTop: 8 }} onClick={doCalc}>Create column</button>
        <label style={{ marginTop: 14 }}>Keep only rows where</label>
        <div className="mixgrid"><select className="dd-native" value={filterCol} onChange={e => setFilterCol(e.target.value)}>{ds.columns.map(c => <option key={c}>{c}</option>)}</select><select className="dd-native" value={filterOp} onChange={e => setFilterOp(e.target.value)}><option>&gt;=</option><option>&lt;=</option><option>&gt;</option><option>&lt;</option><option>=</option><option>!=</option><option>contains</option></select><input type="text" value={filterVal} placeholder="Value" onChange={e => setFilterVal(e.target.value)} style={inputStyle} /></div>
        <button className="btn secondary" style={{ marginTop: 8 }} onClick={doFilter}>Apply filter</button>
        <label style={{ marginTop: 14 }}>Rename or drop the selected column</label>
        <div className="inlineform"><input type="text" value={renameTo} placeholder={'New name for ' + col} onChange={e => setRenameTo(e.target.value)} style={{ ...inputStyle, flex: 1 }} /><button className="btn secondary" onClick={doRename}>Rename</button><button className="btn secondary" onClick={doDropCol}>Drop column</button></div>
      </div>
    </div>
    <p className="muted" style={{ marginTop: 10 }}>Current file: {numFmt(ds.rows.length)} rows · {ds.columns.length} columns. After you apply, the columns and charts update. Press <b>Undo</b> to go back.</p>
  </section>
}
