import { useMemo, useState } from 'react'
import { ChartBox, Callout, VerdictCard, baseOpts, palette } from './charts'
import { profile, numFmt, type Dataset } from '../lib/data'
import { isMissing } from '../lib/stats'
import { welchTTest, chiSquareTest, ols, quartiles, fmtP, pairedTTest, spearman, anova, mannWhitney, kruskalWallis, oneSampleTTest, fisherExact2x2 } from '../lib/econ'
type Theme = 'light' | 'dark'
const n3 = (x: any) => Number.isFinite(x) ? Number(Number(x).toFixed(3)) : x
const pBadge = (p: number) => ({ t: p < 0.05 ? 'Likely real difference' : 'Could be chance', c: p < 0.05 ? 'dir-rising' : 'dir-falling' })

type TestId = 'welch' | 'paired' | 'mannwhitney' | 'anova' | 'kruskal' | 'onesample' | 'chi' | 'fisher' | 'spearman' | 'ols'
const TESTS: { id: TestId; title: string; short: string; when: string; needs: string }[] = [
  { id: 'welch', title: 'Compare two group means (Welch t-test)', short: 'Do two groups differ on average?', when: 'Use this when you want to know if two groups differ on average. It does not assume equal spread.', needs: '1 group column + 1 number column' },
  { id: 'paired', title: 'Same rows, before and after (paired t-test)', short: 'Did the same rows change?', when: 'Use this when each row has two matching numbers (before/after, two visits). It checks the average change per row.', needs: '2 number columns' },
  { id: 'mannwhitney', title: 'Compare two groups by ranking (Mann-Whitney U)', short: 'Do two groups differ, without assuming shape?', when: 'Use this when numbers are skewed or have outliers. It ranks all values and compares the ranks.', needs: '1 group column + 1 number column' },
  { id: 'anova', title: 'Compare 3+ group means (ANOVA)', short: 'Do three or more groups differ?', when: 'Use this when there are 3 or more groups and you want one overall answer before pairwise checks.', needs: '1 group column + 1 number column' },
  { id: 'kruskal', title: 'Compare 3+ groups by ranking (Kruskal-Wallis)', short: 'Like ANOVA, but by ranking', when: 'Use this for 3+ groups when the data are skewed. It is the ranking version of ANOVA.', needs: '1 group column + 1 number column' },
  { id: 'onesample', title: 'Compare one average to a target (one-sample t-test)', short: 'Is the average different from a given value?', when: 'Use this when you have one number column and a target value to compare against.', needs: '1 number column + target value' },
  { id: 'chi', title: 'Are two categories linked? (chi-square test)', short: 'Are two text columns related?', when: 'Use this for two text or category columns. It compares the counts you see with the counts expected if there were no link.', needs: '2 category columns' },
  { id: 'fisher', title: 'Exact link check for 2x2 tables (Fisher exact test)', short: 'Small counts? Use the exact test', when: 'Use this for a 2-by-2 table when counts are small. Pick two category columns; each is reduced to its two most common values.', needs: '2 category columns' },
  { id: 'spearman', title: 'Rank link between two numbers (Spearman correlation)', short: 'Do numbers move together, in rank terms?', when: 'Use this when the link may be curved or data are skewed. Pearson checks a straight line; Spearman checks ranking.', needs: '2 number columns' },
  { id: 'ols', title: 'Predict a number (OLS regression)', short: 'How well do other numbers predict one number?', when: 'Use this to see how one number column moves with other number columns. Leave a box on "(none)" if you do not need it.', needs: '1 number to predict + 1-3 predictors' },
]

export default function EconPanel({ ds, theme }: { ds: Dataset; theme: Theme }) {
  const numericCols = useMemo(() => ds.columns.filter(c => profile(ds, c).type === 'numeric'), [ds])
  const catCols = useMemo(() => ds.columns.filter(c => { const t = profile(ds, c).type; return t === 'categorical' || t === 'text' }), [ds])
  const [sel, setSel] = useState<TestId>('welch')
  const [groupCol, setGroupCol] = useState(catCols[0] || ds.columns[0] || '')
  const [valueCol, setValueCol] = useState(numericCols[0] || '')
  const [pickA, setPickA] = useState('')
  const [pickB, setPickB] = useState('')
  const [chiA, setChiA] = useState(catCols[0] || ds.columns[0] || '')
  const [chiB, setChiB] = useState(catCols[1] || catCols[0] || ds.columns[0] || '')
  const [regY, setRegY] = useState(numericCols[0] || '')
  const [regX1, setRegX1] = useState(numericCols[1] || numericCols[0] || '')
  const [regX2, setRegX2] = useState('')
  const [regX3, setRegX3] = useState('')
  const [pairA, setPairA] = useState(numericCols[0] || '')
  const [pairB, setPairB] = useState(numericCols[1] || numericCols[0] || '')
  const [target, setTarget] = useState('0')

  const levels = useMemo(() => {
    const m = new Map<string, number>()
    ds.rows.forEach(r => { const k = isMissing(r[groupCol]) ? '(missing)' : String(r[groupCol]); m.set(k, (m.get(k) ?? 0) + 1) })
    return [...m.entries()].sort((a, b) => b[1] - a[1]).slice(0, 12).map(e => e[0])
  }, [ds, groupCol])
  const groupA = pickA && levels.includes(pickA) ? pickA : (levels[0] || '')
  const groupB = pickB && levels.includes(pickB) && pickB !== groupA ? pickB : (levels.find(l => l !== groupA) || '')

  const tRes = useMemo(() => valueCol && groupA && groupB ? welchTTest(ds.rows, groupCol, valueCol, groupA, groupB) : null, [ds, groupCol, valueCol, groupA, groupB])
  const mwRes = useMemo(() => valueCol && groupA && groupB ? mannWhitney(ds.rows, groupCol, valueCol, groupA, groupB) : null, [ds, groupCol, valueCol, groupA, groupB])
  const anovaRes = useMemo(() => valueCol ? anova(ds.rows, groupCol, valueCol) : null, [ds, groupCol, valueCol])
  const kruskalRes = useMemo(() => valueCol ? kruskalWallis(ds.rows, groupCol, valueCol) : null, [ds, groupCol, valueCol])
  const chiRes = useMemo(() => chiA && chiB && chiA !== chiB ? chiSquareTest(ds.rows, chiA, chiB) : null, [ds, chiA, chiB])
  const fishRes = useMemo(() => {
    if (!chiRes || chiRes.aLevels.length < 2 || chiRes.bLevels.length < 2) return null
    const a = chiRes.observed[0][0], b = chiRes.observed[0][1], c = chiRes.observed[1][0], d = chiRes.observed[1][1]
    return fisherExact2x2(a, b, c, d)
  }, [chiRes])
  const pairedRes = useMemo(() => pairA && pairB && pairA !== pairB ? pairedTTest(ds.rows, pairA, pairB) : null, [ds, pairA, pairB])
  const spearRes = useMemo(() => pairA && pairB && pairA !== pairB ? spearman(ds.rows, pairA, pairB) : null, [ds, pairA, pairB])
  const mu = Number(target)
  const oneRes = useMemo(() => valueCol && Number.isFinite(mu) ? oneSampleTTest(ds.rows, valueCol, mu) : null, [ds, valueCol, mu])
  const regRes = useMemo(() => {
    if (!regY) return null
    const xs = [regX1, regX2, regX3].filter(c => c && c !== regY)
    return xs.length ? ols(ds.rows, regY, xs) : null
  }, [ds, regY, regX1, regX2, regX3])

  const b = baseOpts(theme)
  const pal = palette()
  const meta = TESTS.find(t => t.id === sel)!

  function boxOption(aLabel: string, bLabel: string, aVals: number[], bVals: number[]) {
    return {
      ...b, color: pal, tooltip: { trigger: 'item' },
      grid: { left: 12, right: 18, top: 26, bottom: 10, containLabel: true },
      xAxis: { type: 'category', data: [aLabel, bLabel], axisLabel: { color: b.axis }, axisLine: { lineStyle: { color: b.grid } } },
      yAxis: { type: 'value', name: valueCol, nameTextStyle: { color: b.axis }, axisLabel: { color: b.axis }, splitLine: { lineStyle: { color: b.grid } } },
      series: [{ type: 'boxplot', data: [quartiles(aVals), quartiles(bVals)], itemStyle: { color: pal[1], borderColor: pal[0] } }],
    }
  }
  function chiOption() {
    if (!chiRes) return { ...b, series: [] }
    const data: any[] = []
    chiRes.observed.forEach((row, i) => row.forEach((v, j) => data.push([j, i, v])))
    const max = Math.max(1, ...data.map(d => d[2]))
    return {
      ...b, tooltip: { formatter: (p: any) => chiRes.aLevels[p.value[1]] + ' x ' + chiRes.bLevels[p.value[0]] + '\n' + p.value[2] + ' rows' },
      grid: { left: 10, right: 16, top: 24, bottom: 48, containLabel: true },
      xAxis: { type: 'category', data: chiRes.bLevels, axisLabel: { color: b.axis, rotate: 24, fontSize: 13, fontWeight: 700 } },
      yAxis: { type: 'category', data: chiRes.aLevels, axisLabel: { color: b.axis, fontSize: 13, fontWeight: 700 } },
      visualMap: { min: 0, max, calculable: false, orient: 'horizontal', left: 'center', bottom: 0, textStyle: { color: b.axis }, inRange: { color: ['#4C2365', '#7F5D99', '#9E7EB5', '#4C2365'] } },
      series: [{ type: 'heatmap', data, label: { show: true, color: '#fff', fontSize: 13, fontWeight: 700 } }],
    }
  }
  function regOption() {
    if (!regRes) return { ...b, series: [] }
    const pts = regRes.fitted.map((f, i) => [n3(f), n3(regRes.residuals[i])])
    return {
      ...b, color: pal, tooltip: { trigger: 'item', formatter: (p: any) => 'fitted ' + p.value[0] + '\nresidual ' + p.value[1] },
      grid: { left: 14, right: 20, top: 28, bottom: 10, containLabel: true },
      xAxis: { type: 'value', name: 'fitted', nameTextStyle: { color: b.axis }, axisLabel: { color: b.axis }, splitLine: { lineStyle: { color: b.grid } } },
      yAxis: { type: 'value', name: 'residual', nameTextStyle: { color: b.axis }, axisLabel: { color: b.axis }, splitLine: { lineStyle: { color: b.grid } } },
      series: [{ type: 'scatter', data: pts, symbolSize: 7, itemStyle: { color: pal[1], opacity: .8 }, markLine: { silent: true, symbol: 'none', lineStyle: { color: '#4C2365', type: 'dashed' }, data: [{ yAxis: 0 }] } }],
    }
  }
  const groupControls = (
    <div className="vizcontrols two">
      <div><label>Group column</label><select className="dd-native" value={groupCol} onChange={e => setGroupCol(e.target.value)}>{catCols.length ? catCols.map(c => <option key={c}>{c}</option>) : ds.columns.map(c => <option key={c}>{c}</option>)}</select></div>
      <div><label>Number column</label><select className="dd-native" value={valueCol} onChange={e => setValueCol(e.target.value)}>{numericCols.map(c => <option key={c}>{c}</option>)}</select></div>
      <div><label>Group A</label><select className="dd-native" value={groupA} onChange={e => setPickA(e.target.value)}>{levels.map(l => <option key={l}>{l}</option>)}</select></div>
      <div><label>Group B</label><select className="dd-native" value={groupB} onChange={e => setPickB(e.target.value)}>{levels.map(l => <option key={l}>{l}</option>)}</select></div>
    </div>
  )
  const pairControls = (
    <div className="vizcontrols two">
      <div><label>First number column</label><select className="dd-native" value={pairA} onChange={e => setPairA(e.target.value)}>{numericCols.map(c => <option key={c}>{c}</option>)}</select></div>
      <div><label>Second number column</label><select className="dd-native" value={pairB} onChange={e => setPairB(e.target.value)}>{numericCols.map(c => <option key={c}>{c}</option>)}</select></div>
    </div>
  )

  const noNumeric = !numericCols.length

  return <section className="panel panelspaced">
    <h3>Statistical tests — pick one from the list</h3>
    {noNumeric && <div className="warn" style={{ marginBottom: 12 }}>This file has no number columns. Most tests need at least one number column — switch to a file with numbers, or add a numeric column in Clean.</div>}
    <p className="muted" style={{ marginTop: 0 }}>Click a test on the left. Its controls, result in plain words, rows used (n) and a chart open on the right. A small p-value is a hint, not proof of cause.</p>
    <div className="testlayout">
      <div className="testlist" role="listbox" aria-label="Choose a statistical test">
        {TESTS.map(t => (
          <button key={t.id} role="option" aria-selected={sel === t.id} className={'testitem' + (sel === t.id ? ' active' : '')} onClick={() => setSel(t.id)}>
            <b>{t.title}</b>
            <span>{t.short}</span>
            <small>Needs: {t.needs}</small>
          </button>
        ))}
      </div>
      <div className="testdetail panel" style={{ boxShadow: 'none' }}>
        <h3>{meta.title}</h3>
        <Callout kind="info" title={meta.title} style={{ margin: '0 0 10px' }}>{meta.when}</Callout>

        {sel === 'welch' && <>
          {groupControls}
          {tRes ? <>
            <div className="diag">
              <div><b>{fmtP(tRes.p)}</b><span>p-value (rough guide: under 0.05 is notable)</span></div>
              <div><b>{n3(tRes.diff)}</b><span>mean gap ({tRes.a.label} minus {tRes.b.label})</span></div>
              <div><b>{n3(tRes.ciLow)} to {n3(tRes.ciHigh)}</b><span>95% range for the gap</span></div>
              <div><b>{tRes.a.n} / {tRes.b.n}</b><span>rows in group A / B</span></div>
            </div>
            <VerdictCard badge={pBadge(tRes.p).t} badgeClass={pBadge(tRes.p).c} next={tRes.p < 0.05 ? 'Report the gap with its 95% range, and check chart groups in Charts for context.' : 'Consider a bigger sample, or a different grouping column.'}>The mean of <b>{valueCol}</b> is <b>{n3(tRes.a.mean)}</b> in <b>{tRes.a.label}</b> and <b>{n3(tRes.b.mean)}</b> in <b>{tRes.b.label}</b>. {tRes.p < 0.05 ? 'This gap is unlikely to be chance alone.' : 'This gap could be chance.'} Rows without both values were left out ({tRes.excluded}).</VerdictCard>
            <ChartBox optionKey={'t' + ds.version + groupCol + valueCol + groupA + groupB} build={() => boxOption(tRes.a.label, tRes.b.label, tRes.a.values, tRes.b.values)} theme={theme} height={300} caption={'Box = middle 50% of values, line = median, ends = smallest and largest value. ' + groupA + ' vs ' + groupB + '.'} />
          </> : <div className="warn">Pick a group column with at least two groups, and a number column.</div>}
        </>}

        {sel === 'paired' && <>
          <Callout kind="tip" style={{ margin: '0 0 10px' }}>Each row should have both numbers. The test looks at the change inside each row.</Callout>
          {pairControls}
          {pairedRes ? <>
            <div className="diag">
              <div><b>{fmtP(pairedRes.p)}</b><span>p-value</span></div>
              <div><b>{n3(pairedRes.meanDiff)}</b><span>average change ({pairA} minus {pairB})</span></div>
              <div><b>{n3(pairedRes.ciLow)} to {n3(pairedRes.ciHigh)}</b><span>95% range for the change</span></div>
              <div><b>{numFmt(pairedRes.n)}</b><span>rows used ({pairedRes.excluded} left out)</span></div>
            </div>
            <VerdictCard badge={pBadge(pairedRes.p).t} badgeClass={pBadge(pairedRes.p).c} next={pairedRes.p < 0.05 ? 'Report the average change with its 95% range; look for rows with the biggest swings in Rows.' : 'The before/after change may be noise \u2014 check the scatter in Analyse.'}>On average, <b>{pairA}</b> is <b>{n3(pairedRes.meanDiff)}</b> different from <b>{pairB}</b> in the same rows. {pairedRes.p < 0.05 ? 'This change is unlikely to be chance alone.' : 'This change could be chance.'}</VerdictCard>
          </> : <div className="warn">Pick two different number columns, each with values in the same rows.</div>}
        </>}

        {sel === 'mannwhitney' && <>
          {groupControls}
          {mwRes ? <>
            <div className="diag">
              <div><b>{fmtP(mwRes.p)}</b><span>p-value</span></div>
              <div><b>{n3(mwRes.U)}</b><span>U statistic</span></div>
              <div><b>{n3(mwRes.z)}</b><span>z value</span></div>
              <div><b>{mwRes.na} / {mwRes.nb}</b><span>rows in group A / B</span></div>
            </div>
            <VerdictCard badge={pBadge(mwRes.p).t} badgeClass={pBadge(mwRes.p).c} next={mwRes.p < 0.05 ? 'Also compare medians in Analyse group stats to describe the gap.' : 'Try the Welch test in Analyse, or a different grouping.'}>Ranks compare <b>{mwRes.aLabel}</b> with <b>{mwRes.bLabel}</b>. {mwRes.p < 0.05 ? 'The groups look different in rank terms.' : 'No clear difference in rank terms.'} Rows without a value were left out ({mwRes.excluded}).</VerdictCard>
          </> : <div className="warn">Pick a group column with at least two groups, and a number column.</div>}
        </>}

        {sel === 'anova' && <>
          {groupControls}
          {anovaRes ? <>
            <div className="diag">
              <div><b>{fmtP(anovaRes.p)}</b><span>p-value</span></div>
              <div><b>{n3(anovaRes.F)}</b><span>F value (df {anovaRes.dfB} and {anovaRes.dfW})</span></div>
              <div><b>{n3(anovaRes.eta2)}</b><span>eta-squared (share of spread between groups)</span></div>
              <div><b>{numFmt(anovaRes.n)}</b><span>rows used ({anovaRes.excluded} left out)</span></div>
            </div>
            <div className="statstable"><table className="statstable"><thead><tr><th>Group</th><th>Rows</th><th>Mean {valueCol}</th></tr></thead><tbody>{anovaRes.groups.map(g => <tr key={g.label}><td><b>{g.label}</b></td><td>{g.n}</td><td>{g.mean}</td></tr>)}</tbody></table></div>
            <VerdictCard badge={pBadge(anovaRes.p).t} badgeClass={pBadge(anovaRes.p).c} next="Compare pairs with the Welch test above to find which groups differ.">{anovaRes.p < 0.05 ? 'At least one group mean looks different.' : 'No clear difference between group means.'} This overall test does not say which groups differ.</VerdictCard>
          </> : <div className="warn">Pick a group column with at least three groups, and a number column.</div>}
        </>}

        {sel === 'kruskal' && <>
          {groupControls}
          {kruskalRes ? <>
            <div className="diag">
              <div><b>{fmtP(kruskalRes.p)}</b><span>p-value</span></div>
              <div><b>{n3(kruskalRes.H)}</b><span>H value (df {kruskalRes.df})</span></div>
              <div><b>{numFmt(kruskalRes.n)}</b><span>rows used ({kruskalRes.excluded} left out)</span></div>
            </div>
            <div className="statstable"><table className="statstable"><thead><tr><th>Group</th><th>Rows</th><th>Mean rank</th></tr></thead><tbody>{kruskalRes.groups.map(g => <tr key={g.label}><td><b>{g.label}</b></td><td>{g.n}</td><td>{g.meanRank}</td></tr>)}</tbody></table></div>
            <VerdictCard badge={pBadge(kruskalRes.p).t} badgeClass={pBadge(kruskalRes.p).c} next={kruskalRes.p < 0.05 ? 'Compare mean ranks in the table to see which groups sit highest and lowest.' : 'Try ANOVA instead if the groups are roughly normal-shaped.'}>{kruskalRes.p < 0.05 ? 'At least one group looks different in rank terms.' : 'No clear difference in rank terms.'}</VerdictCard>
          </> : <div className="warn">Pick a group column with at least three groups, and a number column.</div>}
        </>}

        {sel === 'onesample' && <>
          <div className="vizcontrols two">
            <div><label>Number column</label><select className="dd-native" value={valueCol} onChange={e => setValueCol(e.target.value)}>{numericCols.map(c => <option key={c}>{c}</option>)}</select></div>
            <div><label>Target value to compare against</label><input type="number" value={target} onChange={e => setTarget(e.target.value)} aria-label="Target value" /></div>
          </div>
          {oneRes ? <>
            <div className="diag">
              <div><b>{fmtP(oneRes.p)}</b><span>p-value</span></div>
              <div><b>{n3(oneRes.mean)}</b><span>actual average of {valueCol}</span></div>
              <div><b>{n3(oneRes.ciLow)} to {n3(oneRes.ciHigh)}</b><span>95% range for the average</span></div>
              <div><b>{numFmt(oneRes.n)}</b><span>rows used ({oneRes.excluded} left out)</span></div>
            </div>
            <VerdictCard badge={pBadge(oneRes.p).t} badgeClass={pBadge(oneRes.p).c} next={oneRes.p < 0.05 ? 'Report the average with its 95% range against the target.' : 'The average is consistent with the target \u2014 a larger sample could sharpen this.'}>The average of <b>{valueCol}</b> is <b>{n3(oneRes.mean)}</b>, compared with your target <b>{n3(mu)}</b>. {oneRes.p < 0.05 ? 'This average looks different from the target.' : 'This average could match the target by chance.'}</VerdictCard>
          </> : <div className="warn">Pick a number column and type a target value.</div>}
        </>}

        {sel === 'chi' && <>
          <div className="vizcontrols two">
            <div><label>First category column</label><select className="dd-native" value={chiA} onChange={e => setChiA(e.target.value)}>{ds.columns.map(c => <option key={c}>{c}</option>)}</select></div>
            <div><label>Second category column</label><select className="dd-native" value={chiB} onChange={e => setChiB(e.target.value)}>{ds.columns.map(c => <option key={c}>{c}</option>)}</select></div>
          </div>
          {chiRes ? <>
            <div className="diag">
              <div><b>{fmtP(chiRes.p)}</b><span>p-value</span></div>
              <div><b>{chiRes.chi2}</b><span>chi-square value (df {chiRes.df})</span></div>
              <div><b>{chiRes.cramersV}</b><span>link strength (0 = none, 1 = strong)</span></div>
              <div><b>{numFmt(chiRes.used)}</b><span>rows used (of {numFmt(chiRes.n)})</span></div>
            </div>
            <VerdictCard badge={pBadge(chiRes.p).t} badgeClass={pBadge(chiRes.p).c} next={chiRes.p < 0.05 ? 'Look at the biggest cells in the table to describe the link in words.' : 'Check Fisher exact below if counts are small, or merge rare categories in Clean.'}>{chiRes.p < 0.05 ? 'The two columns look linked in this file.' : 'No clear link in this file.'} Only the top {chiRes.aLevels.length} × {chiRes.bLevels.length} levels are shown, so the row count can be lower than the file.</VerdictCard>
            <ChartBox optionKey={'chi' + ds.version + chiA + chiB} build={() => chiOption()} theme={theme} height={300} caption="Each cell shows how many rows have both values. Brighter = more rows." />
            <div className="statstable"><table className="statstable"><thead><tr><th>{chiA} \ {chiB}</th>{chiRes.bLevels.map(l => <th key={l}>{l}</th>)}</tr></thead><tbody>{chiRes.aLevels.map((l, i) => <tr key={l}><td><b>{l}</b></td>{chiRes.observed[i].map((v, j) => <td key={j}>{v}</td>)}</tr>)}</tbody></table></div>
          </> : <div className="warn">Pick two different columns, each with at least two values.</div>}
        </>}

        {sel === 'fisher' && <>
          <div className="vizcontrols two">
            <div><label>First category column</label><select className="dd-native" value={chiA} onChange={e => setChiA(e.target.value)}>{ds.columns.map(c => <option key={c}>{c}</option>)}</select></div>
            <div><label>Second category column</label><select className="dd-native" value={chiB} onChange={e => setChiB(e.target.value)}>{ds.columns.map(c => <option key={c}>{c}</option>)}</select></div>
          </div>
          {chiRes && fishRes ? <>
            <div className="diag">
              <div><b>{fmtP(fishRes.p)}</b><span>exact p-value (Fisher)</span></div>
              <div><b>{n3(fishRes.oddsRatio)}</b><span>odds ratio (1 = no link)</span></div>
              <div><b>{chiRes.observed[0][0]}, {chiRes.observed[0][1]}, {chiRes.observed[1][0]}, {chiRes.observed[1][1]}</b><span>top-left 2x2 counts</span></div>
            </div>
            <VerdictCard badge={pBadge(fishRes.p).t} badgeClass={pBadge(fishRes.p).c} next="Compare with the chi-square p-value above; Fisher is safer when counts are small.">{fishRes.p < 0.05 ? 'On the two most common values of each column, the link looks real.' : 'On the two most common values, no clear link.'} Fisher p = <b>{fmtP(fishRes.p)}</b>, chi-square p = <b>{fmtP(chiRes.p)}</b>.</VerdictCard>
          </> : <div className="warn">Pick two category columns, each with at least two values.</div>}
        </>}

        {sel === 'spearman' && <>
          {pairControls}
          {spearRes ? <>
            <div className="diag">
              <div><b>{fmtP(spearRes.p)}</b><span>p-value</span></div>
              <div><b>{n3(spearRes.rho)}</b><span>Spearman rho (-1 to +1)</span></div>
              <div><b>{numFmt(spearRes.n)}</b><span>rows used ({spearRes.excluded} left out)</span></div>
            </div>
            <VerdictCard badge={Math.abs(spearRes.rho) > 0.7 ? 'Strong rank link' : Math.abs(spearRes.rho) > 0.4 ? 'Moderate rank link' : Math.abs(spearRes.rho) > 0.2 ? 'Weak rank link' : 'Almost no rank link'} badgeClass={Math.abs(spearRes.rho) > 0.4 ? 'dir-rising' : 'dir-falling'} next={Math.abs(spearRes.rho) > 0.4 ? 'Spearman is robust to outliers \u2014 a good complement to Pearson in Analyse.' : 'Try Pearson in Analyse, or check the scatter for a non-monotonic pattern.'}>Rho = <b>{n3(spearRes.rho)}</b>: {Math.abs(spearRes.rho) > 0.7 ? 'a strong rank link' : Math.abs(spearRes.rho) > 0.4 ? 'a moderate rank link' : Math.abs(spearRes.rho) > 0.2 ? 'a weak rank link' : 'almost no rank link'} between <b>{pairA}</b> and <b>{pairB}</b>.</VerdictCard>
          </> : <div className="warn">Pick two different number columns.</div>}
        </>}

        {sel === 'ols' && <>
          <div className="vizcontrols">
            <div><label>Number to predict (Y)</label><select className="dd-native" value={regY} onChange={e => setRegY(e.target.value)}>{numericCols.map(c => <option key={c}>{c}</option>)}</select></div>
            <div><label>Predictor 1 (X)</label><select className="dd-native" value={regX1} onChange={e => setRegX1(e.target.value)}>{numericCols.map(c => <option key={c}>{c}</option>)}</select></div>
            <div><label>Predictor 2 (X)</label><select className="dd-native" value={regX2} onChange={e => setRegX2(e.target.value)}><option value="">(none)</option>{numericCols.map(c => <option key={c}>{c}</option>)}</select></div>
            <div><label>Predictor 3 (X)</label><select className="dd-native" value={regX3} onChange={e => setRegX3(e.target.value)}><option value="">(none)</option>{numericCols.map(c => <option key={c}>{c}</option>)}</select></div>
          </div>
          {regRes ? <>
            <div className="diag">
              <div><b>{regRes.r2}</b><span>R² (share of change explained, 0 to 1)</span></div>
              <div><b>{regRes.adjR2}</b><span>R² adjusted for the number of predictors</span></div>
              <div><b>{numFmt(regRes.n)}</b><span>rows used</span></div>
            </div>
            <div className="statstable"><table className="statstable"><thead><tr><th>Term</th><th>Estimate</th><th>Std. error</th><th>t</th><th>p</th></tr></thead><tbody>{regRes.coefs.map(c => <tr key={c.name}><td><b>{c.name}</b></td><td>{c.beta}</td><td>{c.se}</td><td>{c.t}</td><td>{fmtP(c.p)}</td></tr>)}</tbody></table></div>
            <VerdictCard badge={'Explains ' + Math.round(regRes.r2 * 100) + '%'} next="Watch for rows that pull the line in the residual chart below; a low p-value does not prove cause.">In plain words: R² = <b>{regRes.r2}</b> means the model explains <b>{Math.round(regRes.r2 * 100)}%</b> of the spread in <b>{regY}</b>. Rows with a missing value in Y or X were left out. A low p-value suggests a real link in these rows, but it does not prove cause.</VerdictCard>
            <ChartBox optionKey={'reg' + ds.version + regY + regX1 + regX2 + regX3} build={() => regOption()} theme={theme} height={300} caption="Each dot is one row: the value the model predicts (x) and the error left over (y). A good fit is a cloud around the dashed zero line with no curve." />
          </> : <div className="warn">Pick one number to predict and at least one other number column with enough complete rows.</div>}
        </>}
      </div>
    </div>
  </section>
}