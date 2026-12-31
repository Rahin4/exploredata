import { useMemo, useRef, useState } from 'react'
import { useReactTable, getCoreRowModel, getFilteredRowModel, flexRender, createColumnHelper } from '@tanstack/react-table'
import { useVirtualizer } from '@tanstack/react-virtual'
import { fmt, numFmt, type Dataset, type Row } from '../lib/data'
import { isMissing } from '../lib/stats'

export default function DetailPreview({ds}:{ds:Dataset}){
  const parentRef=useRef<HTMLDivElement>(null)
  const [filter,setFilter]=useState('')
  const [selected,setSelected]=useState<number|null>(null)
  const [missingOnly,setMissingOnly]=useState(false)
  const helper=useMemo(()=>createColumnHelper<Row>(),[])
  const visibleRows=useMemo(()=>{
    let rows=ds.rows
    if(missingOnly) rows=rows.filter(r=>ds.columns.some(c=>isMissing(r[c])))
    if(filter.trim()){ const f=filter.toLowerCase(); rows=rows.filter(r=>ds.columns.some(c=>String(r[c]??'').toLowerCase().includes(f))) }
    return rows
  },[ds,filter,missingOnly])
  const columns=useMemo(()=>ds.columns.map(c=>helper.accessor((r:Row)=>r[c],{id:c,header:c,cell:(info:any)=>{ const v=info.getValue(); return isMissing(v)?<span className="missingcell" style={{padding:'1px 6px',borderRadius:6}}>missing</span>:fmt(v)}})),[ds])
  const table=useReactTable({data:visibleRows,columns,getCoreRowModel:getCoreRowModel(),getFilteredRowModel:getFilteredRowModel()})
  const rows=table.getRowModel().rows
  const virt=useVirtualizer({count:rows.length,getScrollElement:()=>parentRef.current,estimateSize:()=>34,overscan:14})
  const selectedRow=selected!==null? ds.rows[selected]:null
  const missingCells=useMemo(()=>ds.rows.reduce((a,r)=>a+ds.columns.filter(c=>isMissing(r[c])).length,0),[ds])
  return <section className="panel panelspaced">
    <h3>Detailed data preview — {ds.name}</h3>
    <p className="muted" style={{marginTop:0}}>Search every cell, highlight rows with missing values, and <b>click any row to inspect all its columns</b> below. Tap or click any row for the full value of every cell. {numFmt(ds.rows.length)} rows · {ds.columns.length} columns · {numFmt(missingCells)} missing cells total.</p>
    <div className="detailbar">
      <input type="search" placeholder="Search any cell (e.g. 2020, Alpha, 404)…" value={filter} onChange={e=>setFilter(e.target.value)} aria-label="Search preview" />
      <label className="checkrow" style={{display:'flex',gap:6,alignItems:'center',textTransform:'none',letterSpacing:0,fontSize:13,margin:0,color:'var(--text)'}}><input type="checkbox" checked={missingOnly} onChange={e=>setMissingOnly(e.target.checked)} /> Rows with missing values only</label>
      <span className="chip">{numFmt(visibleRows.length)} of {numFmt(ds.rows.length)} rows shown</span>
      {filter && <button className="btn secondary" onClick={()=>setFilter('')}>Clear search</button>}
    </div>
    <div ref={parentRef} className="tablewrap" style={{height:380}}>
      <div style={{height:virt.getTotalSize()+38,position:'relative',minWidth:Math.max(640,ds.columns.length*150)}}>
        <table><thead><tr>{table.getHeaderGroups()[0]?.headers.map((h:any,hi:number)=><th key={h.id} className={hi===0?'stickyfirst':undefined} style={{minWidth:140}} title={String(h.column.columnDef.header)}>{flexRender(h.column.columnDef.header,h.getContext())}</th>)}</tr></thead>
        <tbody>{virt.getVirtualItems().map(v=>{ const row=rows[v.index]; const origIdx=ds.rows.indexOf(row.original as Row); const isSel=selected===origIdx;
          return <tr key={row.id} className={isSel?'selectedrow':''} style={{position:'absolute',top:v.start+38,left:0,right:0,display:'flex',cursor:'pointer'}} onClick={()=>setSelected(origIdx)} title="Tap to inspect this row">{row.getVisibleCells().map((cell:any,ci:number)=><td key={cell.id} className={ci===0?'stickyfirst':undefined} style={{minWidth:140,flex:'1 0 auto'}} title={fmt(cell.getValue())}>{flexRender(cell.column.columnDef.cell,cell.getContext())}</td>)}</tr> })}</tbody></table>
      </div>
    </div>
    {visibleRows.length===0 && <p className="muted">No rows match. Clear the search or turn off "missing only".</p>}
    {selectedRow && <div className="rowdetail"><h4 style={{margin:'0 0 8px'}}>Row #{(selected??0)+1} — full record</h4><div className="kvgrid">{ds.columns.map(c=><div key={c}><small>{c}</small><b>{isMissing(selectedRow[c])?<span className="bad">missing</span>:fmt(selectedRow[c])}</b><div className="muted" style={{fontSize:12.5}}>{typeof selectedRow[c]}</div></div>)}</div><button className="btn secondary" style={{marginTop:10}} onClick={()=>setSelected(null)}>Close row detail</button></div>}
    {!selectedRow && <p className="muted">Tip: click a row above to see every column of that record, including which cells are missing.</p>}
  </section>
}

