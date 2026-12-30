export type Row = Record<string, any>
export function isMissing(v:any){return v===null||v===undefined||v===''||(typeof v==='string'&&v.trim()==='')}
export function toNum(v:any){ if(isMissing(v)) return null; const n=Number(v); return isNaN(n)?null:n }
export function pearson(xs:number[], ys:number[]): number|null {
  const n=xs.length; if(n<3) return null
  const mx=xs.reduce((a,b)=>a+b,0)/n, my=ys.reduce((a,b)=>a+b,0)/n
  let num=0, dx=0, dy=0
  for(let i=0;i<n;i++){ const a=xs[i]-mx, b=ys[i]-my; num+=a*b; dx+=a*a; dy+=b*b }
  const den=Math.sqrt(dx*dy); if(!den) return null
  return Math.round(num/den*1000)/1000
}
export function ols(xs:number[], ys:number[]){
  const n=xs.length; if(n<3) return null
  const mx=xs.reduce((a,b)=>a+b,0)/n, my=ys.reduce((a,b)=>a+b,0)/n
  let sxy=0,sxx=0
  for(let i=0;i<n;i++){ sxy+=(xs[i]-mx)*(ys[i]-my); sxx+=(xs[i]-mx)**2 }
  if(!sxx) return null
  const slope=sxy/sxx, intercept=my-slope*mx
  const preds=xs.map(x=>intercept+slope*x)
  const ssRes=ys.reduce((a,y,i)=>a+(y-preds[i])**2,0), ssTot=ys.reduce((a,y)=>a+(y-my)**2,0)
  const r2=ssTot?Math.round((1-ssRes/ssTot)*1000)/1000:0
  return {slope:Math.round(slope*10000)/10000, intercept:Math.round(intercept*10000)/10000, r2, n, preds:preds.map(v=>Math.round(v*100)/100)}
}
export function groupStats(rows:Row[], groupCol:string, valCol:string){
  const groups=new Map<string, number[]>()
  rows.forEach(r=>{ const g=isMissing(r[groupCol])?'(missing)':String(r[groupCol]); const v=toNum(r[valCol]); if(v===null) return; if(!groups.has(g)) groups.set(g,[]); groups.get(g)!.push(v) })
  return [...groups.entries()].map(([label,vals])=>{
    const s=[...vals].sort((a,b)=>a-b); const mean=s.reduce((a,b)=>a+b,0)/s.length
    const variance=s.length>1? s.reduce((a,b)=>a+(b-mean)**2,0)/(s.length-1):0
    return {label, n:s.length, mean:Math.round(mean*100)/100, median:s[Math.floor(s.length/2)], std:Math.round(Math.sqrt(variance)*100)/100, min:s[0], max:s[s.length-1]}
  }).sort((a,b)=>b.n-a.n).slice(0,12)
}
export function crosstab(rows:Row[], aCol:string, bCol:string){
  const aVals=[...new Set(rows.map(r=>isMissing(r[aCol])?'(missing)':String(r[aCol])))].slice(0,8)
  const bVals=[...new Set(rows.map(r=>isMissing(r[bCol])?'(missing)':String(r[bCol])))].slice(0,8)
  const counts=new Map<string,number>()
  rows.forEach(r=>{ const k=(isMissing(r[aCol])?'(missing)':String(r[aCol]))+'||'+(isMissing(r[bCol])?'(missing)':String(r[bCol])); counts.set(k,(counts.get(k)??0)+1) })
  return {aVals,bVals,counts}
}
export function topPairs(rows:Row[], numericCols:string[], limit=6){
  const out:{a:string;b:string;r:number;n:number}[]=[]
  for(let i=0;i<numericCols.length;i++) for(let j=i+1;j<numericCols.length;j++){
    const xs:number[]=[],ys:number[]=[]
    rows.forEach(r=>{ const a=toNum(r[numericCols[i]]), b=toNum(r[numericCols[j]]); if(a!==null&&b!==null){xs.push(a);ys.push(b)} })
    const r=pearson(xs,ys); if(r!==null) out.push({a:numericCols[i],b:numericCols[j],r,n:xs.length})
  }
  return out.sort((x,y)=>Math.abs(y.r)-Math.abs(x.r)).slice(0,limit)
}