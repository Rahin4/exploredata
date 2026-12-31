import { useEffect, useRef } from 'react'
import * as echarts from 'echarts'
type Theme = 'light' | 'dark'
function axisColors(theme: Theme) { return { axis: theme === 'dark' ? '#f2e9fc' : '#3d1f59', grid: theme === 'dark' ? 'rgba(255,255,255,.18)' : '#ddd0e8' } }
export function Callout({ kind, title, children, style }: { kind: 'warn' | 'info' | 'ok' | 'tip' | 'next'; title?: string; children: React.ReactNode; style?: React.CSSProperties }) {
  const path = kind === 'warn' ? '<path d="M12 4 3.5 19h17L12 4z" /><path d="M12 10v4.5" /><path d="M12 17.2v.01" />'
    : kind === 'ok' ? '<path d="M4.5 12.5 9.5 17.5 19.5 6.5" />'
    : kind === 'tip' ? '<path d="M9 18h6M10 21h4" /><path d="M12 3a6 6 0 0 0-3.5 10.9c.7.5 1 1 1 2.1h5c0-1.1.3-1.6 1-2.1A6 6 0 0 0 12 3z" />'
    : kind === 'next' ? '<path d="M4 12h15m0 0-6-6m6 6-6 6" />'
    : '<circle cx="12" cy="12" r="8.5" /><path d="M12 11v5" /><path d="M12 7.8v.01" />'
  const label = title ?? (kind === 'warn' ? 'Heads up' : kind === 'ok' ? 'Good slice' : kind === 'tip' ? 'Tip' : kind === 'next' ? 'Next step' : 'Good to know')
  return <div className={'callout callout-' + kind} role={kind === 'warn' ? 'alert' : 'status'} style={style}><span className="callout-icon" aria-hidden="true"><svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">{path}</svg></span><div className="callout-body"><span className="callout-title">{label}</span><div className="callout-text">{children}</div></div></div>
}
export function VerdictCard({ title = 'Result', badge, badgeClass = 'dir-rising', stats, next, children, style }: { title?: string; badge?: string; badgeClass?: string; stats?: React.ReactNode; next?: string; children: React.ReactNode; style?: React.CSSProperties }) {
  return <div className="readingcard" style={style}>
    <div className="readinghead"><span className="readingtitle">{title}</span>{badge && <span className={'dirbadge ' + badgeClass}>{badge}</span>}{stats}</div>
    <p className="readingtext">{children}</p>
    {next && <div className="nextstep"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M4 12h15m0 0-6-6m6 6-6 6" /></svg><span><b>Next step:</b> {next}</span></div>}
  </div>
}
export function ChartBox({ optionKey, build, theme, height = 380, caption, onSelect, title }: { optionKey: string; build: (theme: Theme) => any; theme: Theme; height?: number; caption?: string; onSelect?: (params: any) => void; title?: string }) {
  const ref = useRef<HTMLDivElement>(null)
  const selRef = useRef(onSelect); selRef.current = onSelect
  const buildRef = useRef(build); buildRef.current = build
  useEffect(() => {
    if (!ref.current) return
    const chart = echarts.init(ref.current)
    const opt = buildRef.current(theme)
    // baseOpts carries colour helpers (axis/grid/text) that some options spread in.
    // ECharts expects "grid" to be an object, so replace a colour string with a default grid.
    if (typeof opt.grid === 'string') opt.grid = { left: 10, right: 16, top: 28, bottom: 8, containLabel: true }
    delete opt.axis; delete opt.text
    // Text-only tooltips: data values never become HTML, so a file cannot inject markup.
    // Readability pass: enforce a minimum text size/weight on every chart text element
    const bumpText = (o: any) => { if (!o || typeof o !== 'object') return; for (const k of ['axisLabel','nameTextStyle','label','textStyle','title']) { const v = o[k]; if (v && typeof v === 'object' && !Array.isArray(v)) { if (typeof v.fontSize === 'number' && v.fontSize < 13) v.fontSize = 13; if (v.fontSize === undefined && (k === 'axisLabel' || k === 'nameTextStyle' || k === 'label' || k === 'textStyle')) v.fontSize = 13; if (k === 'axisLabel' && (v.fontWeight === undefined || v.fontWeight === 400)) v.fontWeight = 600; if (k === 'label' && v.show && v.fontWeight === undefined) v.fontWeight = 700; } } }
    bumpText(opt); bumpText(opt.xAxis); bumpText(opt.yAxis); bumpText(opt.title); if (opt.legend) bumpText(opt.legend); bumpText(opt.tooltip); if (Array.isArray(opt.series)) opt.series.forEach((s: any) => { bumpText(s); bumpText(s.label); })
    if (opt.legend && opt.legend.textStyle && opt.legend.textStyle.fontSize === undefined) opt.legend.textStyle.fontSize = 13
    opt.tooltip = { ...(opt.tooltip || {}), renderMode: 'richText' }
    chart.setOption(opt)
    chart.on('click', (p: any) => { if (selRef.current) selRef.current(p) })
    const ro = new ResizeObserver(() => chart.resize()); ro.observe(ref.current)
    return () => { ro.disconnect(); chart.dispose() }
  }, [optionKey, theme])
  function download() { if (ref.current) downloadChartPNG(ref.current, title || optionKey.replace(/[^a-z0-9-_]+/gi, '_') || 'chart') }
  return <div><div ref={ref} style={{ height, width: '100%' }} />{caption && <div className="chartcaption" style={{ textAlign: 'left' }}>{caption}</div>}<div style={{ marginTop: 4 }}><button className="linkbtn" onClick={download} aria-label="Download this chart as PNG">Download this chart (PNG)</button></div></div>
}
export function baseOpts(theme: Theme) { const c = axisColors(theme); return { axis: c.axis, grid: c.grid, text: theme === 'dark' ? '#ffffff' : '#22102f', tooltip: theme === 'dark' ? { renderMode: 'richText', backgroundColor: '#241636', borderColor: '#513b73', textStyle: { color: '#ffffff', fontFamily: 'Onest, system-ui, sans-serif', fontSize: 14 } } : { renderMode: 'richText', backgroundColor: '#ffffff', borderColor: '#ddd0e8', textStyle: { color: '#22102f', fontFamily: 'Onest, system-ui, sans-serif', fontSize: 14 } } } }
export function palette() { return ['#4C2365', '#7F5D99', '#9E7EB5', '#C4A4DA', '#5b2d82', '#8a6bb0', '#a98cc4', '#d3bce8'] }
export function downloadChartPNG(el: HTMLElement | null, name: string) {
  if (!el) return
  const canvas = el.querySelector('canvas') as HTMLCanvasElement | null
  const a = document.createElement('a')
  if (canvas) { a.href = canvas.toDataURL('image/png'); a.download = name.replace(/[^a-z0-9-_]+/gi, '_') + '.png'; a.click(); return }
  const svg = el.querySelector('svg')
  if (svg) { const blob = new Blob([new XMLSerializer().serializeToString(svg)], { type: 'image/svg+xml' }); a.href = URL.createObjectURL(blob); a.download = name.replace(/[^a-z0-9-_]+/gi, '_') + '.svg'; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 2000) }
}
