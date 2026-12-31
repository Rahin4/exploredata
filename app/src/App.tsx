import { useEffect, useMemo, useRef, useState, useCallback, lazy, Suspense } from 'react'

import { importFile, ACCEPT } from './lib/import'
import { loadState, saveState, clearState, reinforceStorage } from './lib/persist'
import { useReactTable, getCoreRowModel, flexRender, createColumnHelper } from '@tanstack/react-table'
import { useVirtualizer } from '@tanstack/react-virtual'
import { profile, keyDiagnostics, downloadCSV, downloadJSON, downloadTSV, downloadXLSX, downloadParquet, downloadDictionary, downloadReport, downloadPythonScript, cleanText, joinPreflight, appendRows, sampleDatasets, fmt, numFmt, uid, type Dataset, type Row, type Profile } from './lib/data'
import { duckJoin, JOIN_ROW_CAP } from './lib/duckdb'
import { localJoinRows } from './lib/join'
import { filterFromBar, applyFilter, type RowFilter } from './lib/filter'
const VizStudio = lazy(() => import('./components/VizStudio'))
const AnalysisPanel = lazy(() => import('./components/AnalysisPanel'))
const InsightsPanel = lazy(() => import('./components/InsightsPanel'))
import DetailPreview from './components/DetailPreview'
import Overview from './components/Overview'
const CleanPanel = lazy(() => import('./components/CleanPanel'))
import Select from './components/Select'
const EconPanel = lazy(() => import('./components/EconPanel'))
const Contact = lazy(() => import('./components/Contact'))
type Theme = 'light' | 'dark'
const VALID_TABS = ['overview', 'explore', 'preview', 'viz', 'analysis', 'econ', 'clean', 'combine', 'contact', 'insights']

function SunIcon() {
  return <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="4.2" fill="currentColor" fillOpacity=".22" /><path d="M12 2.6v2.2M12 19.2v2.2M2.6 12h2.2M19.2 12h2.2M5.4 5.4l1.5 1.5M17.1 17.1l1.5 1.5M18.6 5.4l-1.5 1.5M6.9 17.1l-1.5 1.5" /></svg>
}
function LockIcon() {
  return <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><rect x="4.5" y="10.5" width="15" height="10" rx="2.4" /><path d="M8 10.5V7.8a4 4 0 0 1 8 0v2.7" /><path d="M12 14.4v2.4" /></svg>
}
function BrandMark({ id }: { id: string }) {
  return <svg className="brandmark" viewBox="0 0 64 64" aria-hidden="true"><defs><linearGradient id={id} x1="0" y1="0" x2="1" y2="1"><stop stopColor="#4C2365" /><stop offset=".55" stopColor="#7F5D99" /><stop offset="1" stopColor="#9E7EB5" /></linearGradient></defs><rect width="64" height="64" rx="15" fill={'url(#' + id + ')'} /><rect x="14" y="36" width="8" height="14" rx="2.5" fill="#fff" opacity=".85" /><rect x="28" y="28" width="8" height="22" rx="2.5" fill="#fff" opacity=".92" /><rect x="42" y="18" width="8" height="32" rx="2.5" fill="#fff" /></svg>
}

function TabIcon({ k }: { k: string }) {
  const c = { width: 18, height: 18, viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', strokeWidth: 1.7, strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const, 'aria-hidden': true }
  if (k === 'overview') return <svg {...c}><path d="M4 10.6 12 4l8 6.6V19a1.5 1.5 0 0 1-1.5 1.5h-13A1.5 1.5 0 0 1 4 19z" /><path d="M9.6 20.5v-5.2h4.8v5.2" /></svg>
  if (k === 'explore') return <svg {...c}><circle cx="11" cy="11" r="6.5" /><path d="m20.4 20.4-4.5-4.5" /></svg>
  if (k === 'preview') return <svg {...c}><rect x="3.5" y="4.5" width="17" height="15" rx="2.2" /><path d="M3.5 9.5h17M9.5 9.5v10" /></svg>
  if (k === 'viz') return <svg {...c}><path d="M5 20v-6.5M12 20V5.5M19 20V10" strokeWidth="2" /></svg>
  if (k === 'insights') return <svg {...c}><path d="M12 3.5a6 6 0 0 0-3.4 10.9c.6.5 1 1.2 1.1 2h4.6c.1-.8.5-1.5 1.1-2A6 6 0 0 0 12 3.5z" /><path d="M9.6 19.6h4.8M10.6 22h2.8" /></svg>
  if (k === 'analysis') return <svg {...c}><path d="M4 4v15.5A1.5 1.5 0 0 0 5.5 21H20" /><path d="m7.5 15 4-4.5 3 2.5 4.5-5.5" /></svg>
  if (k === 'econ') return <svg {...c}><path d="M9 3h6M10 3v5.8L5 19a1.6 1.6 0 0 0 1.4 2.4h11.2A1.6 1.6 0 0 0 19 19l-5-10.2V3" /><path d="M7.6 15.8h8.8" /></svg>
  if (k === 'clean') return <svg {...c}><path d="m11 4 1.9 4.6 4.6 1.9-4.6 1.9L11 17l-1.9-4.6L4.5 10.5l4.6-1.9z" /><path d="M18.5 15.5v3M17 17h3" /></svg>
  if (k === 'combine') return <svg {...c}><circle cx="9" cy="12" r="5.5" /><circle cx="15" cy="12" r="5.5" /></svg>
  return <svg {...c}><rect x="3" y="5.5" width="18" height="13" rx="2.4" /><path d="m4.4 8 7.6 5.2L19.6 8" /></svg>
}
function MoonIcon() {
  return <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M20.6 13.4A8.6 8.6 0 1 1 10.6 3.4a6.9 6.9 0 0 0 10 10z" /></svg>
}

function short(s: string, n = 14) { return s.length > n ? s.slice(0, n - 1) + '…' : s }

function ColumnChart({ p, theme, onPick }: { p: Profile; theme: Theme; onPick?: (p: Profile, i: number) => void }) {
  const ref = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (!ref.current) return
    let disposed = false
    let chart: any = null
    const ro = new ResizeObserver(() => { if (chart) chart.resize() })
    ro.observe(ref.current)
    import('echarts').then(ech => {
      if (disposed || !ref.current) return
      chart = ech.init(ref.current)
    const axis = theme === 'dark' ? '#f2e9fc' : '#3d1f59'
    const grid = theme === 'dark' ? 'rgba(255,255,255,.18)' : '#ddd0e8'
    const isTop = p.type !== 'numeric' && p.type !== 'date'
    const data = p.values.slice(0, 10)
    const cats = (isTop ? p.top.map(t => t.label) : p.binLabels).slice(0, 10)
    chart.setOption({
      animationDuration: 500,
      tooltip: { trigger: 'axis', axisPointer: { type: 'shadow' }, renderMode: 'richText',
        formatter: (params: any) => { const i = params[0].dataIndex; const label = cats[i] ?? (p.type === 'numeric' ? `Bin ${i + 1}` : ''); return `${label}\n${params[0].value.toLocaleString()} rows` } },
      grid: { left: 8, right: 12, top: 18, bottom: 8, containLabel: true },
      xAxis: { type: 'category', data: cats.map(c => short(String(c))), axisLabel: { color: axis, fontSize: 13, fontWeight: 600, interval: 0, rotate: cats.length > 5 ? 32 : 0 }, axisLine: { lineStyle: { color: grid } }, axisTick: { show: false } },
      yAxis: { type: 'value', name: 'rows', nameTextStyle: { color: axis, fontSize: 13, fontWeight: 600 }, axisLabel: { color: axis, fontSize: 13, fontWeight: 600 }, splitLine: { lineStyle: { color: grid } } },
      series: [{ name: 'rows', type: 'bar', data, barWidth: '60%', cursor: 'pointer', itemStyle: { color: '#7F5D99', borderRadius: [5, 5, 0, 0] },
        label: { show: data.length <= 8, position: 'top', color: axis, fontSize: 13, fontWeight: 600, formatter: (pr: any) => pr.value.toLocaleString() } }],
    })
    // Click anywhere in a bar column, not only on the bar itself: small bars are hard to hit.
    chart.getZr().on('click', (e: any) => {
      const pt = [e.offsetX, e.offsetY]
      if (!chart.containPixel({ gridIndex: 0 }, pt)) return
      const i = Math.round(Number(chart.convertFromPixel({ xAxisIndex: 0 }, pt[0])))
      if (Number.isFinite(i) && i >= 0 && i < data.length) onPick?.(p, i)
    })
    }).catch(() => {})
    return () => { disposed = true; ro.disconnect(); if (chart) chart.dispose() }
  }, [p.col, p.values.join(','), p.binLabels.join(','), p.top.map(t => t.label).join(','), theme, onPick])
  if (p.type === 'missing' || p.type === 'constant' || !p.values.length) return null
  return <div><div ref={ref} className="chart" /><div className="chartcaption">{p.type === 'numeric' ? 'How the values spread. Each bar shows how many rows fall in one value range. Left is the low end. Right is the high end. Click a bar to filter the rows to that range.' : p.type === 'date' ? 'How many rows fall in each month, from oldest to newest. Click a bar to filter the rows to that month.' : 'The 10 values that appear most often. Click a bar to filter the rows to that value.'}</div></div>
}

function StatItem({ k, v }: { k: string; v: React.ReactNode }) { return <div className="item"><span className="k">{k}</span><span className="v">{v}</span></div> }

function insightFor(p: Profile): string {
  const bits: string[] = []
  if (p.type === 'missing') return 'Every row is empty in this column — consider dropping it.'
  if (p.type === 'constant') return `Same value ("${p.example}") in all ${p.total.toLocaleString()} rows — this column does not distinguish rows.`
  if (p.missingPct > 20) bits.push(`${p.missingPct}% missing — check whether blanks mean "unknown" before filling.`)
  if (p.type === 'numeric' && p.outlierCount !== undefined && p.outlierCount > 0) bits.push(`${p.outlierCount} possible outlier(s) beyond 1.5×IQR (${p.outlierPct}% of values).`)
  if (p.type === 'numeric' && p.skew !== undefined) bits.push(p.skew > 1 ? 'Strongly right-skewed: a few large values pull the mean up (mean > median).' : p.skew < -1 ? 'Strongly left-skewed: a few small values pull the mean down (mean < median).' : p.skew > 0.4 ? 'Mildly right-skewed.' : p.skew < -0.4 ? 'Mildly left-skewed.' : 'Roughly symmetric around the centre.')
  if (p.uniquePct !== undefined && p.uniquePct > 95 && p.count > 20 && p.type !== 'numeric') bits.push('Almost every value is unique — this looks like an ID, not a category.')
  if (p.mode && p.modePct !== undefined && p.modePct > 50 && p.type !== 'numeric') bits.push(`"${short(p.mode, 24)}" alone is ${p.modePct}% of values.`)
  return bits.length ? bits.join(' ') : 'No obvious problems detected.';
}

function ColumnCard({ p, theme, onPick }: { p: Profile; theme: Theme; onPick?: (p: Profile, i: number) => void }) {
  const fillClass = p.completenessPct >= 95 ? 'fill-good' : p.completenessPct >= 70 ? 'fill-warn' : 'fill-bad'
  const maxTop = Math.max(1, ...p.top.map(t => t.count))
  return (
    <article className="card">
      <div className="cardhead"><h4 title={p.col}>{p.col}</h4><span className={'typebadge t-' + p.type}>{p.type}</span></div>
      <div className="completeness">
        <div className="row"><span>Completeness</span><span><b>{p.completenessPct}%</b> filled · {numFmt(p.missing)} missing</span></div>
        <div className="track"><div className={'fill ' + fillClass} style={{ width: p.completenessPct + '%' }} /></div>
      </div>
      <ol style={{ display: 'none' }} aria-hidden="true"><li>{p.col}</li></ol>
      <ColumnChart p={p} theme={theme} onPick={onPick} />
      <div className="statgrid">
        <StatItem k="Rows (non-missing)" v={numFmt(p.count) + ' / ' + numFmt(p.total)} />
        <StatItem k="Missing" v={`${numFmt(p.missing)} (${p.missingPct}%)`} />
        <StatItem k="Unique values" v={`${numFmt(p.unique)} (${p.uniquePct}%)`} />
        {p.type === 'numeric' && <>
          <StatItem k="Minimum" v={numFmt(p.min)} /><StatItem k="Maximum" v={numFmt(p.max)} />
          <StatItem k="Range" v={numFmt(p.range)} /><StatItem k="Sum" v={numFmt(p.sum)} />
          <StatItem k="Mean (average)" v={numFmt(p.mean)} /><StatItem k="Median (middle)" v={numFmt(p.median)} />
          <StatItem k="Std. deviation" v={numFmt(p.std)} /><StatItem k="Variance" v={numFmt(p.variance)} />
          <StatItem k="Q1 (25th %ile)" v={numFmt(p.q1)} /><StatItem k="Q3 (75th %ile)" v={numFmt(p.q3)} />
          <StatItem k="IQR (Q3−Q1)" v={numFmt(p.iqr)} /><StatItem k="Skewness" v={p.skew === undefined ? '—' : p.skew} />
          <StatItem k="Most frequent" v={p.mode ? `${short(p.mode, 18)} ×${numFmt(p.modeCount)}` : '—'} />
          <StatItem k="Zeros / Negatives" v={`${numFmt(p.zeroCount)} / ${numFmt(p.negativeCount)}`} />
          <StatItem k="Possible outliers" v={p.outlierCount === undefined ? '—' : `${numFmt(p.outlierCount)} (${p.outlierPct}%)`} />
        </>}
        {(p.type === 'categorical' || p.type === 'text') && <>
          <StatItem k="Most frequent" v={p.mode ? `${short(p.mode, 20)} ×${numFmt(p.modeCount)} (${p.modePct}%)` : '—'} />
          <StatItem k="Avg. text length" v={p.avgLength === undefined ? '—' : `${p.avgLength} chars`} />
          <StatItem k="Length range" v={p.minLength === undefined ? '—' : `${p.minLength}–${p.maxLength} chars`} />
          <StatItem k="Example value" v={p.example ? short(p.example, 22) : '—'} />
        </>}
        {p.type === 'date' && <>
          <StatItem k="Earliest date" v={p.minLabel || '—'} /><StatItem k="Latest date" v={p.maxLabel || '—'} />
          <StatItem k="Most frequent" v={p.mode ? `${short(p.mode, 18)} ×${numFmt(p.modeCount)}` : '—'} />
        </>}
        {p.type === 'constant' && <StatItem k="Only value" v={p.example ? short(p.example, 24) : '—'} />}
        {p.type === 'missing' && <StatItem k="Status" v="All rows missing" />}
      </div>
      {(p.type === 'categorical' || p.type === 'text') && p.top.length > 0 && (
        <div className="topvals"><h5>Top values</h5>
          {p.top.slice(0, 5).map(t => <div key={t.label} className="topval"><span className="lbl" title={t.label}>{t.label}</span><span className="track"><i style={{ width: (t.count / maxTop * 100) + '%' }} /></span><span className="n">{numFmt(t.count)} ({t.pct}%)</span></div>)}
        </div>
      )}
      <div className="insight"><span className="readinglbl">Reading</span>{insightFor(p)}</div>
    </article>
  )
}

function VirtualTable({ ds }: { ds: Dataset }) {
  const parentRef = useRef<HTMLDivElement>(null)
  const helper = useMemo(() => createColumnHelper<Row>(), [])
  const columns = useMemo(() => ds.columns.map(c => helper.accessor((r: Row) => r[c], { id: c, header: c, cell: (info: any) => fmt(info.getValue()) })), [ds])
  const table = useReactTable({ data: ds.rows, columns, getCoreRowModel: getCoreRowModel() })
  const rows = table.getRowModel().rows
  const virt = useVirtualizer({ count: rows.length, getScrollElement: () => parentRef.current, estimateSize: () => 34, overscan: 12 })
  return (
    <div><div ref={parentRef} className="tablewrap">
      <div style={{ height: virt.getTotalSize() + 38, position: 'relative', minWidth: Math.max(600, ds.columns.length * 140) }}>
        <table>
          <thead><tr>{table.getHeaderGroups()[0]?.headers.map((h: any) => <th key={h.id} style={{ minWidth: 130 }} title={String(h.column.columnDef.header)}>{flexRender(h.column.columnDef.header, h.getContext())}</th>)}</tr></thead>
          <tbody>{virt.getVirtualItems().map(v => { const row = rows[v.index]; return <tr key={row.id} style={{ position: 'absolute', top: v.start + 38, left: 0, right: 0, display: 'flex' }}>{row.getVisibleCells().map((cell: any) => <td key={cell.id} style={{ minWidth: 130, flex: '1 0 auto' }} title={fmt(cell.getValue())}>{flexRender(cell.column.columnDef.cell, cell.getContext())}</td>)}</tr> })}</tbody>
        </table>
      </div>
    </div><p className="muted" style={{ marginTop: 6 }}>{ds.rows.length === 0 ? 'No rows match this filter.' : 'The table draws only the rows on screen, so scrolling stays smooth on large files.'} {numFmt(ds.rows.length)} rows total.</p></div>
  )
}

export default function App() {
  const [theme, setTheme] = useState<Theme>(() => (localStorage.getItem('exploredata-theme') as Theme) || 'dark')
  useEffect(() => { document.documentElement.setAttribute('data-theme', theme); localStorage.setItem('exploredata-theme', theme) }, [theme])
  const [datasets, setDatasets] = useState<Dataset[]>([])
  const [undoStack, setUndoStack] = useState<Dataset[][]>([])
  const [redoStack, setRedoStack] = useState<Dataset[][]>([])
  const pushHistoryState = useCallback((prev: Dataset[]) => { setUndoStack(u => [...u.slice(-49), prev]); setRedoStack([]) }, [])
  const canUndo = undoStack.length > 0, canRedo = redoStack.length > 0
  const doUndo = useCallback(() => { if (!undoStack.length) return; const prev = undoStack[undoStack.length - 1]; setUndoStack(undoStack.slice(0, -1)); setRedoStack(r => [...r, datasets]); setDatasets(prev); setActiveId(id => prev.some(d => d.id === id) ? id : (prev[0]?.id || '')); setHistory(h => ['Undo', ...h]) }, [undoStack, datasets])
  const doRedo = useCallback(() => { if (!redoStack.length) return; const next = redoStack[redoStack.length - 1]; setRedoStack(redoStack.slice(0, -1)); setUndoStack(u => [...u, datasets]); setDatasets(next); setActiveId(id => next.some(d => d.id === id) ? id : (next[0]?.id || '')); setHistory(h => ['Redo', ...h]) }, [redoStack, datasets])
  const [activeId, setActiveId] = useState('')
  const [tab, setTab] = useState<'overview'|'explore'|'preview'|'viz'|'analysis'|'econ'|'clean'|'combine'|'contact' | 'insights'>('overview')
  const tabsRef = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const box = tabsRef.current
    const el = box?.querySelector('.tab.active') as HTMLElement | null
    if (!box || !el) return
    const b = box.getBoundingClientRect(), r = el.getBoundingClientRect()
    if (r.left < b.left) box.scrollTo({ left: Math.max(0, box.scrollLeft + (r.left - b.left) - 8), behavior: 'smooth' })
    else if (r.right > b.right) box.scrollTo({ left: box.scrollLeft + (r.right - b.right) + 8, behavior: 'smooth' })
  }, [tab])
  const [search, setSearch] = useState('')
  const [history, setHistory] = useState<string[]>(['No datasets loaded — drop a CSV anywhere on this page'])
  const [leftId, setLeftId] = useState(''); const [rightId, setRightId] = useState('')
  const [leftKey, setLeftKey] = useState(''); const [rightKey, setRightKey] = useState('')
  const [joinType, setJoinType] = useState('left')
  const [duckStatus, setDuckStatus] = useState('DuckDB-Wasm not run yet')
  const [duckBusy, setDuckBusy] = useState(false)
  const [dragging, setDragging] = useState(false)
  const [error, setError] = useState('')
  const [loaded, setLoaded] = useState(false)
  const [saveMsg, setSaveMsg] = useState('')
  const [storageInfo, setStorageInfo] = useState<{ granted: boolean; usageMb: number | null; quotaMb: number | null } | null>(null)
  const [rowFilter, setRowFilter] = useState<RowFilter | null>(null)
  const fileRef = useRef<HTMLInputElement>(null)
  const active = datasets.find(d => d.id === activeId) || datasets[0]
  const left = datasets.find(d => d.id === leftId) || datasets[0]
  const right = datasets.find(d => d.id === rightId) || datasets[1] || datasets[0]
  const diag = useMemo(() => (left && right && leftKey && rightKey && left.columns.includes(leftKey) && right.columns.includes(rightKey)) ? keyDiagnostics(left, right, leftKey, rightKey, joinType) : null, [left, right, leftKey, rightKey, joinType])
  const pickKey = (d?: Dataset) => d ? (d.columns.find(c => /country|^id$|code/i.test(c)) || d.columns[0] || '') : ''
  const pickBar = useCallback((p: Profile, i: number) => { const f = filterFromBar(p, i); if (f) setRowFilter(f) }, [])
  useEffect(() => { setRowFilter(null) }, [activeId])
  useEffect(() => { if (activeId && !datasets.some(d => d.id === activeId)) return }, [activeId, datasets])
  const rowFiltered = useMemo(() => active && rowFilter ? { ...active, rows: applyFilter(active.rows, rowFilter) } : active, [active, rowFilter])
  useEffect(() => {
    if (!activeId && datasets[0]) setActiveId(datasets[0].id)
    if (!leftId && datasets[0]) { setLeftId(datasets[0].id); setLeftKey(pickKey(datasets[0])) }
    if (!rightId && datasets[1]) { setRightId(datasets[1].id); setRightKey(pickKey(datasets[1])) }
  }, [datasets])

  useEffect(() => { void reinforceStorage().then(setStorageInfo).catch(() => {}) }, [])

  // Restore the last session, so a refresh does not lose imported datasets.
  useEffect(() => {
    loadState().then(s => {
      if (s && s.datasets.length) {
        setDatasets(s.datasets)
        setActiveId(s.activeId || s.datasets[0].id)
        setLeftId(s.datasets[0].id); setLeftKey(pickKey(s.datasets[0]))
        if (s.datasets[1]) { setRightId(s.datasets[1].id); setRightKey(pickKey(s.datasets[1])) }
        if (s.history?.length) setHistory(s.history.map(x => cleanText(x)).filter(x => !x.startsWith('No datasets loaded')))
        if (s.tab && VALID_TABS.includes(s.tab)) setTab(s.tab as typeof tab)
      }
      setLoaded(true)
    })
  }, [])

  // Save the session after each change, so the next refresh shows the same data.
  useEffect(() => {
    if (!loaded) return
    const t = setTimeout(() => {
      // No data open: remove the saved copy instead of storing an empty one.
      if (!datasets.length) { void clearState(); setSaveMsg(''); return }
      saveState({ datasets, activeId, history, tab }).then(err => setSaveMsg(err || ''))
    }, 400)
    return () => clearTimeout(t)
  }, [loaded, datasets, activeId, history, tab])

  // Save again when the tab is hidden or the page is closed, so the very
  // last change is not lost even if the browser kills the page first.
  useEffect(() => {
    if (!loaded) return
    const flush = () => { if (datasets.length) void saveState({ datasets, activeId, history, tab }) }
    const onVis = () => { if (document.visibilityState === 'hidden') flush() }
    window.addEventListener('beforeunload', flush)
    document.addEventListener('visibilitychange', onVis)
    return () => { window.removeEventListener('beforeunload', flush); document.removeEventListener('visibilitychange', onVis) }
  }, [loaded, datasets, activeId, history, tab])

  const addFiles = useCallback((list: FileList | File[] | null) => {
    if (!list || !(list as any).length) { setError('No files received - try again or use the import button.'); return }
    setError('')
    Array.from(list as ArrayLike<File>).forEach(async file => {
      const lower = file.name.toLowerCase()
      const isText = lower.endsWith('.csv') || lower.endsWith('.tsv') || lower.endsWith('.txt')
      const isJson = lower.endsWith('.json')
      try {
        let created: Dataset[] = []
        if (isText) {
          const Papa = (await import('papaparse')).default
          created = await new Promise<Dataset[]>((resolve, reject) => {
            Papa.parse(file, { header: true, skipEmptyLines: true,
              complete: (res: any) => {
                const fields: string[] = (res.meta.fields || []).filter(Boolean)
                const rows = ((res.data as Row[]) || []).map(r => Object.fromEntries(Object.entries(r).map(([k, v]) => [k, (v === '' || v === undefined) ? null : v])))
                const columns = fields.length ? fields : Object.keys(rows[0] ?? {})
                if (!rows.length || !columns.length) { reject(new Error('parsed but has no data rows - check the header row')); return }
                resolve([{ id: uid(), name: file.name.replace(/\.(csv|tsv|txt)$/i, ''), source: file.name, rows, columns, version: 1 }])
              },
              error: (e: any) => reject(e) })
          })
        } else if (isJson) {
          const parsed = JSON.parse(await file.text())
          if (parsed === null || typeof parsed !== 'object') throw new Error('JSON must be an object or an array of objects')
          const arr: Row[] = Array.isArray(parsed) ? parsed : [parsed]
          if (!arr.length) throw new Error('file is empty')
          if (!arr.every(r => r && typeof r === 'object' && !Array.isArray(r))) throw new Error('every JSON row must be an object (key: value pairs)')
          const columns = [...new Set(arr.flatMap(r => Object.keys(r)))]
          created = [{ id: uid(), name: file.name.replace(/\.json$/i, ''), source: file.name, rows: arr, columns, version: 1 }]
        } else {
          created = await importFile(file)
        }
        const usable = created.filter(d => d.rows.length && d.columns.length)
        if (!usable.length) throw new Error(file.name + ' parsed but contained no usable rows/columns.')
        const last = usable[usable.length - 1]
        setActiveId(last.id)
        setDatasets(prev => [...prev, ...usable])
        const summary = usable.length > 1
          ? 'Imported ' + file.name + ': ' + usable.length + ' sheets, ' + usable.reduce((a, d) => a + d.rows.length, 0).toLocaleString() + ' rows in total'
          : 'Imported ' + usable[0].source + ': ' + usable[0].rows.length.toLocaleString() + ' rows x ' + usable[0].columns.length + ' columns'
        setHistory(h => [summary, ...h.filter(x => !x.startsWith('No datasets loaded'))])
      } catch (e: any) {
        setError('Could not import ' + file.name + ': ' + (e && e.message ? e.message : e))
      }
    })
  }, [])

  useEffect(() => {
    const hasFiles = (e: DragEvent) => !!(e.dataTransfer && Array.from(e.dataTransfer.types || []).includes('Files'))
    const onDragEnter = (e: DragEvent) => { if (hasFiles(e)) { e.preventDefault(); setDragging(true) } }
    const onDragOver = (e: DragEvent) => { if (hasFiles(e)) e.preventDefault() }
    const onDragLeave = (e: DragEvent) => { if (e.relatedTarget === null) setDragging(false) }
    const onDrop = (e: DragEvent) => { e.preventDefault(); setDragging(false); if (e.dataTransfer?.files?.length) addFiles(e.dataTransfer.files); else setError('Drop did not include files. Drag the file itself from File Explorer onto this window.') }
    window.addEventListener('dragenter', onDragEnter); window.addEventListener('dragover', onDragOver); window.addEventListener('dragleave', onDragLeave); window.addEventListener('drop', onDrop)
    return () => { window.removeEventListener('dragenter', onDragEnter); window.removeEventListener('dragover', onDragOver); window.removeEventListener('dragleave', onDragLeave); window.removeEventListener('drop', onDrop) }
  }, [addFiles])

  useEffect(() => { const h = (e: KeyboardEvent) => { const tag = (e.target as HTMLElement)?.tagName; if(tag==='INPUT'||tag==='TEXTAREA'||tag==='SELECT') return; if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='z'){ e.preventDefault(); e.shiftKey?doRedo():doUndo() } if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='y'){ e.preventDefault(); doRedo() } }; window.addEventListener('keydown', h); return () => window.removeEventListener('keydown', h) }, [doUndo, doRedo])
  const profiles = useMemo(() => active ? active.columns.filter(c => c.toLowerCase().includes(search.toLowerCase())).map(c => profile(active, c)) : [], [active, search])

  async function clearSession() {
    if (!confirm('Remove the saved session? The datasets open in this page are also cleared.')) return
    const ok = await clearState()
    if (!ok) { setSaveMsg('Could not clear the saved session. The browser blocked storage.'); return }
    setDatasets([]); setActiveId(''); setLeftId(''); setRightId(''); setLeftKey(''); setRightKey('')
    setUndoStack([]); setRedoStack([]); setRowFilter(null); setTab('overview')
    setHistory(['No datasets loaded — drop a CSV anywhere on this page'])
    setSaveMsg('')
  }

  function removeDataset(ds: Dataset) {
  if (!window.confirm(`Remove "${ds.name}" from this project? You can bring it back with Undo (Ctrl+Z).`)) return
  pushHistoryState(datasets)
  const next = datasets.filter(d => d.id !== ds.id)
  setDatasets(next)
  if (ds.id === activeId) setActiveId(next[0]?.id || '')
  if (leftId === ds.id) { setLeftId(next[0]?.id || ''); setLeftKey(pickKey(next[0])) }
  if (rightId === ds.id) { setRightId(next[1]?.id || next[0]?.id || ''); setRightKey(pickKey(next[1] || next[0])) }
  setHistory(h => [`Removed ${ds.name} from the project`, ...h])
  if (next.length === 0) setTab('overview')
}

  function loadSample() {
    const samples = sampleDatasets()
    setDatasets(prev => [...prev, ...samples])
    setActiveId(samples[0].id)
    setLeftId(samples[0].id); setLeftKey(pickKey(samples[0]))
    if (samples[1]) { setRightId(samples[1].id); setRightKey(pickKey(samples[1])) }
    setHistory(h => ['Loaded sample data: GDP_sample, Population_sample, Energy_sample (try Insights, then Join on Country + Year)', ...h.filter(x => !x.startsWith('No datasets loaded'))])
    setTab('insights')
  }
  function appendDatasets() {
    if (!left || !right) return
    const mapB: Record<string, string> = {}
    right.columns.forEach(c => { mapB[c] = c })
    const res = appendRows(left, right, mapB)
    const ds: Dataset = { id: uid(), name: (left.name + '_append_' + right.name).slice(0, 48), source: 'append (stack) of ' + left.name + ' + ' + right.name, rows: res.rows, columns: res.columns, version: 1 }
    pushHistoryState(datasets)
    setDatasets(prev => [...prev, ds]); setActiveId(ds.id); setTab('explore')
    setHistory(h => ['Appended (stacked) '+left.name+' + '+right.name+' with _source column → '+res.rows.length.toLocaleString()+' rows', ...h])
    setDuckStatus('Appended '+left.name+' and '+right.name+' into '+ds.name+'. Columns only on one side become blank; _source says where each row came from.')
  }
function bump(ds: Dataset, rows: Row[], label: string) { pushHistoryState(datasets); const u = { ...ds, rows, columns: rows.length? [...new Set(rows.flatMap(r=>Object.keys(r)))] : ds.columns, version: ds.version + 1 }; setDatasets(prev => prev.map(d => d.id === ds.id ? u : d)); setHistory(h => [`${label} (v${ds.version} → v${u.version})`, ...h]) }



  async function previewDuckDB() {
    if (!left || !right || !leftKey || !rightKey) { setDuckStatus('Pick two datasets and keys first.'); return }
    setDuckBusy(true); setDuckStatus('Starting DuckDB-Wasm in your browser…')
    try {
      const rows = await duckJoin(left.name.replace(/\W/g, '_'), left.rows, right.name.replace(/\W/g, '_'), right.rows, leftKey, rightKey, joinType, left.columns, right.columns)
      const cols = rows.length ? Object.keys(rows[0]) : [...left.columns, ...right.columns]
      const cut = rows.length >= JOIN_ROW_CAP
      const ds: Dataset = { id: uid(), name: `${left.name}_${joinType}_join_${right.name}`.slice(0, 48), source: 'DuckDB-Wasm ' + joinType + ' join', rows, columns: cols, version: 1 }
      pushHistoryState(datasets)
      setDatasets(prev => [...prev, ds]); setActiveId(ds.id); setTab('explore')
      setDuckStatus(`DuckDB-Wasm ${joinType} join finished: ${rows.length.toLocaleString()} rows — result is now the active dataset (Explore tab).` + (cut ? ` WARNING: the result stopped at the ${JOIN_ROW_CAP.toLocaleString()}-row cap. It is incomplete. Filter or clean the inputs, then join again.` : ''))
      setHistory(h => [`DuckDB-Wasm ${joinType} join: ${left.name} × ${right.name} on ${leftKey} = ${rightKey} → ${rows.length} rows${cut ? ' (CUT AT ROW CAP)' : ''}`, ...h])
    } catch (e: any) { setDuckStatus('DuckDB-Wasm preview failed: ' + (e?.message || e) + '. Local JS diagnostics above still show projected fan-out.') } finally { setDuckBusy(false) }
  }
  function localJoin() {
    if (!left || !right || !leftKey || !rightKey) return
    const out = localJoinRows(left, right, leftKey, rightKey, joinType)






    const cols = [...new Set(out.flatMap(r => Object.keys(r)))]
    const ds: Dataset = { id: uid(), name: `${left.name}_${joinType}_join_${right.name}`.slice(0, 48), source: 'local JS join preview', rows: out, columns: cols, version: 1 }
    pushHistoryState(datasets)
    setDatasets(prev => [...prev, ds]); setActiveId(ds.id); setTab('explore')
    setHistory(h => [`JS ${joinType} join → ${out.length.toLocaleString()} rows (${ds.name})`, ...h]); setDuckStatus(`Local JS ${joinType} join created ${out.length.toLocaleString()} rows.`)
  }

  const dupRows = useMemo(() => active ? active.rows.length - new Set(active.rows.map(r => JSON.stringify(r))).size : 0, [active])
  // Short label for the dataset list: for multi-sheet Excel files already saved,
  // show only the sheet name (text in '') and drop the repeated file name + source.
  const dsLabel = (d: Dataset) => { const m = d.name.match(/ \((.+)\)$/); return m ? m[1] : d.name }
  const dsSrc = (d: Dataset) => (d.name.match(/ \((.+)\)$/) && d.source.startsWith(d.name.replace(/ \(.+\)$/, ''))) || d.source === d.name ? '' : d.source
  const avgMissing = profiles.length ? Math.round(profiles.reduce((a, p) => a + p.missingPct, 0) / profiles.length * 10) / 10 : 0

  return (
    <div>
      {dragging && <div className="overlay">Drop files to import</div>}
      <header className="top">
        <div><button type="button" className="brandbtn" onClick={() => setTab('overview')} aria-label="ExploreData — go to the home page" title="Go to the home page"><h1 className="logo" style={{fontSize:22,margin:0}}><BrandMark id="brand-hdr" />Explore<span>Data</span></h1></button></div>
        <span style={{ flex: 1 }} />
        <div className="topactions">
          <span className="localchip" title="Your files never leave this browser"><LockIcon /> Local only</span>
          <button className={'topnav' + (tab === 'contact' ? ' active' : '')} onClick={() => setTab('contact')} aria-label="Open the contact us page"><span className="navicon" aria-hidden="true"><TabIcon k="contact" /></span><span className="topnavlabel">Contact us</span></button>
          <button className="iconbtn" onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')} aria-label="Toggle light or dark theme" title={theme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'}>{theme === 'dark' ? <SunIcon /> : <MoonIcon />}</button>
        </div>
        <input ref={fileRef} type="file" accept={ACCEPT} multiple onChange={e => { addFiles(e.target.files); e.target.value = '' }} />
      </header>
      {error && <div style={{ margin: '12px 18px 0' }}><div className="warn" role="alert">{error} <button className="btn secondary" style={{ marginLeft: 8, padding: '4px 10px' }} onClick={() => setError('')}>Dismiss</button></div></div>}
            {saveMsg && <div style={{ margin: '12px 18px 0' }}><div className="warn" role="status"><b>Session not saved.</b> {saveMsg} Your data is still open in this page, but a refresh will lose it. <button className="btn secondary" style={{ marginLeft: 8, padding: '4px 10px' }} onClick={() => setSaveMsg('')}>Dismiss</button></div></div>}

      {!loaded ? (
        <div className="boot" role="status">Loading your data…</div>
      ) : !active && tab !== 'contact' ? (
        <div style={{ padding: '8px 24px', maxWidth: 640, margin: '0 auto' }}><div className={'empty' + (dragging ? ' drag' : '')}>
          <svg className="heroart" viewBox="0 0 320 170" role="img" aria-label="Illustration: drop a messy file in, get a clean chart out" style={{ width: '100%', maxWidth: 520, height: 'auto', margin: '0 auto', display: 'block' }}>
            <defs><linearGradient id="ha1" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#9E7EB5"/><stop offset="1" stopColor="#C4A4DA"/></linearGradient></defs>
            <rect x="20" y="42" width="105" height="96" rx="14" fill="none" stroke="#7F5D99" strokeWidth="2.5" strokeDasharray="8 6"/>
            <rect x="34" y="58" width="77" height="13" rx="6" fill="#7F5D99" opacity=".6"/>
            <rect x="34" y="80" width="55" height="13" rx="6" fill="#C4A4DA"/>
            <rect x="34" y="102" width="77" height="13" rx="6" fill="#C4A4DA"/>
            <path d="M132 88 h44 m0 0 -10 -10 m10 10 -10 10" stroke="url(#ha1)" strokeWidth="5" fill="none" strokeLinecap="round" strokeLinejoin="round"/>
            <rect x="192" y="42" width="108" height="96" rx="14" fill="none" stroke="url(#ha1)" strokeWidth="2.5"/>
            <rect x="208" y="104" width="18" height="22" rx="4" fill="#C4A4DA"/>
            <rect x="232" y="86" width="18" height="40" rx="4" fill="#9E7EB5"/>
            <rect x="256" y="66" width="18" height="60" rx="4" fill="#9E7EB5"/>
            <rect x="280" y="50" width="18" height="76" rx="4" fill="#7F5D99"/>
            <text x="72" y="160" textAnchor="middle" fontSize="12" fill="currentColor" opacity=".75">messy file</text>
            <text x="246" y="160" textAnchor="middle" fontSize="12" fill="currentColor" opacity=".75">clean chart</text>
          </svg>
          <h2 style={{ margin: '10px 0 6px' }}>Start with a file — or explore the sample data</h2>
          <p className="muted">Drop files anywhere on this page — <b>CSV · TSV · TXT · Excel · Parquet · JSON · NDJSON · XML</b> — or use the button below. The first row must be column headers. Files never leave this device. Add a second file to unlock joins.</p>
          <button className="btn" onClick={() => fileRef.current?.click()}>Choose files</button>{' '}<button className="btn secondary" onClick={loadSample}>Try sample data (3 country files)</button><p className="muted" style={{marginTop:8}}>The sample loads GDP, Population and Energy files with deliberate mess (a text Year, a duplicate row, a missing value) so you can practise Clean → Join → Insights → Export without your own file.</p>
          <p className="muted" style={{ marginTop: 14 }}>Tip: in Excel/Google Sheets use File → Save As / Download → CSV, then drop the file in.</p>
        </div></div>
      ) : active ? (
      <div className="layout">
        <aside className="panel sidepane">
          <div className="side-sec-head"><h3>Datasets in this project</h3><span className="side-count" title={datasets.length + ' dataset' + (datasets.length === 1 ? '' : 's')}>{datasets.length}</span></div>
<div className="dslist dsmini">{datasets.map(d => <div key={d.id} className="dsrow"><button className={'dsitem' + (d.id === active.id ? ' active' : '')} onClick={() => setActiveId(d.id)} aria-current={d.id === active.id} title={d.name + ' · v' + d.version + ' · ' + numFmt(d.rows.length) + ' rows · ' + d.columns.length + ' cols' + (dsSrc(d) ? ' · ' + dsSrc(d) : '')}><span className="dsname">{dsLabel(d)}</span></button><button className="dsremove" onClick={() => removeDataset(d)} title={'Remove ' + d.name + ' (Undo brings it back)'} aria-label={'Remove ' + d.name} ><svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" /></svg></button></div>)}</div>
          <button className="btn secondary side-import" onClick={() => fileRef.current?.click()}><span className="side-btn-icon" aria-hidden="true"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round"><path d="M12 16V4m0 0 4 4m-4-4L8 8" /><path d="M4 16.5V19a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-2.5" /></svg></span>Import files</button>
          <div className={'drop side-drop' + (dragging ? ' drag' : '')} onClick={() => fileRef.current?.click()} role="button" tabIndex={0} onKeyDown={e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); fileRef.current?.click() } }} aria-label="Drop files anywhere, or click to choose files">
            <span className="drop-icon" aria-hidden="true"><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M12 15.5V5m0 0 3.8 3.8M12 5 8.2 8.8" /><path d="M4.5 15.5V18a2.5 2.5 0 0 0 2.5 2.5h10A2.5 2.5 0 0 0 19.5 18v-2.5" /></svg></span>
            <span className="drop-title">Drop files to import</span>
            <span className="drop-sub">or <b>click to browse</b></span>
          </div>
          <section className="clean-card" aria-label="Clean your data">
            <div className="clean-card-icon navicon" aria-hidden="true"><TabIcon k="clean" /></div>
            <div className="clean-card-body">
              <h3>Clean your data</h3>
              <p>Preview every fix before and after. Nothing changes until you press <b>Apply</b>.</p>
            </div>
            <button className="clean-card-btn" onClick={() => setTab('clean')}>Open Clean <span aria-hidden="true">→</span></button>
          </section>

          <div className="sidehead"><h3>History</h3><div className="sidelinks"><button className="linkbtn" onClick={doUndo} disabled={!canUndo}><svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M8 5 4 9l4 4" /><path d="M4 9h9a6 6 0 0 1 0 12h-3" /></svg> Undo</button><button className="linkbtn" onClick={doRedo} disabled={!canRedo}>Redo <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="m16 5 4 4-4 4" /><path d="M20 9h-9a6 6 0 0 0 0 12h3" /></svg></button></div></div>
          {history.length ? <ol className="hist-timeline">{history.slice(0, 8).map((h, i) => <li key={i} className={'hist-step' + (i === 0 ? ' hist-latest' : '')}><span className="hist-rail" aria-hidden="true"><span className="hist-node" /></span><span className="hist-card"><span className="hist-eyebrow">{i === 0 ? 'Latest step' : 'Step ' + (history.length - i)}</span><span className="hist-text">{cleanText(h)}</span></span></li>)}</ol> : <p className="hist-empty">No changes yet — your steps will appear here, newest first.</p>}
          <div className="savecard">
            <div className="savecard-row">
              <span className="save-dot" aria-hidden="true" />
              <span className="save-title">Saved in this browser</span>
              {storageInfo && storageInfo.usageMb !== null && <span className="save-amount">{storageInfo.usageMb} MB used</span>}
            </div>
            {storageInfo && storageInfo.usageMb !== null && <p className="save-note">{storageInfo.granted ? 'Protected from automatic clearing.' : 'Your data stays on this device.'}</p>}
            <button className="linkbtn save-clear" onClick={clearSession} title="Remove the copy saved in this browser">Clear saved session</button>
          </div>
        </aside>
        <main style={{ minWidth: 0 }}>
          <div className="hero-band" style={{position:'relative',overflow:'hidden'}}><svg viewBox="0 0 300 90" aria-hidden="true" style={{position:'absolute',right:14,bottom:0,height:84,opacity:.45}}><rect x="10" y="52" width="22" height="30" rx="4" fill="#C4A4DA"/><rect x="42" y="36" width="22" height="46" rx="4" fill="#9E7EB5"/><rect x="74" y="20" width="22" height="62" rx="4" fill="#9E7EB5"/><rect x="106" y="8" width="22" height="74" rx="4" fill="#7F5D99"/><path d="M150 70 C180 30 210 60 240 32 S285 18 292 14" stroke="#fff" strokeWidth="3" fill="none" strokeLinecap="round" opacity=".8"/></svg><h2 style={{position:'relative'}}>{active.name}</h2><p>{numFmt(active.rows.length)} rows × {active.columns.length} columns — clean it first, then chart it. Everything stays on this device; nothing is uploaded.</p></div><div className="stats">
            <div className="stat"><b>{active.name} · v{active.version}</b><span>{numFmt(active.rows.length)} rows × {active.columns.length} columns</span></div>
            <div className="stat"><b>{profiles.filter(p => p.type === 'numeric').length}</b><span>numeric columns detected</span></div>
            <div className="stat"><b>{avgMissing}%</b><span>average missing values</span></div>
            <div className="stat"><b>{numFmt(dupRows)}</b><span>exact duplicate rows</span></div>
          </div>
          <div className="tabs" role="tablist" aria-label="Workspace" ref={tabsRef}>
            {([['overview','Start'],['explore','Explore'],['preview','Rows'],['viz','Charts'],['insights','Insights'],['analysis','Analyse'],['econ','Tests'],['clean','Clean'],['combine','Join']] as const).map(([k,label]) => (
              <button key={k} role="tab" aria-selected={tab === k} className={'tab' + (tab === k ? ' active' : '')} onClick={() => setTab(k)}><span className="navicon" aria-hidden="true"><TabIcon k={k} /></span><span className="navlabel">{label}</span></button>
            ))}
          </div>
          {rowFilter && active && <div className="filterbar"><span><b>Filter:</b> {rowFilter.col} = {rowFilter.label}</span><span className="chip">{numFmt(rowFiltered ? rowFiltered.rows.length : 0)} of {numFmt(active.rows.length)} rows</span><button className="btn secondary" onClick={() => setRowFilter(null)}>Clear filter</button></div>}
          {tab === 'explore' && <>
            <section className="panel"><h3>Data preview — {active.name}</h3><p className="muted" style={{ marginTop: 0 }}>Scroll to see all rows. Hover over a cell to read its full value.</p><VirtualTable ds={rowFiltered || active} /></section>
            <div className="panel panelspaced" style={{marginTop:12}}><h3>Download this data</h3><p className="muted" style={{margin:0}}>Save the active file ({fmt(active.name)} v{active.version}) in your preferred format. Charts can be downloaded as pictures from the Charts tab.</p><div className="dlrow"><button className="btn" onClick={() => downloadCSV(active.name + '_v' + active.version, active.rows, active.columns)}>Download as CSV</button><button className="btn secondary" onClick={() => downloadXLSX(active.name + '_v' + active.version, active.rows, active.columns).catch(e => setError('Excel export failed: ' + (e?.message || e)))}>Download as Excel (.xlsx)</button><button className="btn secondary" onClick={() => downloadParquet(active.name + '_v' + active.version, active.rows, active.columns).catch(e => setError('Parquet export failed: ' + (e?.message || e)))}>Download as Parquet</button><button className="btn secondary" onClick={() => downloadJSON(active.name + '_v' + active.version, active.rows, active.columns)}>Download as JSON</button><button className="btn secondary" onClick={() => downloadTSV(active.name + '_v' + active.version, active.rows, active.columns)}>Download as TSV</button><button className="btn secondary" onClick={() => downloadDictionary(active)}>Data dictionary (CSV)</button><button className="btn secondary" onClick={() => downloadReport(active, history)}>Project report (.md)</button><button className="btn secondary" onClick={() => downloadPythonScript(active, history)}>Reproduce script (.py)</button></div><p className="muted" style={{marginTop:8}}>Charts: use the “Download this chart (PNG)” link under any chart to save that exact chart. The dictionary documents every column; the report lists columns + history; the Python script replays your steps in pandas.</p></div><div className="colsearch"><input type="search" placeholder="Search columns (e.g. year, price)…" value={search} onChange={e => setSearch(e.target.value)} aria-label="Search columns" /></div>
            <h3 style={{ margin: '16px 0 0' }}>Column guide — descriptive statistics for every column</h3>
            <p className="muted" style={{ marginTop: 4 }}>Each card shows the numbers for one column. The chart title says what the chart shows. The axes have labels. The <b>Reading</b> line at the bottom explains the numbers in plain words.</p>
            <div className="gallery">{profiles.map(p => <ColumnCard key={p.col} p={p} theme={theme} onPick={pickBar} />)}</div>
            {profiles.length === 0 && <p className="muted">No columns match “{search}”.</p>}
          </>}
          {tab === 'overview' && <Overview datasets={datasets} active={active} />}
          {tab === 'preview' && <DetailPreview ds={rowFiltered || active} />}
          {tab === 'viz' && <Suspense fallback={<p className='muted'>Loading…</p>}><VizStudio ds={active} theme={theme} onPick={setRowFilter} /></Suspense>}
          {tab === 'insights' && <Suspense fallback={<p className='muted'>Loading…</p>}><InsightsPanel ds={active} theme={theme} goTab={(t) => setTab(t as typeof tab)} /></Suspense>}
          {tab === 'analysis' && <Suspense fallback={<p className='muted'>Loading…</p>}><AnalysisPanel ds={active} theme={theme} /></Suspense>}
          {tab === 'econ' && <Suspense fallback={<p className='muted'>Loading…</p>}><EconPanel key={active.id} ds={active} theme={theme} /></Suspense>}
          {tab === 'contact' && <Suspense fallback={<p className="muted">Loading…</p>}><Contact datasets={datasets} /></Suspense>}
          {tab === 'clean' && <Suspense fallback={<p className='muted'>Loading…</p>}><CleanPanel ds={active} onApply={(rows,label)=>bump(active, rows, label)} /></Suspense>}
          {tab === 'combine' && (
            <section className="panel"><h3>Join builder — check the match before you commit</h3>
              <p className="muted">Pick a left and right dataset and the key column in each. Diagnostics update instantly; DuckDB-Wasm then runs the real SQL join in your browser.</p>
              {datasets.length < 2 ? <div className="warn">You have {datasets.length} dataset{datasets.length === 1 ? '' : 's'}. Drop a second CSV / JSON file anywhere on the page to enable joining.</div> : <>
              <div className="grid2">
                <div><label>Left dataset</label><Select value={left?.id||''} onChange={v=>{setLeftId(v); setLeftKey(pickKey(datasets.find(x=>x.id===v)))}} options={datasets.map(d=>({value:d.id,label:d.name,hint:numFmt(d.rows.length)+' rows'}))} ariaLabel="Left dataset" placeholder="Choose a dataset" /><label>Left key column</label><Select value={leftKey} onChange={setLeftKey} options={(left?.columns||[]).map(c=>({value:c,label:c,badge:'key column'}))} ariaLabel="Left key column" placeholder="Choose a key column" /></div>
                <div><label>Right dataset</label><Select value={right?.id||''} onChange={v=>{setRightId(v); setRightKey(pickKey(datasets.find(x=>x.id===v)))}} options={datasets.map(d=>({value:d.id,label:d.name,hint:numFmt(d.rows.length)+' rows'}))} ariaLabel="Right dataset" placeholder="Choose a dataset" /><label>Right key column</label><Select value={rightKey} onChange={setRightKey} options={(right?.columns||[]).map(c=>({value:c,label:c,badge:'key column'}))} ariaLabel="Right key column" placeholder="Choose a key column" /></div>
              </div>
              <label>Join type</label><Select value={joinType} onChange={setJoinType} style={{maxWidth:320}} options={[{value:'inner',label:'Inner — only matching rows',hint:'Intersection (most common)'},{value:'left',label:'Left — keep all left rows',hint:'Unmatched left rows get blanks'},{value:'right',label:'Right — keep all right rows'},{value:'full',label:'Full outer — keep everything',hint:'Union of both sides'}]} ariaLabel="Join type" />
              {diag && <><div className="diag">
                <div><b>{numFmt(diag.projectedRows)}</b><span>projected output rows</span></div><div><b>{numFmt(diag.matchedLeft)} / {numFmt(diag.leftRows)}</b><span>left rows matched</span></div>                <div><b>{numFmt(diag.unmatchedLeft)}</b><span>left rows unmatched</span></div><div><b>{numFmt(diag.unmatchedRight)}</b><span>right rows unmatched</span></div>
                <div><b>{diag.dupKeysLeft} / {diag.dupKeysRight}</b><span>duplicate keys (left / right)</span></div><div><b>{diag.fanOut}×</b><span>matches per matched left row (1× = no fan-out)</span></div><div><b>{leftKey} = {rightKey}</b><span>keys being matched</span></div>
              </div>
              {(diag.dupKeysLeft > 0 || diag.dupKeysRight > 0 || diag.fanOut > 1) ? <div className="warn">Duplicate keys detected — joined rows can multiply (fan-out {diag.fanOut}×). Remove duplicate key rows before committing.</div> : <div className="ok">No duplicate-key fan-out on these keys.</div>}{(() => { const w = joinPreflight(left, right, leftKey, rightKey); return w.length ? <div style={{marginTop:10}}>{w.map((x,i) => <div key={i} className={x.level === 'warn' ? 'warn' : 'ok'} style={{marginBottom:6}}>{x.text}</div>)}</div> : null })()}</>}
              <div style={{ display: 'flex', gap: 10, marginTop: 16, flexWrap: 'wrap' }}>
                <button className="btn secondary" onClick={localJoin}>Preview join (instant)</button>
                <button className="btn" disabled={duckBusy} onClick={previewDuckDB}>{duckBusy ? 'Running DuckDB-Wasm…' : 'Run join in DuckDB-Wasm (SQL)'}</button>
                <button className="btn secondary" onClick={() => downloadCSV(active.name + '_v' + active.version, active.rows, active.columns)}>Download active dataset as CSV</button><button className="btn secondary" onClick={appendDatasets}>Append (stack) left + right below</button>
              </div><p className="muted" style={{ marginTop: 12 }}>{duckStatus}</p></>}
            </section>
          )}
        </main>
      </div>
      ) : (
        <div style={{ padding: 24, maxWidth: 1080, margin: '0 auto' }}>
          <Suspense fallback={<p className="muted">Loading…</p>}><Contact datasets={datasets} /></Suspense>
        </div>
      )}
      <footer className="foot"><div className="footgrid">
        <div className="footbrand"><div className="logo" style={{fontSize:20}}><BrandMark id="brand-ftr" />Explore<span>Data</span></div><p>Turn messy files into one clean, trustworthy dataset — right in your browser. Nothing is uploaded, nothing leaves your device.</p><p className="footnote">CSV · Excel · Parquet · JSON · NDJSON · XML</p></div>
        <div><h4><span className="footdot" aria-hidden="true"></span>What you can do</h4><ul><li>Import CSV, Excel, Parquet, JSON, NDJSON and XML</li><li>See profiles, distributions and charts for every column</li><li>Analyse relations, trends and filters with suggested next steps</li><li>Clean, fill empty cells, and fix text safely — with previews</li><li>Join or stack two files with a preview first</li><li>Download data (CSV/XLSX/Parquet/JSON), a report, and chart PNGs</li></ul></div>
        <div><h4><span className="footdot" aria-hidden="true"></span>Handy shortcuts</h4><ul><li><b>Drop files</b> anywhere to import them</li><li><kbd>Ctrl</kbd>+<kbd>Z</kbd> Undo &nbsp;·&nbsp; <kbd>Ctrl</kbd>+<kbd>Y</kbd> Redo</li><li>Sun/moon (top right) toggles light / dark</li><li>Your work auto-saves in this browser</li></ul></div>
      </div><div className="footbase"><span>ExploreData — local-first, no-code data workbench</span><span>Your files stay on this device</span></div></footer>
    </div>
  )
}