import { useEffect, useMemo, useRef, useState, type CSSProperties } from 'react'

export interface SelectOption { value: string; label?: string; hint?: string; badge?: string }
export type SelectEntry = string | SelectOption

interface Props {
  id?: string; value: string; onChange: (v: string) => void; options: SelectEntry[];
  placeholder?: string; disabled?: boolean; searchable?: boolean; searchPlaceholder?: string;
  ariaLabel?: string; style?: CSSProperties; className?: string; emptyText?: string;
}

function norm(o: SelectEntry): SelectOption { return typeof o === 'string' ? { value: o, label: o } : { ...o, label: o.label ?? o.value } }

export default function Select({ id, value, onChange, options, placeholder = 'Choose…', disabled, searchable, searchPlaceholder = 'Search…', ariaLabel, style, className = '', emptyText = 'No matches' }: Props) {
  const opts = useMemo(() => options.map(norm), [options])
  const [open, setOpen] = useState(false)
  const [up, setUp] = useState(false)
  const [query, setQuery] = useState('')
  const [active, setActive] = useState(0)
  const rootRef = useRef<HTMLDivElement>(null)
  const btnRef = useRef<HTMLButtonElement>(null)
  const searchRef = useRef<HTMLInputElement>(null)
  const listRef = useRef<HTMLUListElement>(null)
  const canSearch = searchable ?? opts.length > 8
  const selected = opts.find(o => o.value === value)
  const filtered = useMemo(() => { const q = query.trim().toLowerCase(); if (!q || !canSearch) return opts; return opts.filter(o => (o.label + ' ' + (o.hint ?? '') + ' ' + (o.badge ?? '')).toLowerCase().includes(q)) }, [opts, query, canSearch])

  useEffect(() => { if (!open) return; const onDoc = (e: MouseEvent) => { if (rootRef.current && !rootRef.current.contains(e.target as Node)) setOpen(false) }; document.addEventListener('mousedown', onDoc); return () => document.removeEventListener('mousedown', onDoc) }, [open])
  useEffect(() => { if (open) { setQuery(''); const i = Math.max(0, filtered.findIndex(o => o.value === value)); setActive(filtered.length ? i : 0); const r = rootRef.current?.getBoundingClientRect(); if (r) setUp(window.innerHeight - r.bottom < 360 && r.top > 360); if (canSearch) requestAnimationFrame(() => searchRef.current?.focus()) } }, [open]) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { listRef.current?.querySelector('[data-active="true"]')?.scrollIntoView({ block: 'nearest' }) }, [active, open])

  const choose = (v: string) => { onChange(v); setOpen(false); btnRef.current?.focus() }
  const onKeyDown = (e: React.KeyboardEvent) => {
    if (disabled) return
    if (!open && (e.key === 'ArrowDown' || e.key === 'ArrowUp' || e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); setOpen(true); return }
    if (!open) return
    if (e.key === 'Escape') { e.preventDefault(); setOpen(false); btnRef.current?.focus() }
    else if (e.key === 'ArrowDown') { e.preventDefault(); setActive(a => Math.min(filtered.length - 1, a + 1)) }
    else if (e.key === 'ArrowUp') { e.preventDefault(); setActive(a => Math.max(0, a - 1)) }
    else if (e.key === 'Enter') { e.preventDefault(); const o = filtered[active]; if (o) choose(o.value) }
  }
  return (
    <div className={'dd ' + className} ref={rootRef} style={style} onKeyDown={onKeyDown}>
      <button ref={btnRef} type="button" id={id} className={'dd-trigger' + (open ? ' open' : '')} disabled={disabled} aria-haspopup="listbox" aria-expanded={open} aria-label={ariaLabel} onClick={() => !disabled && setOpen(o => !o)}>
        <span className="dd-label">
          {selected ? <><span className="dd-value">{selected.label}</span>{selected.hint && <span className="dd-hint-inline">· {selected.hint}</span>}</> : <span className="dd-placeholder">{placeholder}</span>}
        </span>
        <span className="dd-right">{selected?.badge && <span className="dd-badge">{selected.badge}</span>}<span className="dd-chevron" aria-hidden="true">▾</span></span>
      </button>
      {open && (
        <div className={'dd-menu' + (up ? ' dd-up' : '')} role="listbox" aria-activedescendant={filtered[active] ? 'dd-opt-' + filtered[active].value : undefined}>
          {canSearch && <div className="dd-search"><input ref={searchRef} value={query} placeholder={searchPlaceholder} onChange={e => { setQuery(e.target.value); setActive(0) }} aria-label="Search options" /></div>}
          {filtered.length ? (
            <ul className="dd-list" ref={listRef}>
              {filtered.map((o, i) => (
                <li key={o.value} id={'dd-opt-' + o.value} role="option" aria-selected={o.value === value} data-active={i === active} className={'dd-option' + (o.value === value ? ' selected' : '') + (i === active ? ' active' : '')} onMouseEnter={() => setActive(i)} onClick={() => choose(o.value)}>
                  <span className="dd-option-main"><span className="dd-option-label">{o.label}</span>{o.hint && <span className="dd-option-hint">{o.hint}</span>}</span>
                  {o.badge && <span className="dd-badge">{o.badge}</span>}
                  <span className="dd-check" aria-hidden="true">{o.value === value ? <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M4.5 12.5 9.5 17.5 19.5 6.5" /></svg> : ''}</span>
                </li>))}
            </ul>) : <div className="dd-empty">{emptyText}</div>}
        </div>)}
    </div>)
}