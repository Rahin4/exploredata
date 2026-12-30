import { useEffect, useRef } from 'react'
import * as echarts from 'echarts'
type Theme = 'light' | 'dark'
function axisColors(theme: Theme) { return { axis: theme === 'dark' ? '#dbe7f5' : '#475569', grid: theme === 'dark' ? 'rgba(255,255,255,.20)' : '#d5dde8' } }
export function Callout({ kind, title, children, style }: { kind: 'warn' | 'info' | 'ok' | 'tip' | 'next'; title?: string; children: React.ReactNode; style?: React.CSSProperties }) {
  const icon = kind === 'warn' ? '⚠' : kind === 'ok' ? '✓' : kind === 'tip' ? '💡' : kind === 'next' ? '🎯' : 'ℹ'
  const label = title ?? (kind === 'warn' ? 'Heads up' : kind === 'ok' ? 'Good slice' : kind === 'tip' ? 'Tip' : kind === 'next' ? 'Next step' : 'Good to know')
  return <div className={'callout callout-' + kind} role={kind === 'warn' ? 'alert' : 'status'} style={style}><span className="callout-icon" aria-hidden="true">{icon}</span><div className="callout-body"><span className="callout-title">{label}</span><div className="callout-text">{children}</div></div></div>
}
export function VerdictCard({ title = '🔬 Result', badge, badgeClass = 'dir-rising', stats, next, children, style }: { title?: string; badge?: string; badgeClass?: string; stats?: React.ReactNode; next?: string; children: React.ReactNode; style?: React.CSSProperties }) {
  return <div className="readingcard" style={style}>
    <div className="readinghead"><span className="readingtitle">{title}</span>{badge && <span className={'dirbadge ' + badgeClass}>{badge}</span>}{stats}</div>
    <p className="readingtext">{children}</p>
    {next && <div className="nextstep"><span aria-hidden="true">➜</span><span><b>Next step:</b> {next}</span></div>}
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
    opt.tooltip = { ...(opt.tooltip || {}), renderMode: 'richText' }
    chart.setOption(opt)
    chart.on('click', (p: any) => { if (selRef.current) selRef.current(p) })
    const ro = new ResizeObserver(() => chart.resize()); ro.observe(ref.current)
    return () => { ro.disconnect(); chart.dispose() }
  }, [optionKey, theme])
  function download() { if (ref.current) downloadChartPNG(ref.current, title || optionKey.replace(/[^a-z0-9-_]+/gi, '_') || 'chart') }
  return <div><div ref={ref} style={{ height, width: '100%' }} />{caption && <div className="chartcaption" style={{ textAlign: 'left' }}>{caption}</div>}<div style={{ marginTop: 4 }}><button className="linkbtn" onClick={download} aria-label="Download this chart as PNG">Download this chart (PNG)</button></div></div>
}
export function baseOpts(theme: Theme) { const c = axisColors(theme); return { axis: c.axis, grid: c.grid, text: theme === 'dark' ? '#f8fafc' : '#14213a', tooltip: theme === 'dark' ? { renderMode: 'richText', backgroundColor: '#17263f', borderColor: '#42567d', textStyle: { color: '#f8fafc', fontFamily: 'Inter, system-ui, sans-serif' } } : { renderMode: 'richText', backgroundColor: '#ffffff', borderColor: '#cbd5e1', textStyle: { color: '#14213a', fontFamily: 'Inter, system-ui, sans-serif' } } } }
export function palette() { return ['#1D356D', '#52366F', '#86396E', '#C23E73', '#2b4c9b', '#7a5296', '#a8558a', '#e05a8a'] }
export function downloadChartPNG(el: HTMLElement | null, name: string) {
  if (!el) return
  const canvas = el.querySelector('canvas') as HTMLCanvasElement | null
  const a = document.createElement('a')
  if (canvas) { a.href = canvas.toDataURL('image/png'); a.download = name.replace(/[^a-z0-9-_]+/gi, '_') + '.png'; a.click(); return }
  const svg = el.querySelector('svg')
  if (svg) { const blob = new Blob([new XMLSerializer().serializeToString(svg)], { type: 'image/svg+xml' }); a.href = URL.createObjectURL(blob); a.download = name.replace(/[^a-z0-9-_]+/gi, '_') + '.svg'; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 2000) }
}
