export type Row = Record<string, any>
export interface Dataset { id: string; name: string; source: string; rows: Row[]; columns: string[]; version: number }
let n=0; export const uid=()=>`${Date.now()}-${n++}`
export type ColType='numeric'|'categorical'|'text'|'date'|'constant'|'missing'
export interface Profile {
  col:string; type:ColType; total:number; count:number; missing:number; missingPct:number; completenessPct:number; unique:number; uniquePct:number;
  min?:number; max?:number; range?:number; sum?:number; mean?:number; median?:number; q1?:number; q3?:number; iqr?:number; std?:number; variance?:number; skew?:number;
  mode?:string; modeCount?:number; modePct?:number; zeroCount?:number; negativeCount?:number; positiveCount?:number; outlierCount?:number; outlierPct?:number;
  top:{label:string;count:number;pct:number}[]; values:number[]; binLabels:string[]; example?:string; minLabel?:string; maxLabel?:string;
  avgLength?:number; minLength?:number; maxLength?:number;
}
const isMissing=(v:any)=>v===null||v===undefined||v===''||(typeof v==='string'&&v.trim()==='')
const r2=(x:number)=>Math.round(x*100)/100
export function parseDateValue(v:any): Date | null {
  if (isMissing(v)) return null
  if (v instanceof Date) return isNaN(v.getTime()) ? null : v
  const s = String(v).trim()
  let m = s.match(/^(\d{4})[-/](\d{1,2})[-/](\d{1,2})(?:[T ][0-9:.-]+)?$/)
  if (m) { const d = new Date(Date.UTC(+m[1], +m[2] - 1, +m[3])); return isNaN(d.getTime()) ? null : d }
  m = s.match(/^(\d{1,2})[-/](\d{1,2})[-/](\d{4})$/)
  if (m) {
    const a = +m[1], b = +m[2]
    // Ambiguous D/M vs M/D: prefer day-first (common outside the US), unless a>12 forces it
    // or b>12 proves the first field is the month.
    const day = a > 12 || b <= 12 ? a : b
    const month = a > 12 || b <= 12 ? b : a
    if (month < 1 || month > 12 || day < 1 || day > 31) return null
    const d = new Date(Date.UTC(+m[3], month - 1, day))
    return isNaN(d.getTime()) ? null : d
  }
  const t = Date.parse(s)
  return isNaN(t) ? null : new Date(t)
}
export function inferType(vals:any[]):ColType {
  const present=vals.filter(v=>!isMissing(v))
  if(!present.length) return 'missing'
  if(new Set(present.map(String)).size===1) return 'constant'
  const numCount=present.filter(v=>typeof v==='number'||(typeof v==='string'&&v.trim()!==''&&!isNaN(Number(v)))).length
  // Codes such as 00123 are identifiers, not numbers. Do not coerce them.
  const leadingZero=present.filter(v=>typeof v==='string'&&/^[-+]?0\d/.test(v.trim())&&!isNaN(Number(v))).length
  if(numCount/present.length>0.9 && leadingZero/present.length<=0.1) return 'numeric'
  // Judge dates on a sample spread across the column, not just the first value,
  // so a stray bad first row cannot hide a whole date column.
  const step = Math.max(1, Math.floor(present.length / 50))
  const sample = present.filter((_, i) => i % step === 0).slice(0, 50)
  const dateOk = sample.filter(v => typeof v !== 'string' || parseDateValue(v) !== null).length
  if (sample.length && dateOk / sample.length >= 0.9 && sample.some(v => /\d/.test(String(v)))) return 'date'
  return new Set(present.map(String)).size<=30 ? 'categorical' : 'text'
}
function quantile(sorted:number[],q:number){ if(!sorted.length) return undefined; const pos=(sorted.length-1)*q; const base=Math.floor(pos); const rest=pos-base; return sorted[base+1]!==undefined? sorted[base]+rest*(sorted[base+1]-sorted[base]) : sorted[base] }
// Profiles are pure for a given dataset object, so cache them. This keeps the
// column cards, charts and tests fast when the page re-renders.
const profileCache = new WeakMap<Dataset, Map<string, Profile>>()
export function profile(ds:Dataset, col:string):Profile {
  const hit = profileCache.get(ds)?.get(col)
  if (hit) return hit
  const vals=ds.rows.map(r=>r[col]); const present=vals.filter(v=>!isMissing(v)); const total=ds.rows.length
  const type=inferType(vals); const freq=new Map<string,number>()
  present.forEach(v=>freq.set(String(v),(freq.get(String(v))??0)+1))
  const totalPresent=present.length||1
  const top=[...freq.entries()].sort((a,b)=>b[1]-a[1]).slice(0,10).map(([label,count])=>({label,count,pct:r2(count/totalPresent*100)}))
  const numsAll=present.map(Number).filter(v=>!isNaN(v))
  const isNum=type==='numeric'
  const nums=isNum?[...numsAll].sort((a,b)=>a-b):[]
  let values:number[]=[]; let binLabels:string[]=[]
  if(isNum&&nums.length){
    const bins=10, min=nums[0], max=nums[nums.length-1], w=((max-min)/bins)||1; values=Array(bins).fill(0)
    nums.forEach(v=>{values[Math.min(bins-1,Math.floor((v-min)/w))]++})
    binLabels=values.map((_,i)=>`${r2(min+i*w)}`)
  } else if(type==='date'&&present.length){
    const m=new Map<string,number>(); present.forEach(v=>{const d=parseDateValue(v); const k=!d?String(v).slice(0,7):`${d.getUTCFullYear()}-${String(d.getUTCMonth()+1).padStart(2,'0')}`; m.set(k,(m.get(k)??0)+1)})
    const entries=[...m.entries()].sort(); binLabels=entries.map(e=>e[0]); values=entries.map(e=>e[1])
  } else { values=top.map(t=>t.count); binLabels=top.map(t=>t.label) }
  const sum=isNum&&nums.length? nums.reduce((a,b)=>a+b,0):undefined
  const mean=sum!==undefined&&nums.length? sum/nums.length:undefined
  const median=quantile(nums,0.5), q1=quantile(nums,0.25), q3=quantile(nums,0.75)
  const variance=isNum&&nums.length&&mean!==undefined? nums.reduce((a,b)=>a+(b-mean)**2,0)/Math.max(1,nums.length-1):undefined
  const std=variance!==undefined? Math.sqrt(variance):undefined
  let skew:number|undefined
  if(isNum&&nums.length>2&&std&&mean!==undefined&&std>0){ skew=nums.reduce((a,b)=>a+((b-mean)/std)**3,0)/nums.length }
  const iqr=(q1!==undefined&&q3!==undefined)? q3-q1:undefined
  let outlierCount:number|undefined
  if(iqr!==undefined&&q1!==undefined&&q3!==undefined){ const lo=q1-1.5*iqr, hi=q3+1.5*iqr; outlierCount=nums.filter(v=>v<lo||v>hi).length }
  const lengths=present.map(v=>String(v).length)
  const dates=type==='date'? present.map(v=>parseDateValue(v)).filter((d): d is Date => d !== null):[]
  const result: Profile = {
    col,type,total,count:present.length,missing:total-present.length,
    missingPct:total?r2((total-present.length)/total*100):0, completenessPct:total?r2(present.length/total*100):0,
    unique:freq.size, uniquePct:present.length?r2(freq.size/present.length*100):0,
    min:isNum?nums[0]:undefined, max:isNum?nums[nums.length-1]:undefined,
    range:isNum&&nums.length? r2(nums[nums.length-1]-nums[0]):undefined, sum:sum!==undefined?r2(sum):undefined,
    mean:mean!==undefined?r2(mean):undefined, median:median!==undefined?r2(median):undefined,
    q1:q1!==undefined?r2(q1):undefined, q3:q3!==undefined?r2(q3):undefined, iqr:iqr!==undefined?r2(iqr):undefined,
    std:std!==undefined?r2(std):undefined, variance:variance!==undefined?r2(variance):undefined, skew:skew!==undefined?r2(skew):undefined,
    mode:top[0]?.label, modeCount:top[0]?.count, modePct:top[0]?.pct,
    zeroCount:isNum?nums.filter(v=>v===0).length:undefined, negativeCount:isNum?nums.filter(v=>v<0).length:undefined, positiveCount:isNum?nums.filter(v=>v>0).length:undefined,
    outlierCount, outlierPct:outlierCount!==undefined&&nums.length?r2(outlierCount/nums.length*100):undefined,
    top, values, binLabels, example:present[0]!==undefined?String(present[0]):undefined,
    minLabel:dates.length?dates.reduce((a,b)=>a<b?a:b).toISOString().slice(0,10):undefined,
    maxLabel:dates.length?dates.reduce((a,b)=>a>b?a:b).toISOString().slice(0,10):undefined,
    avgLength:lengths.length?r2(lengths.reduce((a,b)=>a+b,0)/lengths.length):undefined,
    minLength:lengths.length?lengths.reduce((a,b)=>Math.min(a,b)):undefined, maxLength:lengths.length?lengths.reduce((a,b)=>Math.max(a,b)):undefined,
  }
  let byCol = profileCache.get(ds)
  if (!byCol) { byCol = new Map(); profileCache.set(ds, byCol) }
  byCol.set(col, result)
  return result
}
export function keyDiagnostics(left:Dataset,right:Dataset,lk:string,rk:string,joinType='inner'){
  const key=(r:Row,k:string)=>isMissing(r[k])?null:String(r[k])
  const count=(ds:Dataset,k:string)=>{const m=new Map<string,number>(); ds.rows.forEach(r=>{const v=key(r,k); if(v!==null)m.set(v,(m.get(v)??0)+1)}); return m}
  const lm=count(left,lk), rm=count(right,rk)
  let matched=0, matchedRight=0, matchedPairs=0
  lm.forEach((c,v)=>{ if(rm.has(v)){matched+=c; const rc=rm.get(v)!; matchedRight+=rc; matchedPairs+=c*rc} })
  const unmatchedLeft=left.rows.length-matched
  // Rows with a missing key can never match, but outer joins still keep them.
  const unmatchedRight=right.rows.length-matchedRight
  // Projected rows depend on the join type: outer joins keep unmatched rows.
  const projectedRows = joinType==='left' ? matchedPairs+unmatchedLeft
    : joinType==='right' ? matchedPairs+unmatchedRight
    : joinType==='full' ? matchedPairs+unmatchedLeft+unmatchedRight
    : matchedPairs
  return {leftRows:left.rows.length,rightRows:right.rows.length,matchedLeft:matched,unmatchedLeft,unmatchedRight,matchedPairs,projectedRows,dupKeysLeft:[...lm.values()].filter(c=>c>1).length,dupKeysRight:[...rm.values()].filter(c=>c>1).length,fanOut:matched?r2(matchedPairs/matched):1}
}
// Text that Excel/Sheets could run as a formula gets a leading apostrophe.
// Plain numbers (e.g. -5) are left alone.
const plainNumber=/^[-+]?\d+(?:\.\d+)?$/
function csvSafe(v:any){ if(typeof v==='string' && /^[=+\-@\t\r]/.test(v) && !plainNumber.test(v.trim())) return "'"+v; return v }
export function downloadCSV(name:string, rows:Row[], cols:string[]){
  const esc=(v:any)=>{const s=String(csvSafe(v)??''); return /[",\n\r]/.test(s)?`"${s.replaceAll('"','""')}"`:s}
  const csv='\ufeff'+[cols.map(esc).join(','),...rows.map(r=>cols.map(c=>esc(r[c])).join(','))].join('\r\n')
  const a=document.createElement('a'); a.href=URL.createObjectURL(new Blob([csv],{type:'text/csv'})); a.download=name.replace(/\s+/g,'_')+'.csv'; a.click(); URL.revokeObjectURL(a.href)
}
export const fmt=(v:any)=> isMissing(v)?'—':String(v)
export const numFmt=(v?:number)=> v===undefined||v===null||isNaN(v)?'—':new Intl.NumberFormat(undefined,{maximumFractionDigits:2}).format(v)
export function downloadJSON(name:string, rows:Row[], cols:string[]){
  const out=rows.map(r=>Object.fromEntries(cols.map(c=>[c, r[c]??null])))
  const a=document.createElement('a'); a.href=URL.createObjectURL(new Blob([JSON.stringify(out,null,2)],{type:'application/json'})); a.download=name.replace(/\s+/g,'_')+'.json'; a.click(); URL.revokeObjectURL(a.href)
}
export function downloadTSV(name:string, rows:Row[], cols:string[]){
  const esc=(v:any)=>String(csvSafe(v)??'').replace(/\t/g,' ')
  const txt=[cols.join('\t'),...rows.map(r=>cols.map(c=>esc(r[c])).join('\t'))].join('\n')
  const a=document.createElement('a'); a.href=URL.createObjectURL(new Blob([txt],{type:'text/tab-separated-values'})); a.download=name.replace(/\s+/g,'_')+'.tsv'; a.click(); URL.revokeObjectURL(a.href)
}
function saveBlob(name:string, blob:Blob){ const a=document.createElement('a'); a.href=URL.createObjectURL(blob); a.download=name.replace(/\s+/g,'_'); document.body.appendChild(a); a.click(); a.remove(); setTimeout(()=>URL.revokeObjectURL(a.href),4000) }
export async function downloadXLSX(name:string, rows:Row[], cols:string[]){
  const XLSX = await import('xlsx')
  const ws = XLSX.utils.json_to_sheet(rows.map(r=>Object.fromEntries(cols.map(c=>[c, r[c] ?? null]))))
  ws['!cols'] = cols.map(c=>({wch: Math.min(42, Math.max(12, c.length+4))}))
  const wb = XLSX.utils.book_new(); XLSX.utils.book_append_sheet(wb, ws, (name.slice(0,31).replace(/[:\\/?*\[\]]/g,'_') || 'Data'))
  const buf = XLSX.write(wb, {type:'array', bookType:'xlsx'})
  saveBlob(name+'.xlsx', new Blob([buf], {type:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'}))
}
export async function downloadParquet(name:string, rows:Row[], cols:string[]){
  const { exportParquet } = await import('./duckdb')
  const bytes = await exportParquet(rows, cols)
  saveBlob(name+'.parquet', new Blob([bytes.slice()], {type:'application/vnd.apache.parquet'}))
}
export interface JoinWarning { level:'warn'|'info'; text:string }
export function joinPreflight(left:Dataset, right:Dataset, lk:string, rk:string): JoinWarning[] {
  const out: JoinWarning[] = []
  const missL = left.rows.filter(r=>isMissing(r[lk])).length
  const missR = right.rows.filter(r=>isMissing(r[rk])).length
  if (missL) out.push({level:'warn', text: missL+' left row(s) have an empty '+lk+' key — they can never match (left/full joins keep them with empty right data).'})
  if (missR) out.push({level:'warn', text: missR+' right row(s) have an empty '+rk+' key — they can never match.'})
  const lt = inferType(left.rows.map(r=>r[lk])), rt = inferType(right.rows.map(r=>r[rk]))
  const majorityType = (ds:Dataset, k:string) => { const vals = ds.rows.map(r=>r[k]).filter(v=>!isMissing(v)); const nums = vals.filter(v=>typeof v==='number').length; return vals.length && nums/vals.length > 0.5 ? 'number' : 'text' }
  const lmaj = majorityType(left, lk), rmaj = majorityType(right, rk)
  if (lmaj !== rmaj) out.push({level:'warn', text:'Key types differ: left '+lk+' holds '+lmaj+' values, right '+rk+' holds '+rmaj+' values (inferred '+lt+' vs '+rt+'). Cast both keys to the same type first (Clean tab).'})
  else if ((lt==='numeric') !== (rt==='numeric')) out.push({level:'warn', text:'Key types differ: left '+lk+' looks '+lt+', right '+rk+' looks '+rt+'. Cast both keys to the same type first (Clean tab).'})
  const norm = (v:any)=>String(v).trim().toLowerCase()
  const lset = new Set(left.rows.map(r=>norm(r[lk])).filter(s=>s!==''))
  const exact = new Set(left.rows.map(r=>String(r[lk])))
  let caseDiff = 0
  new Set(right.rows.map(r=>norm(r[rk])).filter(s=>s!=='')).forEach(v=>{ if(lset.has(v)){ const orig=right.rows.map(r=>String(r[rk])).find(x=>norm(x)===v); if(orig!==undefined && !exact.has(orig)) caseDiff++ } })
  if (caseDiff) out.push({level:'warn', text: caseDiff+' key value(s) differ only by letter case or surrounding spaces and will NOT match. Use Clean tab > Text fix (trim/lowercase) on both keys, then join again.'})
  const collisions = right.columns.filter(c=>c!==rk && left.columns.includes(c))
  if (collisions.length) out.push({level:'info', text:'Column(s) on both sides ('+collisions.join(', ')+') will be renamed with a _r suffix in the result so nothing is overwritten.'})
  return out
}
export function appendRows(a:Dataset, b:Dataset, mapB:Record<string,string>): {rows:Row[]; columns:string[]} {
  const cols = [...a.columns]
  Object.values(mapB).forEach(t=>{ if(t && !cols.includes(t)) cols.push(t) })
  if(!cols.includes('_source')) cols.push('_source')
  const rows: Row[] = []
  a.rows.forEach(r=>{ const o:Row={}; cols.forEach(c=>o[c]=r[c]??null); o['_source']=a.name; rows.push(o) })
  b.rows.forEach(r=>{ const o:Row={}; cols.forEach(c=>o[c]=null); Object.entries(mapB).forEach(([src,tgt])=>{ if(tgt) o[tgt]=r[src]??null }); o['_source']=b.name; rows.push(o) })
  return {rows, columns:cols}
}
export function buildDictionary(ds:Dataset){
  return ds.columns.map(c=>{ const p=profile(ds,c); return { column:c, type:p.type, rows:p.total, missing:p.missing, missingPct:p.missingPct, uniqueValues:p.unique, example:p.example ?? '', min:p.min ?? p.minLabel ?? '', max:p.max ?? p.maxLabel ?? '', mean:p.mean ?? '', median:p.median ?? '', mode:p.mode ?? '', notes:'' } })
}
export function dictionaryToCSV(ds:Dataset):string{
  const rows=buildDictionary(ds); const cols=rows.length?Object.keys(rows[0]):[]
  const esc=(v:any)=>{const s=String(csvSafe(v)??''); return /[",\n\r]/.test(s)?'"'+s.replaceAll('"','""')+'"':s}
  return '\ufeff'+[cols.map(esc).join(','),...rows.map(r=>cols.map(c=>esc((r as any)[c])).join(','))].join('\r\n')
}
export function downloadDictionary(ds:Dataset){ saveBlob(ds.name+'_v'+ds.version+'_dictionary.csv', new Blob([dictionaryToCSV(ds)],{type:'text/csv'})) }
export function cleanText(s:string):string{ return s.split('â†’').join('→').split('â€”').join('—').split('â€“').join('–').split('Â²').join('²').split('Â·').join('·').split('Ã—').join('×').split('Â±').join('±').split('Ã·').join('÷') }
export function buildReport(ds:Dataset, history:string[]):string{
  const L:string[]=[]
  L.push('# ExploreData report — '+ds.name,'')
  L.push('- Rows: '+ds.rows.length+' \u00B7 Columns: '+ds.columns.length+' \u00B7 Version: v'+ds.version)
  if(ds.source) L.push('- Source: '+ds.source)
  L.push('','## Columns','')
  L.push('| Column | Type | Missing | Unique | Example |','|---|---|---|---|---|')
  ds.columns.forEach(c=>{ const p=profile(ds,c); L.push('| '+c.replace(/\|/g,'\\|')+' | '+p.type+' | '+p.missing+' ('+p.missingPct+'%) | '+p.unique+' | '+String(p.example??'').replace(/\|/g,'\\|')+' |') })
  L.push('','## History (most recent first)','')
  ;(history.length?history:['No changes recorded.']).forEach(h=>L.push('- '+cleanText(h)))
  L.push('','Generated locally by ExploreData. Files never left this device.','')
  return L.join('\n')
}
export function downloadReport(ds:Dataset, history:string[]){ saveBlob(ds.name+'_v'+ds.version+'_report.md', new Blob([buildReport(ds,history)],{type:'text/markdown'})) }
export function buildPythonScript(ds:Dataset, history:string[]):string{
  const cleanSteps = history.map(h=>cleanText(h)).filter(h=>!/^No datasets loaded/.test(h) && h!=='Undo' && h!=='Redo' && !/^Imported /.test(h)).slice().reverse()
  const hist = cleanSteps.length ? cleanSteps.map(h=>'# '+h.replace(/\n/g,' ')).join('\n# ') : '# (no cleaning steps recorded yet)'
  const lines = [
    '# Reproduce '+ds.name+' (v'+ds.version+') with pandas',
    '# Generated by ExploreData from its history:',
    hist,
    '',
    'import pandas as pd',
    '',
    '# 1) Load the ORIGINAL raw files. Steps marked "clean above"',
    '#    describe what ExploreData did — replay them here, e.g.:',
    '#      df = df.drop_duplicates()',
    '#      df["year"] = pd.to_numeric(df["year"], errors="coerce")',
    '#      df = df[(df["year"] >= 2000) & (df["year"] <= 2025)]',
    '',
    'df = pd.read_csv("'+ds.name.replace(/"/g,'')+'_raw.csv")  # <-- rename your raw export to this, or edit the path',
    '',
    '# 2) Check before you trust it:',
    'print(df.shape); print(df.dtypes); print(df.isna().sum())',
    '',
    '# 3) Save the analysis-ready dataset:',
    'df.to_excel("final_dataset.xlsx", index=False)',
    'df.to_parquet("final_dataset.parquet", index=False)',
    'print("saved", len(df), "rows")',
  ]
  return lines.join('\n')+'\n'
}
export function downloadPythonScript(ds:Dataset, history:string[]){ saveBlob(ds.name+'_v'+ds.version+'_reproduce.py', new Blob([buildPythonScript(ds,history)],{type:'text/x-python'})) }
export function sampleDatasets(): Dataset[] {
  const mk=(name:string, rows:Row[]):Dataset=>({id:uid(), name, source:name+'.csv (sample)', rows, columns:Object.keys(rows[0]||{}), version:1})
  const countries=['Norway','Sweden','Denmark','Finland','Germany','France','Spain']
  const gdp:Row[]=[], pop:Row[]=[], energy:Row[]=[]
  countries.forEach((c,ci)=>{
    for(let y=2000;y<=2024;y+=4){
      const t=y-2000
      gdp.push({Country:c, Year:String(y), GDP_BUSD: Math.round((60+ci*40+t*6+((ci+t)%3)*4)*10)/10, Infl_pct: Math.round((2.5+((ci*7+t*3)%5)*0.4)*10)/10})
      pop.push({Country:c, Year:y, Population_M: Math.round((5+ci*9+t*0.35)*10)/10})
      energy.push({Country:c, Year:y, Energy_TWh: Math.round((20+ci*18+t*1.8)*10)/10, Renew_pct: Math.round((15+ci*4+t*1.1)*10)/10})
    }
  })
  gdp.push({...gdp[3]})
  if(pop[5]) pop[5].Population_M = null
  if(energy[2]) energy[2].Energy_TWh = 'NA'
  return [ mk('GDP_sample', gdp), mk('Population_sample', pop), mk('Energy_sample', energy) ]
}

