import { useEffect, useState } from 'react'
import { ChevronLeft, ChevronRight, Pause, Play, RotateCcw } from 'lucide-react'
import { CodeBlock, Section } from '../ui'
import { Viz } from '../Viz'
import type { Report } from '../../types'

export function Walkthrough({ report, code }: { report: Report; code: string }) {
  const trace = report.walkthrough
  const [index, setIndex] = useState(0)
  const [playing, setPlaying] = useState(false)
  const [speed, setSpeed] = useState(1)

  useEffect(() => {
    if (!playing || !trace) return
    const last = trace.steps.length - 1
    const timer = window.setTimeout(() => {
      if (index >= last) setPlaying(false)
      else setIndex((value) => value + 1)
    }, 1800 / speed)
    return () => window.clearTimeout(timer)
  }, [playing, index, speed, trace])

  if (!trace || trace.steps.length === 0) return null
  const step = trace.steps[Math.min(index, trace.steps.length - 1)]

  return (
    <Section
      id="walkthrough"
      title="Execution walkthrough"
      subtitle={`Inferred simulation on ${trace.illustrative_input}. Not a debugger session.`}
    >
      {trace.simplified ? (
        <p className="mb-3 inline-flex rounded border border-warn/40 bg-warn/10 px-2 py-1 text-xs text-warn">
          Simplified trace: repetitive steps are grouped.
        </p>
      ) : null}

      <div className="grid gap-4 lg:grid-cols-[1.05fr_1fr]">
        <div className="space-y-3">
          <div className="rounded-lg border border-line bg-surface p-4">
            <div className="flex items-center justify-between gap-2">
              <p className="font-mono text-[11px] uppercase tracking-wide text-faint">
                step {step.id} / {trace.steps.length}
              </p>
              <p className="text-xs text-muted">{step.title}</p>
            </div>
            <p className="mt-2 text-sm font-medium text-fg">{step.operation}</p>
            <p className="mt-1.5 text-sm leading-relaxed text-muted">{step.explanation}</p>

            {step.condition ? (
              <p className="mt-2 rounded border border-line bg-bg px-2 py-1.5 font-mono text-xs text-fg/85">
                {step.condition}{' '}
                <span className={step.condition_result ? 'text-accent-light' : 'text-warn'}>
                  → {step.condition_result === null ? 'unknown' : String(step.condition_result)}
                </span>
              </p>
            ) : null}
            {step.change ? <p className="mt-2 text-xs text-accent-light">Δ {step.change}</p> : null}
          </div>

          <div className="rounded-lg border border-line bg-surface p-4">
            <h3 className="mb-2 text-xs uppercase tracking-wide text-faint">Variables</h3>
            {step.variables.length ? (
              <dl className="grid grid-cols-2 gap-x-3 gap-y-1 text-xs sm:grid-cols-3">
                {step.variables.map((variable) => (
                  <div key={variable.name} className="flex justify-between gap-2 border-b border-line/60 py-1">
                    <dt className="font-mono text-muted">{variable.name}</dt>
                    <dd className="truncate font-mono text-fg" title={variable.value}>{variable.value}</dd>
                  </div>
                ))}
              </dl>
            ) : (
              <p className="text-xs text-muted">No variable snapshot for this step.</p>
            )}
          </div>

          <Viz state={step.state} title="state" />
        </div>

        <div>
          <CodeBlock code={code} highlight={step.lines} maxHeight={430} label={`source · line ${step.lines[0] ?? '-'}`} />
        </div>
      </div>

      <div className="mt-4 rounded-lg border border-line bg-surface p-3">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => { setPlaying(false); setIndex(0) }}
            className="rounded p-1.5 text-muted hover:text-fg"
            aria-label="Restart walkthrough"
          >
            <RotateCcw size={14} aria-hidden />
          </button>
          <button
            type="button"
            onClick={() => { setPlaying(false); setIndex((value) => Math.max(0, value - 1)) }}
            disabled={index === 0}
            className="rounded p-1.5 text-muted hover:text-fg disabled:opacity-40"
            aria-label="Previous step"
          >
            <ChevronLeft size={16} aria-hidden />
          </button>
          <button
            type="button"
            onClick={() => setPlaying((value) => !value)}
            className="rounded-md border border-line px-3 py-1.5 text-xs text-fg hover:border-accent/60"
          >
            <span className="inline-flex items-center gap-1.5">
              {playing ? <Pause size={13} aria-hidden /> : <Play size={13} aria-hidden />}
              {playing ? 'Pause' : 'Play'}
            </span>
          </button>
          <button
            type="button"
            onClick={() => { setPlaying(false); setIndex((value) => Math.min(trace.steps.length - 1, value + 1)) }}
            disabled={index === trace.steps.length - 1}
            className="rounded p-1.5 text-muted hover:text-fg disabled:opacity-40"
            aria-label="Next step"
          >
            <ChevronRight size={16} aria-hidden />
          </button>

          <label className="ml-auto flex items-center gap-2 text-xs text-muted">
            Speed
            <select
              value={speed}
              onChange={(event) => setSpeed(Number(event.target.value))}
              className="rounded border border-line bg-bg px-1.5 py-1 text-xs text-fg"
            >
              <option value={0.5}>0.5×</option>
              <option value={1}>1×</option>
              <option value={2}>2×</option>
            </select>
          </label>
        </div>
        <input
          type="range"
          min={0}
          max={trace.steps.length - 1}
          value={index}
          onChange={(event) => { setPlaying(false); setIndex(Number(event.target.value)) }}
          className="mt-3 w-full accent-[#588157]"
          aria-label="Walkthrough step"
        />
      </div>
    </Section>
  )
}
