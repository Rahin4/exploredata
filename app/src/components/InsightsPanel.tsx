import { useMemo, useState } from 'react'
import { ChartBox, Callout, baseOpts, palette } from './charts'
import { profile, numFmt, type Dataset, type Profile } from '../lib/data'
import { toNum } from '../lib/stats'
import { pairRelations, trendSeries, distributionInsight, suggestedActions, filterAdvice, strengthLabel } from '../lib/insights'
import Select from './Select'
type Theme = 'light' | 'dark'

export default function InsightsPanel({ ds, theme, goTab }: { ds: Dataset; theme: Theme; goTab: (t: string) => void }) {
  const profs = useMemo(() => ds.columns.map(c => profile(ds, c)), [ds])
  const numericCols = profs.filter(p => p.type === 'numeric').map(p => p.col)
  const dateCols = profs.filter(p => p.type === 'date').map(p => p.col)
  const [distCol, setDistCol] = useState(ds.columns[0] || '')
  const [relA, setRelA] = useState(numericCols[0] || '')
  const [relB, setRelB] = useState(numericCols[1] || numericCols[0] || '')
  const [trendX, setTrendX] = useState(dateCols[0] || numericCols[0] || '')
  const [trendY, setTrendY] = useState(numericCols[0] || '')
  const [fCol, setFCol] = useState(ds.columns[0] || '')
  const [fOp, setFOp] = useState('=')
  const [fVal, setFVal] = useState('')
  const distP: Profile | undefined = profs.find(p => p.col === distCol) || profs[0]
  const dist = distP ? distributionInsight(distP) : null
  const relations = useMemo(() => pairRelations(ds.rows, numericCols), [ds, numericCols])
  const trendP = profs.find(p => p.col === trendX)
  const trend = trendX && trendY ? trendSeries(ds.rows, trendX, trendY, trendP?.type === 'date' ? 'date' : 'numeric') : null
  const actions = useMemo(() => suggestedActions(ds, profs), [ds, profs])
  const filtered = useMemo(() => {
    if (!fCol || !fVal) return ds.rows
    return ds.rows.filter(r => {
      const v = r[fCol]
      const a = toNum(v), b = Number(fVal)
      if (a !== null && !isNaN(b) && fOp !== 'contains') {
        if (fOp === '>=') return a >= b; if (fOp === '<=') return a <= b; if (fOp === '>') return a > b; if (fOp === '<') return a < b; if (fOp === '=') return a === b; if (fOp === '!=') return a !== b
      }
      const s = String(v ?? '')
      if (fOp === 'contains') return s.toLowerCase().includes(fVal.toLowerCase())
      if (fOp === '=') return s === fVal
      if (fOp === '!=') return s !== fVal
      return false
    })
  }, [ds, fCol, fOp, fVal])
  const fProfile = profs.find(p => p.col === fCol)
  const b = baseOpts(theme); const pal = palette()
  function scatterOption() {
    const pts: [number, number][] = []
    ds.rows.forEach(r => { const x = toNum(r[relA]), y = toNum(r[relB]); if (x !== null && y !== null) pts.push([x, y]) })
    return { ...b, color: pal, tooltip: { trigger: 'item', formatter: (p: any) => relA + ': ' + p.value[0] + '\n' + relB + ': ' + p.value[1] }, grid: { left: 14, right: 22, top: 30, bottom: 8, containLabel: true }, legend: { textStyle: { color: b.axis }, top: 0 }, xAxis: { type: 'value', name: relA, nameTextStyle: { color: b.axis }, axisLabel: { color: b.axis }, splitLine: { lineStyle: { color: b.grid } } }, yAxis: { type: 'value', name: relB, nameTextStyle: { color: b.axis }, axisLabel: { color: b.axis }, splitLine: { lineStyle: { color: b.grid } } }, series: [{ name: relB, type: 'scatter', data: pts.slice(0, 4000), symbolSize: 7, itemStyle: { color: pal[1], opacity: 0.75 } }] }
  }
  function trendOption() {
    if (!trend || !trend.points.length) return { ...b, series: [] }
    const xs = trend.points.map(p => p.label)
    return { ...b, color: pal, tooltip: { trigger: 'axis', axisPointer: { type: 'shadow' } }, grid: { left: 10, right: 16, top: 28, bottom: 8, containLabel: true }, xAxis: { type: 'category', data: xs, axisLabel: { color: b.axis, rotate: xs.length > 8 ? 28 : 0, fontSize: 13, fontWeight: 600 }, axisLine: { lineStyle: { color: b.grid } } }, yAxis: { type: 'value', name: 'mean ' + trendY, nameTextStyle: { color: b.axis }, axisLabel: { color: b.axis }, splitLine: { lineStyle: { color: b.grid } } }, series: [{ name: trendY, type: 'line', smooth: true, data: trend.points.map(p => p.y), symbol: 'circle', symbolSize: 7, lineStyle: { width: 3 }, label: { show: trend.points.length <= 14, position: 'top', color: b.axis, fontSize: 13, fontWeight: 600 } }] }
  }
  function distOption() {
    if (!distP) return { ...b, series: [] }
    return { ...b, color: pal, tooltip: { trigger: 'axis', axisPointer: { type: 'shadow' } }, grid: { left: 10, right: 16, top: 28, bottom: 8, containLabel: true }, xAxis: { type: 'category', data: distP.binLabels, axisLabel: { color: b.axis, rotate: distP.binLabels.length > 6 ? 28 : 0, fontSize: 13, fontWeight: 600 }, axisLine: { lineStyle: { color: b.grid } } }, yAxis: { type: 'value', name: 'rows', nameTextStyle: { color: b.axis }, axisLabel: { color: b.axis }, splitLine: { lineStyle: { color: b.grid } } }, series: [{ name: 'rows', type: 'bar', data: distP.values, itemStyle: { color: pal[2], borderRadius: [5, 5, 0, 0] }, label: { show: distP.values.length <= 12, position: 'top', color: b.axis, fontSize: 13, fontWeight: 600 } }] }
  }
  const relNow = relations.find(r => (r.a === relA && r.b === relB) || (r.a === relB && r.b === relA))
  const colOpts = (cols: string[]) => cols.map(c => { const pr = profs.find(x => x.col === c); return { value: c, label: c, badge: pr?.type, hint: pr ? (pr.missingPct > 0 ? pr.missingPct + '% empty' : 'all filled') : undefined } })
  const sel = (label: string, value: string, onChange: (v: string) => void, opts: string[], id: string) => (
    <div><label htmlFor={id}>{label}</label><Select id={id} value={opts.includes(value) ? value : (opts[0] || '')} onChange={onChange} options={colOpts(opts)} ariaLabel={label} placeholder="Choose a column" /></div>
  )
  const tabName = (t: string) => t === 'viz' ? 'Charts' : t === 'analysis' ? 'Analyse' : t === 'econ' ? 'Tests' : t === 'combine' ? 'Join' : t === 'clean' ? 'Clean' : 'Explore'
  return <>
    <section className="panel panelspaced">
      <h3>Insights — what should I look at, and what should I do?</h3>
      <p className="muted" style={{ marginTop: 0 }}>Answer four simple questions, one at a time. Each answer ends with a clear next step.</p>
      <div className="insightsteps">
        <div className="insightstep"><b>1 · Distribution</b><span>How is one column spread out?</span></div>
        <div className="insightstep"><b>2 · Relation</b><span>Do two columns move together?</span></div>
        <div className="insightstep"><b>3 · Trend</b><span>Is a value rising or falling over time?</span></div>
        <div className="insightstep"><b>4 · Filter</b><span>What does a slice of the data look like?</span></div>
      </div>
      {actions.length > 0 && <div className="readingcard">
        <div className="readinghead"><span className="readingtitle">Suggested actions</span><span className="dirbadge dir-flat">{actions.length} step{actions.length === 1 ? '' : 's'} · in order</span></div>
        <div className="actionlist">
          {actions.map((a, i) => <div className="actionitem" key={i}><span className="actionnum" aria-hidden="true">{i + 1}</span><span><b>{a.title}.</b> {a.why} {' '}<button className="linkbtn" onClick={() => goTab(a.tab)}>Open the {tabName(a.tab)} tab</button></span></div>)}
        </div>
      </div>}
    </section>
    <div className="analysisgrid">
      <section className="panel panelspaced">
        <h3>1 · Distribution — one column at a time</h3>
        {sel('Column', distCol, setDistCol, ds.columns, 'ins-dist')}
        {distP && <ChartBox optionKey={'dist' + distCol + ds.version} build={() => distOption()} theme={theme} height={290} caption={distP.type === 'numeric' ? 'Rows in each value range (left = low, right = high).' : distP.type === 'date' ? 'Rows per month (chronological).' : 'Rows per value (top 10).'} />}
        {dist && <div>
          <p><span className="chip">type: <b>{dist.type}</b></span><span className="chip">shape: <b>{dist.shape}</b></span></p>
          <div className="readingstats two"><div className="readingstat"><span>Centre</span><b>{dist.centre}</b></div><div className="readingstat"><span>Spread</span><b>{dist.spread}</b></div></div>
          {dist.problems.length > 0 && <Callout kind="warn" title="Watch out" style={{ margin: '8px 0' }}>{dist.problems.join(' · ')}</Callout>}
          <Callout kind="tip" title="What to do" style={{ margin: '8px 0' }}>{dist.suggestion}</Callout>
        </div>}
      </section>
      <section className="panel panelspaced">
        <h3>2 · Relation — do two columns move together?</h3>
        <div className="vizcontrols two">
          {sel('Column X (numeric)', relA, setRelA, numericCols, 'ins-ra')}
          {sel('Column Y (numeric)', relB, setRelB, numericCols, 'ins-rb')}
        </div>
        {numericCols.length >= 2 ? <ChartBox optionKey={'rel' + relA + relB + ds.version} build={() => scatterOption()} theme={theme} height={290} caption="Each dot is a row with both values. Tilted cloud = relationship; round blob = no linear link." /> : <p className="muted">This dataset has fewer than two numeric columns, so correlations cannot be computed. Cast a text column to numbers in Clean, or join another file.</p>}
        {relNow && <div className="readingcard">
          <div className="readinghead"><span className="readingtitle">Verdict</span><span className={'dirbadge ' + (Math.abs(relNow.r ?? 0) >= 0.7 ? 'dir-rising' : Math.abs(relNow.r ?? 0) >= 0.4 ? 'dir-flat' : 'dir-falling')}>{relNow.strength}</span><span className="chip">Pearson r = <b>{relNow.r ?? '—'}</b></span><span className="chip">n = {numFmt(relNow.n)} rows</span></div>
          <p className="readingtext"><b>{relA}</b> × <b>{relB}</b>{relNow.direction ? ' · ' + relNow.direction : ''}. {Math.abs(relNow.r ?? 0) >= 0.7 ? 'Strong enough to be worth modelling — but association is not causation.' : Math.abs(relNow.r ?? 0) >= 0.4 ? 'Worth a closer look in Analyse (scatter + trend line). Check whether a few extreme rows drive it.' : 'Weak link — do not build a story on this pair. Try another pairing from the list below.'}</p>
          <div className="nextstep"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M4 12h15m0 0-6-6m6 6-6 6" /></svg><span><b>Next step:</b> {Math.abs(relNow.r ?? 0) >= 0.7 ? 'Try a regression in Tests, and always look for a third column that might explain both.' : Math.abs(relNow.r ?? 0) >= 0.4 ? 'Open the Analyse tab and check the scatter for a curve or a few rows driving the link.' : 'Pick another pair from the ranked chips below — the top one is the strongest lead.'}</span></div>
        </div>}
        {relations.length > 0 && <div>
          <p className="seclabel">All numeric pairs · ranked by |r| — click one to plot it</p>
          <div className="pairchips">{relations.slice(0, 8).map(r => <button key={r.a + '|' + r.b} className="chip pairchip" onClick={() => { setRelA(r.a); setRelB(r.b) }} title="Plot this pair">{r.a} × {r.b}: r={r.r ?? '—'} ({strengthLabel(r.r).strength})</button>)}</div>
        </div>}
      </section>
    </div>
    <div className="analysisgrid">
      <section className="panel panelspaced">
        <h3>3 · Trend — rising, falling, or flat?</h3>
        <p className="muted" style={{ marginTop: 0 }}>Pick a time/order column (date or numeric) and a value column. The line shows the mean of the value for each X, in order.</p>
        <div className="vizcontrols two">
          {sel('Over time / order (X)', trendX, setTrendX, [...dateCols, ...numericCols], 'ins-tx')}
          {sel('Value (Y, numeric)', trendY, setTrendY, numericCols, 'ins-ty')}
        </div>
        {trend && trend.points.length > 0 ? <ChartBox optionKey={'trend' + trendX + trendY + ds.version} build={() => trendOption()} theme={theme} height={290} caption={'Mean ' + trendY + ' at each ' + trendX + '.'} /> : <p className="muted">Need a date or numeric X column and a numeric Y column with values.</p>}
        {trend && (() => { const pts = trend.points; if (!pts.length) return null; const first = pts[0]; const last = pts[pts.length - 1]; const arrow = trend.direction === 'rising' ? '\u2191 Rising' : trend.direction === 'falling' ? '\u2193 Falling' : trend.direction === 'flat' ? '\u2192 Flat' : ''; return <div className="readingcard">
          <div className="readinghead"><span className="readingtitle">Reading</span>{arrow && <span className={'dirbadge dir-' + trend.direction}>{arrow}</span>}</div>
          {trend.direction !== 'unclear'
            ? <p className="readingtext"><b>{trendY}</b> is <b>{trend.direction}</b> over <b>{trendX}</b> — from <b>{first.y}</b> to <b>{last.y}</b>. Straight-line fit explains <b>R² = {trend.r2 ?? '—'}</b> of the variation (n={trend.n} periods). {trend.consistency}</p>
            : <p className="readingtext">{trend.verdict}</p>}
          {pts.length > 1 && <div className="readingstats">
            <div className="readingstat"><span>First · {first.label}</span><b>{first.y}</b><small>n={first.n} rows</small></div>
            <div className="readingstat mid"><span>Change</span><b>{trend.direction !== 'unclear' && trend.changePct !== null ? (trend.changePct >= 0 ? '+' : '') + trend.changePct + '%' : '—'}</b><small>{trendX}</small></div>
            <div className="readingstat"><span>Last · {last.label}</span><b>{last.y}</b><small>n={last.n} rows</small></div>
          </div>}
        </div> })()}
      </section>
      <section className="panel panelspaced">
        <h3>4 · Filter — slice the data and read the result</h3>
        <p className="muted" style={{ marginTop: 0 }}>Keep only rows where a column matches a rule, and see immediately how much data survives — and whether the slice is still trustworthy.</p>
        <div className="mixgrid">
          <div><label htmlFor="ins-fc">Column</label><Select id="ins-fc" value={ds.columns.includes(fCol) ? fCol : (ds.columns[0] || '')} onChange={setFCol} options={colOpts(ds.columns)} ariaLabel="Filter column" placeholder="Choose a column" /></div>
          <div><label htmlFor="ins-fo">Rule</label><select className="dd-native" id="ins-fo" value={fOp} onChange={e => setFOp(e.target.value)}><option value="=">=</option><option value="!=">!=</option><option value=">=">&gt;=</option><option value="<=">&lt;=</option><option value=">">&gt;</option><option value="<">&lt;</option><option value="contains">contains</option></select></div>
          <div><label htmlFor="ins-fv">Value</label><input id="ins-fv" type="text" value={fVal} placeholder="e.g. 2020 or Oslo" onChange={e => setFVal(e.target.value)} style={{ background: 'var(--input)', color: 'var(--text)', border: '1px solid var(--border)', borderRadius: 10, padding: 9, width: '100%' }} /></div>
        </div>
        <div className="diag" style={{ marginTop: 10 }}>
          <div><b>{numFmt(filtered.length)}</b><span>rows kept</span></div>
          <div><b>{numFmt(ds.rows.length - filtered.length)}</b><span>rows excluded</span></div>
          <div><b>{ds.rows.length ? Math.round((filtered.length / ds.rows.length) * 1000) / 10 : 0}%</b><span>of the data</span></div>
        </div>
        {fProfile && (() => { const adv = filterAdvice(fCol, fProfile, filtered.length, ds.rows.length); return <Callout kind={adv.kind} style={{ margin: '10px 0' }}>{adv.text}</Callout> })()}
        <Callout kind="tip" style={{ margin: '0 0 4px' }}><span>Numbers use the <code>&gt;=</code> / <code>&lt;=</code> rules; text uses <code>=</code>, <code>!=</code> or <code>contains</code>. To keep this slice permanently, use <b>Clean → Keep only rows where</b> with the same rule (you’ll see a preview first).</span></Callout>
        <div style={{ marginTop: 8, display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          <button className="btn secondary" onClick={() => goTab('clean')}>Save this slice in Clean →</button>
          <button className="btn secondary" onClick={() => goTab('explore')}>See it in Explore →</button>
        </div>
      </section>
    </div>
  </>
}
