import { parseDateValue, type Dataset, type Profile, type Row } from './data'
import { toNum, pearson, ols } from './stats'

export interface Relation { a: string; b: string; r: number | null; n: number; strength: string; direction: string }
export function strengthLabel(r: number | null): { strength: string; direction: string } {
  if (r === null) return { strength: 'cannot tell', direction: '' }
  const a = Math.abs(r)
  const strength = a >= 0.7 ? 'strong' : a >= 0.4 ? 'moderate' : a >= 0.2 ? 'weak' : 'very weak / none'
  const direction = r > 0.05 ? 'positive (both rise together)' : r < -0.05 ? 'negative (one rises as the other falls)' : 'no clear direction'
  return { strength, direction }
}
export function pairRelations(rows: Row[], numericCols: string[]): Relation[] {
  const out: Relation[] = []
  for (let i = 0; i < numericCols.length; i++) for (let j = i + 1; j < numericCols.length; j++) {
    const xs:number[]=[], ys:number[]=[]
    rows.forEach(r=>{ const a=toNum(r[numericCols[i]]), b=toNum(r[numericCols[j]]); if(a!==null&&b!==null){xs.push(a);ys.push(b)} })
    const r = pearson(xs, ys)
    const s = strengthLabel(r)
    out.push({ a: numericCols[i], b: numericCols[j], r, n: xs.length, strength: s.strength, direction: s.direction })
  }
  return out.sort((x,y)=>Math.abs(y.r??0)-Math.abs(x.r??0))
}

export interface TrendPoint { label: string; x: number; y: number; n: number }
export interface TrendResult { points: TrendPoint[]; slope: number | null; intercept: number | null; r2: number | null; n: number; verdict: string; direction: 'rising' | 'falling' | 'flat' | 'unclear'; changePct: number | null; consistency: string }
export function trendSeries(rows: Row[], xCol: string, yCol: string, xType: Profile['type']): TrendResult {
  const byX = new Map<string, {xs:number[]; ys:number[]; label:string}>()
  rows.forEach(r=>{
    const y = toNum(r[yCol]); if (y === null) return
    let x: number | null = null; let label = ''
    if (xType === 'date') { const d = parseDateValue(r[xCol]); if (!d) return; x = d.getTime(); label = d.toISOString().slice(0,7) }
    else { const v = toNum(r[xCol]); if (v === null) return; x = v; label = String(r[xCol]) }
    const k = label
    if (!byX.has(k)) byX.set(k, {xs:[], ys:[], label})
    byX.get(k)!.xs.push(x); byX.get(k)!.ys.push(y)
  })
  const points: TrendPoint[] = [...byX.entries()].sort((a,b)=>a[1].xs[0]-b[1].xs[0]).map(([,v])=>({ label: v.label, x: v.xs[0], y: Math.round((v.ys.reduce((s,t)=>s+t,0)/v.ys.length)*100)/100, n: v.ys.length }))
  const xs = points.map(p=>p.x), ys = points.map(p=>p.y)
  const reg = xs.length >= 3 ? ols(xs, ys) : null
  const r = xs.length >= 3 ? pearson(xs, ys) : null
  let verdict = ''
  let direction: TrendResult['direction'] = 'unclear'
  let changePct: number | null = null
  let consistency = ''
  if (points.length < 3) verdict = 'Not enough distinct '+xCol+' values to read a trend (need at least 3).'
  else if (!reg || r === null) verdict = 'No clear straight-line trend over '+xCol+'.'
  else {
    const first = points[0].y, last = points[points.length-1].y
    const change = first !== 0 ? Math.round(((last-first)/Math.abs(first))*1000)/10 : 0
    const dir = reg.slope > 0 ? 'rising' : reg.slope < 0 ? 'falling' : 'flat'
    direction = dir; changePct = change
    consistency = Math.abs(r) >= 0.7 ? 'The pattern is fairly consistent.' : Math.abs(r) >= 0.4 ? 'The pattern is noticeable but noisy \u2014 look for a reason, such as a policy change.' : 'The ups and downs are mostly noise \u2014 do not over-read a single straight line.'
    verdict = yCol+' is '+dir+' over '+xCol+': it goes from '+first+' to '+last+' ('+(change>=0?'+':'')+change+'%). A straight line explains R²='+reg.r2+' of the change, across '+reg.n+' periods.'+(Math.abs(r) >= 0.7 ? ' The pattern is fairly steady.' : Math.abs(r) >= 0.4 ? ' The pattern is visible but noisy — look for a reason, such as a policy change.' : ' The rises and falls are mostly noise — do not trust one straight line too much.')
  }
  return { points, slope: reg?.slope ?? null, intercept: reg?.intercept ?? null, r2: reg?.r2 ?? null, n: points.length, verdict, direction, changePct, consistency }
}

export interface DistInsight { col: string; type: Profile['type']; shape: string; centre: string; spread: string; problems: string[]; suggestion: string }
export function distributionInsight(p: Profile): DistInsight {
  const problems: string[] = []
  let shape = 'categorical counts', centre = '', spread = '', suggestion = ''
  if (p.type === 'numeric') {
    centre = 'Average (mean) '+p.mean+' · middle value (median) '+p.median
    spread = 'Middle half (IQR) '+p.q1+'–'+p.q3+' · full range '+p.min+'–'+p.max
    shape = p.skew !== undefined && p.skew > 1 ? 'strongly right-skewed (long tail of big values)' : p.skew !== undefined && p.skew < -1 ? 'strongly left-skewed (long tail of small values)' : p.skew !== undefined && Math.abs(p.skew) > 0.4 ? 'mildly skewed' : 'roughly symmetric'
    if (p.outlierCount) problems.push(p.outlierCount+' possible outlier(s) beyond 1.5×IQR ('+p.outlierPct+'%)')
    if (p.missingPct > 5) problems.push(p.missingPct+'% of rows are empty')
    if (p.skew !== undefined && Math.abs(p.skew) > 1) suggestion = 'Use the median (middle value) instead of the mean — a few very large or very small values pull the mean away from the typical row. A log scale can also help.'
    else if (p.outlierCount) suggestion = 'Check the outlier rows in the Rows tab before you take an average — one extreme value can move the mean. Undo is always available.'
    else suggestion = 'This column looks well behaved. Summarise it with the mean and standard deviation, and compare groups in the Tests tab.'
  } else if (p.type === 'date') {
    shape = 'dates spread over time (shown per month)'
    centre = 'Earliest date '+(p.minLabel||'?')+' · latest date '+(p.maxLabel||'?')
    spread = p.count+' rows have a date, out of '+p.total+' rows'
    if (p.missing) problems.push(p.missing+' rows have no date')
    suggestion = 'Put this column on the X axis in Charts → Trend over time to see growth or decline.'
  } else if (p.type === 'constant') {
    shape = 'the same value in every row'; centre = 'Always "'+(p.example||'')+'"'; spread = 'No variation at all'
    problems.push('This column cannot tell rows apart — it adds no information')
    suggestion = 'Drop this column in Clean → Drop column. You can undo the change.'
  } else if (p.type === 'missing') {
    shape = 'completely empty'; problems.push('All '+p.total+' rows are missing')
    suggestion = 'Drop this column, or check the import — an empty column usually means a parsing problem.'
  } else {
    shape = p.unique <= 30 ? 'a short list of categories' : 'many different text values'
    centre = 'Most common value: "'+(p.mode||'')+'" ('+p.modePct+'% of filled rows)'
    spread = p.unique+' different values'
    if (p.uniquePct !== undefined && p.uniquePct > 95) { problems.push('Nearly every value is different — this acts like an ID, not a category'); suggestion = 'Do not average it. Use it to join two files, or to count distinct rows.' }
    else if (p.missingPct > 5) { problems.push(p.missingPct+'% of rows are empty'); suggestion = 'Decide what a blank means before you fill it: unknown, not applicable, or not collected.' }
    else suggestion = 'Group by this column in Charts or Analyse to compare your number columns across groups.'
  }
  if (p.type === 'numeric' && p.missingPct > 20 && !problems.some(x=>x.includes('% missing'))) problems.push(p.missingPct+'% missing — averages may be biased if missing rows differ.')
  return { col: p.col, type: p.type, shape, centre, spread, problems, suggestion }
}

export interface SuggestedAction { title: string; why: string; tab: 'clean' | 'combine' | 'viz' | 'analysis' | 'econ' | 'explore' }
export function suggestedActions(ds: Dataset, profs: Profile[]): SuggestedAction[] {
  const out: SuggestedAction[] = []
  const seen = new Set<string>()
  const add = (a: SuggestedAction) => { if (!seen.has(a.title)) { seen.add(a.title); out.push(a) } }

  profs.filter(p=>p.type==='missing').forEach(p=>add({ title:'Drop the empty column "'+p.col+'"', why:'Every row is blank in "'+p.col+'" — keeping it only clutters exports.', tab:'clean' }))
  profs.filter(p=>p.type==='constant').forEach(p=>add({ title:'Drop the constant column "'+p.col+'"', why:'"'+p.col+'" is "'+p.example+'" in all rows, so it cannot explain any difference.', tab:'clean' }))
  const heavy = profs.filter(p=>p.missingPct > 20 && p.type!=='missing')
  heavy.forEach(p=>add({ title:'Investigate missing "'+p.col+'" ('+p.missingPct+'%)', why:'More than a fifth of "'+p.col+'" is empty. Check whether blank means unknown — filling blindly can bias results.', tab:'clean' }))
  const numOut = profs.filter(p=>p.type==='numeric' && (p.outlierCount??0) > 0)
  numOut.slice(0,3).forEach(p=>add({ title:'Check outliers in "'+p.col+'"', why:p.outlierCount+' value(s) sit beyond 1.5×IQR ('+p.outlierPct+'%). Confirm they are real before averaging.', tab:'clean' }))
  const dup = ds.rows.length - new Set(ds.rows.map(r=>JSON.stringify(r))).size
  if (dup > 0) add({ title: 'Remove ' + dup + ' duplicate row(s)', why: 'Exact copies inflate counts and averages. Clean tab > Remove duplicate rows fixes this with a preview.', tab: 'clean' })
  const skewed = profs.filter(p=>p.type==='numeric' && p.skew !== undefined && Math.abs(p.skew) > 1)
  skewed.slice(0,2).forEach(p=>add({ title:'Report the median for "'+p.col+'"', why:'"'+p.col+'" is strongly skewed (skew '+p.skew+'), so the mean misleads. Prefer median/IQR or a log scale.', tab:'explore' }))
  const numericCols = profs.filter(p=>p.type==='numeric').map(p=>p.col)
  const rels = pairRelations(ds.rows, numericCols).filter(r=>r.r!==null && Math.abs(r.r)>=0.5)
  rels.slice(0,3).forEach(r=>add({ title:'Look closer: "'+r.a+'" × "'+r.b+'" (r='+r.r+')', why:'A '+r.strength+' '+r.direction+' link over '+r.n.toLocaleString()+' rows. Association is not causation — the scatter in Analyse shows whether a few points drive it.', tab:'analysis' }))
  const dateCols = profs.filter(p=>p.type==='date')
  const nums = profs.filter(p=>p.type==='numeric')
  if (dateCols.length && nums.length) add({ title: 'Plot the trend of ' + nums[0].col + ' over ' + dateCols[0].col, why: 'A time column plus a numeric column is the classic growth/decline story. Charts > Trend over time draws it.', tab: 'viz' })
  if (out.length === 0) add({ title: 'Nothing obviously wrong - start charting', why: 'No heavy missingness, dupes or extreme outliers detected. Try Charts, then confirm group differences in Tests.', tab: 'viz' })
  return out.slice(0, 8)
}

export interface FilterAdvice { text: string; kind: 'warn' | 'info' | 'ok' }
export function filterAdvice(col: string, p: Profile, kept: number, total: number): FilterAdvice {
  const pct = total ? Math.round((kept/total)*1000)/10 : 0
  if (kept === 0) return { kind: 'warn', text: 'This filter keeps nothing — check the spelling/case, or pick the value from the Explore chart bar instead of typing it.' }
  if (kept === total) return { kind: 'warn', text: 'This filter keeps every row — the operator or value does not match ' + col + ' (for text columns use =, != or contains, not >=).' }
  if (pct < 5) return { kind: 'warn', text: 'Only ' + kept + ' of ' + total + ' rows (' + pct + '%) survive — averages on this slice will be noisy. Widen the range or compare with the full sample.' }
  if (pct > 95) return { kind: 'info', text: pct + '% of rows pass — this barely changes the sample. Fine for trimming extremes, not for defining a subgroup.' }
  return { kind: 'ok', text: kept.toLocaleString() + ' of ' + total.toLocaleString() + ' rows (' + pct + '%) pass — a usable working slice. Column ' + col + ' is ' + p.type + '.' }
}
