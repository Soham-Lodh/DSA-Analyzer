import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react'

export function Card({ children, className = '' }: { children: ReactNode; className?: string }) {
  return (
    <div className={`rounded-xl border border-line bg-surface ${className}`}>{children}</div>
  )
}

export function Section({
  id,
  title,
  subtitle,
  children,
}: {
  id: string
  title: string
  subtitle?: string
  children: ReactNode
}) {
  return (
    <section id={id} className="scroll-mt-24 border-t border-line py-10 first:border-t-0 first:pt-0">
      <header className="mb-5">
        <h2 className="text-xl font-semibold tracking-tight text-fg">{title}</h2>
        {subtitle ? <p className="mt-1 max-w-2xl text-sm text-muted">{subtitle}</p> : null}
      </header>
      {children}
    </section>
  )
}

export function Chip({
  children,
  tone = 'border-line bg-raised text-muted',
}: {
  children: ReactNode
  tone?: string
}) {
  return (
    <span className={`inline-flex items-center rounded-md border px-2 py-0.5 text-xs ${tone}`}>
      {children}
    </span>
  )
}

export function LineRef({ lines, onJump }: { lines: number[]; onJump?: (line: number) => void }) {
  if (lines.length === 0) return null
  return (
    <span className="inline-flex flex-wrap gap-1 align-middle">
      {lines.map((line) => (
        <button
          key={line}
          type="button"
          onClick={() => onJump?.(line)}
          className="rounded border border-line bg-raised px-1.5 py-0.5 font-mono text-[11px] text-accent-light transition-colors hover:border-accent/60 hover:text-fg"
          aria-label={`Go to line ${line}`}
        >
          L{line}
        </button>
      ))}
    </span>
  )
}

export function Stat({ label, value, hint }: { label: string; value: ReactNode; hint?: string }) {
  return (
    <div className="min-w-0">
      <dt className="text-xs uppercase tracking-wide text-faint">{label}</dt>
      <dd className="mt-1 truncate text-sm font-medium text-fg" title={hint ?? undefined}>
        {value}
      </dd>
    </div>
  )
}

export function Empty({ children }: { children: ReactNode }) {
  return <p className="text-sm text-muted">{children}</p>
}

export function CodeBlock({
  code,
  highlight = [],
  maxHeight = 420,
  label,
}: {
  code: string
  highlight?: number[]
  maxHeight?: number
  label?: string
}) {
  const active = new Set(highlight)
  const lines=useMemo(()=>code.replace(/(?:\r\n?|\n)$/,'').split(/\r\n?|\n/),[code])
  const viewport=useRef<HTMLPreElement>(null)
  const [row,setRow]=useState(0)
  const large=lines.length>400
  const start=large?Math.max(0,Math.min(lines.length-1,row)-12):0
  const end=large?Math.min(lines.length,start+Math.ceil(maxHeight/24)+24):lines.length
  const first=highlight[0]
  useEffect(()=>{
    if(first && viewport.current)viewport.current.scrollTop=Math.max(0,(first-1)*24-maxHeight/2)
  },[first,maxHeight])
  return (
    <figure className="overflow-hidden rounded-lg border border-line bg-bg">
      {label ? (
        <figcaption className="border-b border-line px-3 py-2 text-xs text-muted">{label}</figcaption>
      ) : null}
      <pre ref={viewport} onScroll={large?e=>setRow(Math.floor(e.currentTarget.scrollTop/24)):undefined} className="overflow-auto p-0 text-[12.5px] leading-6" style={{ maxHeight }}>
        <code className="block font-mono" style={{paddingTop:start*24,paddingBottom:(lines.length-end)*24}}>
          {lines.slice(start,end).map((line, offset) => {const index=start+offset;return (
            <span
              key={index}
              className={`flex h-[24px] gap-3 px-3 ${
                active.has(index + 1) ? 'bg-accent/15 shadow-[inset_2px_0_0_var(--color-accent-light)]' : ''
              }`}
            >
              <span className="w-8 shrink-0 select-none text-right text-faint">{index + 1}</span>
              <span className="whitespace-pre text-fg/90">{line || ' '}</span>
            </span>
          )})}
        </code>
      </pre>
    </figure>
  )
}
