import { lazy, Suspense, useEffect, useState } from 'react'
import { ArrowRight, Check, Copy, RefreshCw } from 'lucide-react'
import { MONACO_LANGUAGE, setupMonaco } from '../../lib/monaco'
import { Section, LineRef, Empty, Chip } from '../ui'
import { useJump } from './Jump'
import type { Language, Report } from '../../types'

const DiffEditor = lazy(() => import('@monaco-editor/react').then((module) => ({ default: module.DiffEditor })))

const PRIORITY_TONE: Record<string, string> = {
  high: 'border-danger/40 bg-danger/10 text-danger',
  medium: 'border-warn/40 bg-warn/10 text-warn',
  low: 'border-info/40 bg-info/10 text-info',
}

export function Optimization({
  report,
  code,
  onReanalyze,
}: {
  report: Report
  code: string
  onReanalyze: (code: string) => void
}) {
  const jump = useJump()
  const optimized = report.optimized_code
  const [ready, setReady] = useState(false)
  const [copied, setCopied] = useState(false)
  const [narrow, setNarrow] = useState(() => window.matchMedia('(max-width: 900px)').matches)

  useEffect(() => {
    if(optimized) setupMonaco().then(() => setReady(true)).catch(() => setReady(false))
    const query = window.matchMedia('(max-width: 900px)')
    const onChange = () => setNarrow(query.matches)
    query.addEventListener('change', onChange)
    return () => query.removeEventListener('change', onChange)
  }, [optimized])

  return (
    <Section
      id="optimization"
      title="Optimization"
      subtitle="Ranked by impact. Original code is never overwritten."
    >
      {report.optimizations.length === 0 && !optimized ? (
        <Empty>
          No meaningful improvement was found. Under the stated assumptions this implementation is
          already suitable.
        </Empty>
      ) : null}

      <ul className="space-y-3">
        {report.optimizations.map((item, index) => (
          <li key={`${item.title}-${index}`} className="rounded-lg border border-line bg-surface p-4">
            <div className="flex flex-wrap items-center gap-2">
              <Chip tone={`border ${PRIORITY_TONE[item.priority]}`}>{item.priority} priority</Chip>
              <h3 className="text-sm font-medium text-fg">{item.title}</h3>
              <span className="ml-auto"><LineRef lines={item.lines} onJump={jump} /></span>
            </div>
            <div className="mt-2 flex items-center gap-2 font-mono text-xs">
              <span className="text-muted">{item.original_complexity}</span>
              <ArrowRight size={12} className="text-faint" aria-hidden />
              <span className="text-accent-light">{item.optimized_complexity}</span>
            </div>
            <dl className="mt-2 grid gap-2 text-sm sm:grid-cols-2">
              <div>
                <dt className="text-xs text-faint">Problem</dt>
                <dd className="mt-0.5 leading-relaxed text-muted">{item.problem}</dd>
              </div>
              <div>
                <dt className="text-xs text-faint">Proposed</dt>
                <dd className="mt-0.5 leading-relaxed text-muted">{item.solution}</dd>
              </div>
              <div>
                <dt className="text-xs text-faint">Trade-offs</dt>
                <dd className="mt-0.5 leading-relaxed text-muted">{item.tradeoffs}</dd>
              </div>
              <div>
                <dt className="text-xs text-faint">Preconditions · benefit</dt>
                <dd className="mt-0.5 leading-relaxed text-muted">{item.preconditions} · {item.benefit}</dd>
              </div>
            </dl>
          </li>
        ))}
      </ul>

      {optimized ? (
        <div className="mt-6">
          <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-sm font-medium text-fg">Original vs proposed implementation</h3>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => {
                  void navigator.clipboard.writeText(optimized.code).then(() => {
                    setCopied(true)
                    window.setTimeout(() => setCopied(false), 1500)
                  })
                }}
                className="inline-flex items-center gap-1 rounded-md border border-line px-2.5 py-1.5 text-xs text-muted hover:text-fg"
              >
                {copied ? <Check size={12} aria-hidden /> : <Copy size={12} aria-hidden />}
                {copied ? 'Copied' : 'Copy'}
              </button>
              <button
                type="button"
                onClick={() => onReanalyze(optimized.code)}
                className="inline-flex items-center gap-1 rounded-md border border-accent/50 bg-accent/10 px-2.5 py-1.5 text-xs text-accent-light hover:bg-accent/20"
              >
                <RefreshCw size={12} aria-hidden />
                Reanalyze this code
              </button>
            </div>
          </div>
          <p className="mb-3 max-w-3xl text-sm leading-relaxed text-muted">{optimized.explanation}</p>
          {ready ? (
            <div className="overflow-hidden rounded-lg border border-line">
              <Suspense fallback={<p className="p-3 text-sm text-muted">Loading diff…</p>}>
                <DiffEditor
                  height="380px"
                  original={code}
                  modified={optimized.code}
                  language={MONACO_LANGUAGE[(report.language as Language) ?? 'python'] ?? 'plaintext'}
                  theme="pandora"
                  options={{
                    readOnly: true,
                    renderSideBySide: !narrow,
                    minimap: { enabled: false },
                    fontSize: 12,
                    scrollBeyondLastLine: false,
                    renderOverviewRuler: false,
                  }}
                />
              </Suspense>
            </div>
          ) : null}
        </div>
      ) : null}
    </Section>
  )
}
