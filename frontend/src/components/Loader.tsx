import { useEffect, useState } from 'react'
import { Check, Clock3, LoaderCircle, PauseCircle } from 'lucide-react'
import type { Stage, StageDetail } from '../api'

const labels: Record<Stage, string> = {
  queued: 'Waiting for a slot',
  validating: 'Checking source',
  planning: 'Planning source ranges',
  chunking: 'Reading source in parts',
  analyzing: 'Tracing the algorithm',
  validating_report: 'Checking citations and values',
  preparing_visuals: 'Preparing visuals',
  complete: 'Analysis complete',
  synthesizing: 'Combining evidence',
  repairing: 'Correcting the report',
  waiting_rate_limit: 'Waiting for provider capacity',
  retrying: 'Retrying the provider',
  switching_key: 'Switching to the next provider key',
  reconnecting: 'Reconnecting to analysis',
}

const STEPS = [
  { label: 'Read', hint: 'Validate & plan' },
  { label: 'Analyse', hint: 'Read source' },
  { label: 'Compose', hint: 'Merge evidence' },
  { label: 'Check', hint: 'Validate report' },
]

const WAITING: Stage[] = [
  'waiting_rate_limit',
  'retrying',
  'reconnecting',
  'switching_key',
  'repairing',
]

function stepFor(stage: Stage): number {
  if (stage === 'queued' || stage === 'validating' || stage === 'planning') return 0
  if (stage === 'analyzing' || stage === 'chunking') return 1
  if (stage === 'synthesizing') return 2
  return 3
}

export function AnalysisProgress({
  stage,
  phase,
  detail,
  startedAt,
  onCancel,
}: {
  stage: Stage
  phase: Stage
  detail?: StageDetail
  startedAt: number
  onCancel: () => void
}) {
  const [elapsed, setElapsed] = useState(() => Math.max(0, Math.floor((Date.now() - startedAt) / 1000)))

  useEffect(() => {
    const timer = setInterval(() => setElapsed(Math.floor((Date.now() - startedAt) / 1000)), 1000)
    return () => clearInterval(timer)
  }, [startedAt])

  const activeStep = stepFor(phase)
  const waiting = WAITING.includes(stage)
  const pausing = stage === 'waiting_rate_limit' || stage === 'retrying' || stage === 'reconnecting'
  const title =
    stage === 'switching_key' && detail?.key_index && detail.key_total
      ? `Switching to provider key ${detail.key_index} of ${detail.key_total}`
      : labels[stage]

  return (
    <section className="panel overflow-hidden" aria-label="Analysis progress">
      <div className="flex items-center justify-between border-b border-line px-5 py-3 text-[11px] uppercase tracking-[0.12em] text-faint">
        <span>Analysis in progress</span>
        <span className="font-mono normal-case tracking-normal text-muted">{elapsed}s</span>
      </div>

      <div className="p-5">
        <div role="status" aria-live="polite">
          <h2 className="flex items-center gap-2.5 text-[15px] font-semibold text-fg">
            {pausing ? (
              <PauseCircle size={19} className="shrink-0 text-warn" aria-hidden />
            ) : (
              <LoaderCircle size={19} className="shrink-0 motion-safe:animate-spin text-accent-light" aria-hidden />
            )}
            {title}
          </h2>

          {detail?.total ? (
            <div className="mt-4">
              <div className="mb-2 flex items-center justify-between text-xs text-muted">
                <span>Source parts</span>
                <span className="font-mono text-fg">
                  {detail.index ?? 0} / {detail.total} complete
                </span>
              </div>
              <div
                className="h-2 overflow-hidden rounded-full bg-bg"
                role="progressbar"
                aria-valuemin={0}
                aria-valuemax={detail.total}
                aria-valuenow={detail.index ?? 0}
                aria-label="Source parts complete"
              >
                <div
                  className="h-full rounded-full bg-accent-light transition-[width] duration-500"
                  style={{ width: `${Math.min(100, (100 * (detail.index ?? 0)) / detail.total)}%` }}
                />
              </div>
            </div>
          ) : (
            <div className="scan mt-4" aria-hidden />
          )}

          {waiting && (
            <p className="mt-4 flex items-start gap-2 rounded-lg border border-line bg-bg/60 px-3 py-2.5 text-xs leading-relaxed text-muted">
              <Clock3 size={14} className="mt-0.5 shrink-0 text-warn" aria-hidden />
              <span>
                Completed work is preserved.{' '}
                {detail?.retry_after
                  ? `This key is cooling down. Next attempt in about ${detail.retry_after}s.`
                  : 'Resuming as soon as capacity is available.'}
              </span>
            </p>
          )}
        </div>

        <ol className="mt-6 grid grid-cols-4 gap-1.5" aria-label="Analysis stages">
          {STEPS.map((step, index) => {
            const done = index < activeStep
            const current = index === activeStep
            return (
              <li key={step.label} className="min-w-0" aria-current={current ? 'step' : undefined}>
                <div
                  className={`h-1 rounded-full transition-colors ${
                    done ? 'bg-accent/70' : current ? 'bg-accent-light' : 'bg-line'
                  }`}
                />
                <div className="mt-2 flex items-center gap-1">
                  {done ? <Check size={11} className="shrink-0 text-accent-light" aria-hidden /> : null}
                  <span
                    className={`truncate text-[11px] font-medium ${
                      current ? 'text-fg' : done ? 'text-accent-light' : 'text-faint'
                    }`}
                  >
                    {step.label}
                  </span>
                </div>
                <p className="mt-0.5 hidden truncate text-[10px] text-faint sm:block">{step.hint}</p>
              </li>
            )
          })}
        </ol>

        <button
          type="button"
          onClick={onCancel}
          className="mt-6 w-full rounded-lg border border-line px-3 py-2 text-xs text-muted transition-colors hover:border-danger/60 hover:text-danger"
        >
          Cancel analysis
        </button>
      </div>
    </section>
  )
}
