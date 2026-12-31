import { useMemo, useState } from 'react'
import { ChartBox, VerdictCard, baseOpts, palette } from './charts'
import { type Dataset, profile, numFmt } from '../lib/data'
import { toNum, pearson, ols, groupStats, topPairs } from '../lib/stats'
import Select from './Select'
type Theme='light'|'dark'

export default function AnalysisPanel({ds,theme}:{ds:Dataset;theme:Theme}){
  const numericCols=useMemo(()=>ds.columns.filter(c=>profile(ds,c).type==='numeric'),[ds])
  const catCols=useMemo(()=>ds.columns.filter(c=>{const t=profile(ds,c).type;return t==='categorical'||t==='text'}),[ds])
  const [corrA,setCorrA]=useState(numericCols[0]||'')
  const [corrB,setCorrB]=useState(numericCols[1]||numericCols[0]||'')
  const [groupCol,setGroupCol]=useState(catCols[0]||ds.columns[0]||'')
  const [valCol,setValCol]=useState(numericCols[0]||'')
  const [showAll,setShowAll]=useState(false)

  const pairs=useMemo(()=>topPairs(ds.rows,numericCols,8),[ds,numericCols])
  const corr=useMemo(()=>{ if(!corrA||!corrB) return null; const xs:number[]=[],ys:number[]=[]; ds.rows.forEach(r=>{const a=toNum(r[corrA]),b=toNum(r[corrB]); if(a!==null&&b!==null){xs.push(a);ys.push(b)}}); const r=pearson(xs,ys); const reg=ols(xs,ys); return {r,n:xs.length,reg,xs,ys} },[ds,corrA,corrB])
  const groups=useMemo(()=> valCol&&groupCol? groupStats(ds.rows,groupCol,valCol):[],[ds,groupCol,valCol])
  const b=baseOpts(theme); const pal=palette()

  function corrOption(){
    if(!corr||corr.n<3) return {...b,series:[]}
    const pts=corr.xs.map((x,i)=>[x,corr.ys[i]])
    const series:any[]=[{name:corrB,type:'scatter',data:pts,symbolSize:7,itemStyle:{color:pal[1],opacity:.75}}]
    if(corr.reg){ const mn=corr.xs.reduce((a,v)=>Math.min(a,v)),mx=corr.xs.reduce((a,v)=>Math.max(a,v)); series.push({name:'OLS trend',type:'line',data:[[mn,+(corr.reg.intercept+corr.reg.slope*mn).toFixed(2)],[mx,+(corr.reg.intercept+corr.reg.slope*mx).toFixed(2)]],showSymbol:false,lineStyle:{color:pal[0],width:3}}) }
    return {...b,color:pal,tooltip:{trigger:'item',formatter:(p:any)=>`${corrA}: ${p.value[0]}\n${corrB}: ${p.value[1]}`},grid:{left:14,right:22,top:34,bottom:8,containLabel:true},legend:{textStyle:{color:b.axis},top:0},xAxis:{type:'value',name:corrA,nameTextStyle:{color:b.axis},axisLabel:{color:b.axis},splitLine:{lineStyle:{color:b.grid}}},yAxis:{type:'value',name:corrB,nameTextStyle:{color:b.axis},axisLabel:{color:b.axis},splitLine:{lineStyle:{color:b.grid}}},series}
  }
  function groupOption(){
    return {...b,color:pal,tooltip:{trigger:'axis',axisPointer:{type:'shadow'},formatter:(pr:any)=>{const g=groups[pr[0].dataIndex]; return `${g.label}\nmean ${g.mean} - median ${g.median}\nn=${g.n}`}},grid:{left:10,right:16,top:28,bottom:8,containLabel:true},xAxis:{type:'category',data:groups.map(g=>g.label.length>14?g.label.slice(0,13)+'…':g.label),axisLabel:{color:b.axis,rotate:24,fontSize: 13, fontWeight: 600},axisLine:{lineStyle:{color:b.grid}}},yAxis:{type:'value',name:`mean ${valCol}`,nameTextStyle:{color:b.axis},axisLabel:{color:b.axis},splitLine:{lineStyle:{color:b.grid}}},series:[{name:'mean',type:'bar',data:groups.map(g=>g.mean),itemStyle:{color:pal[0],borderRadius:[5,5,0,0]},label:{show:true,position:'top',color:b.axis,fontSize: 13, fontWeight: 600}}]}
  }
  function corrMatrixOption(){
    const cols=numericCols.slice(0,8); const data:any[]=[]; let min=1,max=-1
    cols.forEach((a,i)=>cols.forEach((bb,j)=>{ const xs:number[]=[],ys:number[]=[]; ds.rows.forEach(r=>{const x=toNum(r[a]),y=toNum(r[bb]); if(x!==null&&y!==null){xs.push(x);ys.push(y)}}); const r=a===bb?1:(pearson(xs,ys)??0); data.push([j,i,Math.round(r*100)/100]); min=Math.min(min,r); max=Math.max(max,r) }))
    return {...b,tooltip:{formatter:(p:any)=>`${cols[p.value[1]]} x ${cols[p.value[0]]}\nr = ${p.value[2]}`},grid:{left:8,right:8,top:22,bottom:52,containLabel:true},xAxis:{type:'category',data:cols.map(c=>c.length>12?c.slice(0,11)+'…':c),axisLabel:{color:b.axis,rotate:26,fontSize: 13, fontWeight: 600},splitArea:{show:false}},yAxis:{type:'category',data:cols,axisLabel:{color:b.axis,fontSize: 13, fontWeight: 600},splitArea:{show:false}},visualMap:{min:-1,max:1,calculable:true,orient:'horizontal',left:'center',bottom:0,textStyle:{color:b.axis},inRange:{color:['#7F5D99','#ddd0e8','#4C2365']}},series:[{type:'heatmap',data,label:{show:true,color:b.text,fontSize: 13, fontWeight: 600,formatter:(p:any)=>p.value[2].toFixed(2)}}]}
  }

  return <>
    <section className="panel panelspaced"><h3>Analyse lab — relationships, groups and correlation</h3>
      <p className="muted" style={{marginTop:0}}>Everything here shows <b>n</b> (rows used) and says what was excluded. Association is not causation.</p>
      <div className="analysisgrid">
        <div>
          <div className="vizcontrols two">
            <div><label>Variable X (numeric)</label><Select value={corrA} onChange={setCorrA} options={numericCols.map(c=>({value:c,label:c,badge:'number'}))} ariaLabel="Variable X" placeholder="Choose a number column" /></div>
            <div><label>Variable Y (numeric)</label><Select value={corrB} onChange={setCorrB} options={numericCols.map(c=>({value:c,label:c,badge:'number'}))} ariaLabel="Variable Y" placeholder="Choose a number column" /></div>
          </div>
          <ChartBox optionKey={'corr'+corrA+corrB+ds.version} build={()=>corrOption()} theme={theme} height={330} caption={corr?`Scatter of ${corrB} vs ${corrA}. Dots = rows with both values.`:'Pick two numeric columns.'} />
          {corr && <div className="readingcard" style={{marginTop:8}}>
            <div className="readinghead"><span className="readingtitle">Verdict</span><span className={'dirbadge ' + (corr.r===null?'dir-flat':Math.abs(corr.r)>=.7?'dir-rising':Math.abs(corr.r)>=.4?'dir-flat':'dir-falling')}>{corr.r===null?'Not enough data':Math.abs(corr.r)>=.7?'Strong':Math.abs(corr.r)>=.4?'Moderate':Math.abs(corr.r)>=.2?'Weak':'Very weak'}</span><span className="chip">Pearson r = <b>{corr.r??'—'}</b></span><span className="chip">n = {corr.n.toLocaleString()} rows</span>{corr.reg && <span className="chip">OLS: {corrB} = {corr.reg.intercept} + {corr.reg.slope}×{corrA}</span>}<span className="chip">R² = {corr.reg?.r2??'—'}</span></div>
            <p className="readingtext">{corr.r===null?'Not enough paired numeric rows to judge this pair.':Math.abs(corr.r)>=.7?<span>Strong linear association between <b>{corrA}</b> and <b>{corrB}</b> — worth modelling.</span>:Math.abs(corr.r)>=.4?'Moderate linear association — worth a closer look in the scatter.':Math.abs(corr.r)>=.2?'Weak linear association — treat with caution.':'Very weak / no linear association — do not build a story on this pair.'} Excludes rows missing either value.</p>
            <div className="nextstep"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M4 12h15m0 0-6-6m6 6-6 6" /></svg><span><b>Next step:</b> {corr.r===null?'Pick columns with more paired values, or fill gaps in Clean.':Math.abs(corr.r)>=.7?'Try a regression in Tests, and look for a third column that might explain both.':Math.abs(corr.r)>=.4?'Check the scatter for a curve or a few extreme rows driving the link.':'Try another pair from the ranked list below.'}</span></div>
          </div>}
        </div>
        <div>
          <div className="vizcontrols two">
            <div><label>Group by</label><Select value={groupCol} onChange={setGroupCol} options={ds.columns.map(c=>({value:c,label:c,badge:profile(ds,c).type}))} ariaLabel="Group by" placeholder="Choose a column" /></div>
            <div><label>Value column</label><Select value={valCol} onChange={setValCol} options={numericCols.map(c=>({value:c,label:c,badge:'number'}))} ariaLabel="Value column" placeholder="Choose a number column" /></div>
          </div>
          <ChartBox optionKey={'grp'+groupCol+valCol+ds.version} build={()=>groupOption()} theme={theme} height={330} caption={`Mean ${valCol} in each ${groupCol} group. Bar labels = mean.`} />
          {groups.length>0 && (()=>{ const hi=groups.reduce((a,g)=>g.mean>a.mean?g:a,groups[0]); const lo=groups.reduce((a,g)=>g.mean<a.mean?g:a,groups[0]); return <VerdictCard title="Group comparison" badge={'Highest: '+hi.label} next={'Run a Welch t-test or ANOVA in the Tests tab to check whether this gap is likely beyond chance.'} style={{marginTop:8}}>Mean <b>{valCol}</b> is highest in <b>{hi.label}</b> ({numFmt(hi.mean)}) and lowest in <b>{lo.label}</b> ({numFmt(lo.mean)}) — a spread of <b>{numFmt(hi.mean-lo.mean)}</b> across {groups.length} groups.</VerdictCard> })()}
          {groups.length>0 && <div className="statstable" style={{display:'block',overflowX:'auto'}}><table className="statstable"><thead><tr><th>{groupCol}</th><th>n</th><th>Mean</th><th>Median</th><th>Std</th><th>Min</th><th>Max</th></tr></thead><tbody>{groups.slice(0,showAll?groups.length:6).map(g=><tr key={g.label}><td>{g.label}</td><td>{g.n}</td><td>{numFmt(g.mean)}</td><td>{numFmt(g.median)}</td><td>{numFmt(g.std)}</td><td>{numFmt(g.min)}</td><td>{numFmt(g.max)}</td></tr>)}</tbody></table>{groups.length>6&&<button className="btn secondary" style={{marginTop:8}} onClick={()=>setShowAll(s=>!s)}>{showAll?'Show fewer':'Show all groups'}</button>}</div>}
        </div>
      </div>
    </section>
    <section className="panel panelspaced"><h3>Strongest numeric relationships</h3>
      {pairs.length? <div>{pairs.map(p=><span key={p.a+p.b} className="chip pairchip">{p.a} × {p.b}: r={p.r} (n={p.n.toLocaleString()})</span>)}<p className="seclabel">Ranked by |r| · always check the scatter above before interpreting</p></div> : <p className="muted">Need at least two numeric columns with paired values.</p>}
      {numericCols.length>=2 && <><ChartBox optionKey={'matrix'+ds.version+numericCols.join(',')} build={()=>corrMatrixOption()} theme={theme} height={340} caption="Correlation heatmap: 1.00 = perfect positive, −1.00 = perfect negative, 0 = no linear link. Diagonal is each column with itself." /></>}
    </section>
  </>
}
