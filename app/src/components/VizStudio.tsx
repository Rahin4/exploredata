import { useEffect, useMemo, useState } from 'react'
import { ChartBox, baseOpts, palette } from './charts'
import { profile, type Dataset } from '../lib/data'
import type { RowFilter } from '../lib/filter'
import { toNum, isMissing, pearson, ols, groupStats, crosstab } from '../lib/stats'
import Select from './Select'
type Theme='light'|'dark'
type ChartKind='bar'|'line'|'area'|'scatter'|'pie'|'histogram'|'box'|'heatmap'|'trend'

export default function VizStudio({ds,theme,onPick}:{ds:Dataset;theme:Theme;onPick?:(f:RowFilter)=>void}){
  const numericCols=useMemo(()=>ds.columns.filter(c=>profile(ds,c).type==='numeric'),[ds])
  const catCols=useMemo(()=>ds.columns.filter(c=>{const t=profile(ds,c).type; return t==='categorical'||t==='text'||t==='date'}),[ds])
  const [kind,setKind]=useState<ChartKind>('bar')
  const [xCol,setXCol]=useState(catCols[0]||ds.columns[0]||'')
  const [yCol,setYCol]=useState(numericCols[0]||'')
  const [agg,setAgg]=useState<'count'|'mean'|'sum'|'median'>('count')
  const [topN,setTopN]=useState(12)
  const [scatterY,setScatterY]=useState(numericCols[1]||numericCols[0]||'')
  const [heatA,setHeatA]=useState(catCols[0]||ds.columns[0]||'')
  const [chartH,setChartH]=useState(()=> (typeof window!=='undefined' && window.innerWidth<640 ? 280 : typeof window!=='undefined' && window.innerWidth<900 ? 320 : 390))
  useEffect(()=>{ const onR=()=> setChartH(window.innerWidth<640?280:window.innerWidth<900?320:390); window.addEventListener('resize',onR); return ()=>window.removeEventListener('resize',onR); },[])
  const [heatB,setHeatB]=useState(catCols[1]||catCols[0]||'')

  const grouped=useMemo(()=>{
    if(!xCol) return {labels:[],vals:[] as number[]}
    const map=new Map<string,number[]>()
    ds.rows.forEach(r=>{ const k=isMissing(r[xCol])?'(missing)':String(r[xCol]); if(!map.has(k)) map.set(k,[]); const v=toNum(yCol?r[yCol]:null); if(v!==null) map.get(k)!.push(v); else if(!yCol) map.get(k)!.push(1) })
    let entries=[...map.entries()].map(([label,vals])=>{
      let v:number
      if(!yCol||agg==='count') v=vals.length||map.get(label)!.length
      else if(agg==='sum') v=vals.reduce((a,b)=>a+b,0)
      else if(agg==='median') { const s=[...vals].sort((a,b)=>a-b); v=s.length?s[Math.floor(s.length/2)]:0 }
      else v=vals.length?vals.reduce((a,b)=>a+b,0)/vals.length:0
      return {label,v:Math.round(v*100)/100, rawCount: vals.length}
    })
    // count mode must count rows even when y is numeric
    if(agg==='count'){ const counts=new Map<string,number>(); ds.rows.forEach(r=>{const k=isMissing(r[xCol])?'(missing)':String(r[xCol]); counts.set(k,(counts.get(k)??0)+1)}); entries=entries.map(e=>({...e,v:counts.get(e.label)??e.v})) }
    entries.sort((a,b)=>b.v-a.v)
    const sliced=entries.slice(0,topN)
    return {labels:sliced.map(e=>e.label), vals:sliced.map(e=>e.v), entries:sliced}
  },[ds,xCol,yCol,agg,topN])

  const scatterData=useMemo(()=>{
    if(!xCol||!scatterY) return []
    const pts:[number,number][]=[]
    ds.rows.forEach(r=>{ const a=toNum(r[xCol]), b=toNum(r[scatterY]); if(a!==null&&b!==null) pts.push([a,b]) })
    return pts.slice(0,4000)
  },[ds,xCol,scatterY])

  const regression=useMemo(()=>{
    if(scatterData.length<3) return null
    return ols(scatterData.map(p=>p[0]), scatterData.map(p=>p[1]))
  },[scatterData])
  const corr=useMemo(()=> scatterData.length>=3? pearson(scatterData.map(p=>p[0]), scatterData.map(p=>p[1])):null,[scatterData])

  const heat=useMemo(()=>crosstab(ds.rows,heatA||xCol,heatB||xCol),[ds,heatA,heatB,xCol])

  // Click a bar or pie slice to filter the row tables by that category.
  function handleChartClick(params:any){
    if(!onPick||(kind!=='bar'&&kind!=='pie')) return
    const i=params?.dataIndex; const label=grouped.labels[i]
    if(typeof i!=='number'||label===undefined) return
    const text=String(label)
    onPick({col:xCol,label:text,test:(v:any)=> label==='(missing)' ? (v===null||v===undefined||(typeof v==='string'&&v.trim()==='')) : String(v)===text})
  }

  function option(){
    const b=baseOpts(theme); const pal=palette()
    const commonTooltip={trigger:'axis' as const, axisPointer:{type:'shadow' as const}}
    if(kind==='scatter'){
      const series:any[]=[{name:scatterY,type:'scatter',data:scatterData,symbolSize:7,itemStyle:{color:pal[1],opacity:.75}}]
      if(regression){ const xs=scatterData.map(p=>p[0]); const mn=xs.reduce((a,v)=>Math.min(a,v)), mx=xs.reduce((a,v)=>Math.max(a,v)); const line=[[mn,+(regression.intercept+regression.slope*mn).toFixed(2)],[mx,+(regression.intercept+regression.slope*mx).toFixed(2)]]; series.push({name:'OLS trend',type:'line',data:line,showSymbol:false,lineStyle:{color:pal[0],width:3},itemStyle:{color:pal[0]}}) }
      return {...b,color:pal,tooltip:{trigger:'item',formatter:(p:any)=>`${xCol}: ${p.value[0]}\n${scatterY}: ${p.value[1]}`},grid:{left:16,right:24,top:36,bottom:10,containLabel:true},legend:{textStyle:{color:b.axis},top:0},xAxis:{type:'value',name:xCol,nameTextStyle:{color:b.axis},axisLabel:{color:b.axis},splitLine:{lineStyle:{color:b.grid}}},yAxis:{type:'value',name:scatterY,nameTextStyle:{color:b.axis},axisLabel:{color:b.axis},splitLine:{lineStyle:{color:b.grid}}},series,animationDuration:500}
    }
    if(kind==='pie'){
      return {...b,color:pal,tooltip:{trigger:'item',formatter:(p:any)=>`${p.name}\n${p.value} rows (${p.percent ?? 0}%)`},legend:{orient:'vertical',right:8,top:'middle',textStyle:{color:b.axis},formatter:(n:string)=>n.length>18?n.slice(0,17)+'…':n},series:[{name:xCol,type:'pie',cursor:'pointer',radius:['38%','68%'],center:['38%','52%'],data:grouped.labels.map((l,i)=>({name:l,value:grouped.vals[i]})),label:{color:b.axis,formatter:'{b}: {d}%'}}],animationDuration:600}
    }
    if(kind==='histogram' && yCol){
      const p=profile(ds,yCol)
      return {...b,color:pal,tooltip:{trigger:'axis',axisPointer:{type:'shadow'},formatter:(pr:any)=>`Range: ${p.binLabels[pr[0].dataIndex]}\nRows: ${pr[0].value}`},grid:{left:10,right:16,top:28,bottom:8,containLabel:true},xAxis:{type:'category',data:p.binLabels,axisLabel:{color:b.axis,rotate:28,fontSize: 13, fontWeight: 600},axisLine:{lineStyle:{color:b.grid}}},yAxis:{type:'value',name:'rows',nameTextStyle:{color:b.axis},axisLabel:{color:b.axis},splitLine:{lineStyle:{color:b.grid}}},series:[{name:'rows',type:'bar',data:p.values,itemStyle:{color:pal[1],borderRadius:[5,5,0,0]},label:{show:true,position:'top',color:b.axis,fontSize: 13, fontWeight: 600}}]}
    }
    if(kind==='box' && yCol){
      const gs=groupStats(ds.rows, xCol, yCol)
      const boxData=gs.map(g=>{
        const vals=ds.rows.filter(r=>String(r[xCol])===g.label).map(r=>toNum(r[yCol])).filter(v=>v!==null) as number[]
        const s=[...vals].sort((a,b)=>a-b); const q=(f:number)=>s.length?s[Math.min(s.length-1,Math.floor(f*s.length))]:0
        return [g.min,q(.25),g.median,q(.75),g.max]
      })
      return {...b,color:pal,tooltip:{trigger:'item',formatter:(p:any)=>{const g=gs[p.dataIndex]; return `${g.label} (n=${g.n})\nmin ${g.min} - Q1 ${boxData[p.dataIndex][1]}\nmedian ${g.median} - Q3 ${boxData[p.dataIndex][3]}\nmax ${g.max}\nmean ${g.mean}`}},grid:{left:10,right:16,top:28,bottom:8,containLabel:true},xAxis:{type:'category',data:gs.map(g=>g.label.length>14?g.label.slice(0,13)+'…':g.label),axisLabel:{color:b.axis,rotate:24,fontSize: 13, fontWeight: 600},axisLine:{lineStyle:{color:b.grid}}},yAxis:{type:'value',name:yCol,nameTextStyle:{color:b.axis},axisLabel:{color:b.axis},splitLine:{lineStyle:{color:b.grid}}},series:[{name:yCol,type:'boxplot',data:boxData,itemStyle:{color:pal[2],borderColor:pal[0]}}]}
    }
    if(kind==='heatmap'){
      const data:any[]=[]
      heat.aVals.forEach((a,ai)=>heat.bVals.forEach((bb,bi)=>{ data.push([bi,ai,heat.counts.get(a+'||'+bb)??0]) }))
      const max=Math.max(1,...data.map(d=>d[2]))
      return {...b,tooltip:{formatter:(p:any)=>`${heat.aVals[p.value[1]]} x ${heat.bVals[p.value[0]]}\n${p.value[2]} rows`},grid:{left:10,right:16,top:28,bottom:8,containLabel:true},xAxis:{type:'category',data:heat.bVals.map(s=>s.length>14?s.slice(0,13)+'…':s),axisLabel:{color:b.axis,rotate:24,fontSize: 13, fontWeight: 600},splitArea:{show:false}},yAxis:{type:'category',data:heat.aVals,axisLabel:{color:b.axis,fontSize: 13, fontWeight: 600},splitArea:{show:false}},visualMap:{min:0,max,calculable:true,orient:'horizontal',left:'center',bottom:0,textStyle:{color:b.axis},inRange:{color:['#4C2365','#7F5D99','#9E7EB5','#C4A4DA']}},series:[{name:'rows',type:'heatmap',data,label:{show:true,color:'#fff',fontWeight:700}}]}
    }
    if(kind==='trend' || kind==='line' || kind==='area'){
      const useTime = profile(ds,xCol).type==='date' || /year|date|month|time/i.test(xCol)
      const byKey=new Map<string,number>()
      ds.rows.forEach(r=>{ const k=isMissing(r[xCol])?'(missing)':String(r[xCol]); const v=yCol?toNum(r[yCol]):null; byKey.set(k,(byKey.get(k)??0)+(v??1)) })
      const entries=[...byKey.entries()].sort((a,b2)=> useTime? String(a[0]).localeCompare(String(b2[0])) : b2[1]-a[1]).slice(0,60)
      if(!useTime) entries.sort((a,b2)=>String(a[0]).localeCompare(String(b2[0])))
      return {...b,color:pal,tooltip:{trigger:'axis',formatter:(pr:any)=>`${pr[0].name}\n${pr[0].value} ${yCol?yCol:'rows'}`},grid:{left:10,right:16,top:28,bottom:8,containLabel:true},xAxis:{type:'category',data:entries.map(e=>e[0].length>14?e[0].slice(0,13)+'…':e[0]),axisLabel:{color:b.axis,rotate:26,fontSize: 13, fontWeight: 600},axisLine:{lineStyle:{color:b.grid}}},yAxis:{type:'value',name:yCol||'rows',nameTextStyle:{color:b.axis},axisLabel:{color:b.axis},splitLine:{lineStyle:{color:b.grid}}},series:[{name:yCol||'rows',type:'line',smooth:kind!=='line',areaStyle:kind==='area'?{opacity:.35}:undefined,data:entries.map(e=>Math.round(e[1]*100)/100),symbol:'circle',symbolSize:7,lineStyle:{width:3},label:{show:entries.length<=14,position:'top',color:b.axis,fontSize: 13, fontWeight: 600}}]}
    }
    // default bar
    return {...b,color:pal,tooltip:commonTooltip,grid:{left:10,right:16,top:28,bottom:8,containLabel:true},legend:undefined,xAxis:{type:'category',data:grouped.labels.map(l=>l.length>16?l.slice(0,15)+'…':l),axisLabel:{color:b.axis,rotate:grouped.labels.length>6?28:0,fontSize: 13, fontWeight: 600,interval:0},axisLine:{lineStyle:{color:b.grid}}},yAxis:{type:'value',name:agg==='count'?'rows':(yCol||''),nameTextStyle:{color:b.axis},axisLabel:{color:b.axis},splitLine:{lineStyle:{color:b.grid}}},series:[{name:agg==='count'?'rows':`${agg} of ${yCol}`,type:'bar',cursor:'pointer',data:grouped.vals,itemStyle:{color:pal[0],borderRadius:[5,5,0,0]},label:{show:grouped.vals.length<=10,position:'top',color:b.axis,fontSize: 13, fontWeight: 600,formatter:(p:any)=>Number(p.value).toLocaleString()}}]}
  }
  const kindLabels:Record<ChartKind,string>={bar:'Grouped bars',line:'Line',area:'Area',scatter:'Scatter + trend',pie:'Donut',histogram:'Histogram',box:'Box plot',heatmap:'Heatmap (crosstab)',trend:'Trend over time'}
  const caption = kind==='scatter' ? `Each dot is one row. Trend line = OLS fit. r=${corr??' - '}, R²=${regression?.r2??' - '}, n=${scatterData.length}. Correlation is not causation.`
    : kind==='histogram' ? `Distribution of ${yCol}: rows in each value range, left = low, right = high.`
    : kind==='box' ? `Box = middle 50% (Q1-Q3), line = median, whiskers = min/max for ${yCol} by ${xCol}.`
    : kind==='heatmap' ? `Rows = ${heatA}, columns = ${heatB}. Darker = more rows.`
    : kind==='pie' ? `${agg==='count'?'Row count':agg+' of '+(yCol||'')} by ${xCol} (top ${topN}).`
    : `${agg==='count'?'Row count':agg+' of '+(yCol||'')} by ${xCol}, top ${topN}.`

  return <section className="panel panelspaced">
    <h3>Visualisation studio</h3>
    <p className="muted" style={{marginTop:0}}>Pick a chart, choose what goes on each axis, and read the caption — it tells you exactly what is plotted. Tap any bar or dot (or hover with a mouse) for exact values.</p>
    <div className="vizcontrols">
      <div><label>Chart type</label><Select value={kind} onChange={v=>setKind(v as ChartKind)} options={Object.entries(kindLabels).map(([k,v])=>({value:k,label:v}))} ariaLabel="Chart type" /></div>
      <div><label>X / Category column</label><Select value={xCol} onChange={setXCol} options={ds.columns.map(c=>{const p=profile(ds,c); return {value:c,label:c,badge:p.type}})} ariaLabel="X / Category column" placeholder="Choose a column" /></div>
      <div><label>Y / Value column</label><Select value={yCol} onChange={setYCol} options={[{value:'',label:'Count rows (no value column)',hint:'One bar per row group'},...numericCols.map(c=>({value:c,label:c,badge:'number'}))]} ariaLabel="Y / Value column" placeholder="Count rows" /></div>
      <div><label>Aggregation</label><Select value={agg} onChange={v=>setAgg(v as any)} options={[{value:'count',label:'Count rows',hint:'How many in each group'},{value:'mean',label:'Mean (average)'},{value:'sum',label:'Sum (total)'},{value:'median',label:'Median (middle value)'}]} ariaLabel="Aggregation" /></div>
      <div><label>Top N groups</label><Select value={String(topN)} onChange={v=>setTopN(Number(v))} options={[8,12,20,30].map(n=>({value:String(n),label:'Top '+n,hint:n===8?'Quick overview':n===30?'Show more groups':'Balanced'}))} ariaLabel="Top N groups" /></div>
      {kind==='scatter' && <div><label>Scatter Y column</label><Select value={scatterY} onChange={setScatterY} options={numericCols.map(c=>({value:c,label:c,badge:'number'}))} ariaLabel="Scatter Y column" placeholder="Choose a number column" /></div>}
      {kind==='heatmap' && <><div><label>Heatmap rows</label><Select value={heatA} onChange={setHeatA} options={ds.columns.map(c=>({value:c,label:c,badge:profile(ds,c).type}))} ariaLabel="Heatmap rows" placeholder="Choose rows" /></div><div><label>Heatmap columns</label><Select value={heatB} onChange={setHeatB} options={ds.columns.map(c=>({value:c,label:c,badge:profile(ds,c).type}))} ariaLabel="Heatmap columns" placeholder="Choose columns" /></div></>}
    </div>
    <div className="bigchart"><ChartBox optionKey={kind+xCol+yCol+agg+topN+scatterY+heatA+heatB+ds.version} build={()=>option()} theme={theme} height={chartH} caption={caption} onSelect={handleChartClick} /></div>
    {(kind==='scatter'||kind==='trend') && <p className="readnote">Grouped by <b>{xCol}</b>{yCol?` · ${agg} of ${yCol}`:' · row count'}. {kind==='scatter'&&regression?<span>OLS fit: <b>{scatterY} = {regression.intercept} + {regression.slope}×{xCol}</b> (R² = {regression.r2}, n = {regression.n}). </span>:null}Association is not causation — always check n and missing data.</p>}
  </section>
}


