import type { Report } from '../../types'
import { useJump } from './Jump'

type Slice = { label: string; value: number; color: string }

function Ring({
  slices,
  label,
  center,
  caption,
}: {
  slices: Slice[]
  label: string
  center: string
  caption: string
}) {
  const total = slices.reduce((sum, slice) => sum + slice.value, 0)
  const radius = 42
  const circumference = 2 * Math.PI * radius
  let offset = 0
  return (
    <div className="flex items-center gap-5">
      <div className="relative h-[116px] w-[116px] shrink-0">
        <svg viewBox="0 0 116 116" className="h-full w-full -rotate-90" role="img" aria-label={`${label}: ${caption}`}>
          <circle cx="58" cy="58" r={radius} fill="none" stroke="#101612" strokeWidth="11" />
          {total > 0 &&
            slices.map((slice) => {
              const length = (slice.value / total) * circumference
              const dash = `${length} ${circumference - length}`
              const element = (
                <circle
                  key={slice.label}
                  cx="58"
                  cy="58"
                  r={radius}
                  fill="none"
                  stroke={slice.color}
                  strokeWidth="11"
                  strokeDasharray={dash}
                  strokeDashoffset={-offset}
                  className="transition-[stroke-dasharray] duration-500"
                />
              )
              offset += length
              return element
            })}
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-center">
          <span className="font-mono text-2xl font-medium leading-none text-fg tnum">{center}</span>
          <span className="mt-1 text-[10px] uppercase tracking-[0.1em] text-faint">total</span>
        </div>
      </div>
      <div className="min-w-0 flex-1">
        <p className="text-xs leading-relaxed text-muted">{caption}</p>
        <ul className="mt-3 space-y-1.5">
          {slices.map((slice) => (
            <li key={slice.label} className="flex items-center gap-2 text-xs">
              <span className="h-2 w-2 shrink-0 rounded-full" style={{ background: slice.color }} aria-hidden />
              <span className="text-muted">{slice.label}</span>
              <span className="ml-auto font-mono text-fg tnum">{slice.value}</span>
            </li>
          ))}
        </ul>
      </div>
    </div>
  )
}

function citedLines(report: Report, lines: number) {
  const cited = new Set<number>()
  const add = (values: number[]) => values.forEach((n) => n >= 1 && n <= lines && cited.add(n))
  report.stages.forEach((stage) => add(stage.lines))
  report.conditions.forEach((condition) => add(condition.lines))
  report.findings.forEach((finding) => add(finding.lines))
  report.optimizations.forEach((item) => add(item.lines))
  report.walkthrough?.steps.forEach((step) => add(step.lines))
  return cited
}

export function SummaryCharts({ report, lines }: { report: Report; lines: number }) {
  const jump = useJump()
  const safeLines = Math.max(1, lines)
  const stages = report.stages.filter((s) => s.lines.length)
  const cited = citedLines(report, lines)
  const citedPercent = lines ? Math.round((100 * cited.size) / lines) : 0

  const severity: Slice[] = [
    { label: 'High', value: report.findings.filter((f) => f.severity === 'high').length, color: '#d9796f' },
    { label: 'Medium', value: report.findings.filter((f) => f.severity === 'medium').length, color: '#d9b26a' },
    { label: 'Low', value: report.findings.filter((f) => f.severity === 'low').length, color: '#86a8c8' },
    { label: 'Info', value: report.findings.filter((f) => f.severity === 'info').length, color: '#a3b18a' },
  ]
  const edge: Slice[] = [
    { label: 'Handled', value: report.edge_cases.filter((e) => e.assessment === 'handled').length, color: '#a3b18a' },
    { label: 'Fails', value: report.edge_cases.filter((e) => e.assessment === 'fails').length, color: '#d9796f' },
    { label: 'Unknown', value: report.edge_cases.filter((e) => e.assessment === 'unknown').length, color: '#d9b26a' },
  ]
  const findingsTotal = severity.reduce((sum, slice) => sum + slice.value, 0)
  const edgeTotal = edge.reduce((sum, slice) => sum + slice.value, 0)

  return (
    <div className="mt-5 space-y-4">
      <div className="grid gap-4 lg:grid-cols-3">
        <a href="#findings" className="panel block p-5 transition-colors hover:border-accent/70">
          <h2 className="mb-4 flex items-center justify-between text-sm font-medium text-fg">
            Findings by severity
            <span className="text-[10px] font-normal uppercase tracking-[0.12em] text-faint">Open section</span>
          </h2>
          {findingsTotal ? (
            <Ring
              slices={severity}
              label="Findings by severity"
              center={String(findingsTotal)}
              caption="Issues grouped by how much they affect correctness or cost."
            />
          ) : (
            <div className="flex h-[116px] flex-col justify-center">
              <p className="text-lg font-medium text-fg">No findings</p>
              <p className="mt-1 text-xs leading-relaxed text-muted">
                No defect or risk was reported for this code under the stated assumptions.
              </p>
            </div>
          )}
        </a>

        <a href="#anatomy" className="panel block p-5 transition-colors hover:border-accent/70">
          <h2 className="mb-4 flex items-center justify-between text-sm font-medium text-fg">
            Source citations
            <span className="text-[10px] font-normal uppercase tracking-[0.12em] text-faint">Anatomy</span>
          </h2>
          <Ring
            slices={[{ label: 'Cited', value: cited.size, color: '#a3b18a' }]}
            label="Source citations"
            center={`${citedPercent}%`}
            caption={`${cited.size} of ${lines} source lines are cited by stages, conditions, findings, optimizations or steps.`}
          />
        </a>

        <a href="#edge-cases" className="panel block p-5 transition-colors hover:border-accent/70">
          <h2 className="mb-4 flex items-center justify-between text-sm font-medium text-fg">
            Edge cases
            <span className="text-[10px] font-normal uppercase tracking-[0.12em] text-faint">Open section</span>
          </h2>
          {edgeTotal ? (
            <>
              <div
                className="flex h-3 w-full overflow-hidden rounded-full bg-bg"
                role="img"
                aria-label={edge.map((slice) => `${slice.label}: ${slice.value}`).join(', ')}
              >
                {edge.map((slice) =>
                  slice.value ? (
                    <span
                      key={slice.label}
                      style={{ width: `${(100 * slice.value) / edgeTotal}%`, background: slice.color }}
                    />
                  ) : null,
                )}
              </div>
              <ul className="mt-4 space-y-2">
                {edge.map((slice) => (
                  <li key={slice.label} className="flex items-center gap-2 text-xs">
                    <span className="h-2 w-2 shrink-0 rounded-full" style={{ background: slice.color }} aria-hidden />
                    <span className="text-muted">{slice.label}</span>
                    <span className="ml-auto font-mono text-fg tnum">{slice.value}</span>
                  </li>
                ))}
              </ul>
              <p className="mt-3 text-xs leading-relaxed text-muted">
                Analytically inferred cases. None were executed.
              </p>
            </>
          ) : (
            <div className="flex h-[116px] flex-col justify-center">
              <p className="text-lg font-medium text-fg">No edge cases</p>
              <p className="mt-1 text-xs leading-relaxed text-muted">
                The report did not list additional edge cases for this code.
              </p>
            </div>
          )}
        </a>
      </div>

      {stages.length > 0 && (
        <section className="panel p-5">
          <div className="mb-4 flex flex-wrap items-baseline justify-between gap-2">
            <h2 className="text-sm font-medium text-fg">Stage map over your source</h2>
            <span className="text-xs text-muted">Select a stage to jump to its first cited line</span>
          </div>
          <div className="space-y-1">
            {stages.map((stage, index) => {
              const unique = [...new Set(stage.lines)].sort((a, b) => a - b)
              const first = unique[0]
              const last = unique[unique.length - 1]
              return (
                <button
                  key={`${stage.title}-${index}`}
                  type="button"
                  onClick={() => jump(first)}
                  className="group grid w-full grid-cols-[1.5rem_minmax(0,0.9fr)_minmax(0,1.6fr)_4rem] items-center gap-3 rounded-lg px-1.5 py-2 text-left hover:bg-raised"
                  aria-label={`${stage.title}, lines ${first} to ${last}. Jump to line ${first}.`}
                >
                  <span className="flex h-6 w-6 items-center justify-center rounded-md bg-accent-deep font-mono text-[10px] text-accent-light">
                    {index + 1}
                  </span>
                  <span className="truncate text-xs text-muted transition-colors group-hover:text-fg">
                    {stage.title}
                  </span>
                  <span className="relative h-3.5 overflow-hidden rounded-md bg-bg ring-1 ring-line/70" aria-hidden>
                    {[25, 50, 75].map((mark) => (
                      <span
                        key={mark}
                        className="absolute inset-y-0 w-px bg-line/60"
                        style={{ left: `${mark}%` }}
                      />
                    ))}
                    {unique.map((n) => (
                      <span
                        key={n}
                        className="absolute inset-y-0 rounded-[2px] bg-accent-light group-hover:bg-fg"
                        style={{
                          left: `${((n - 1) / safeLines) * 100}%`,
                          width: `max(3px, ${100 / safeLines}%)`,
                        }}
                      />
                    ))}
                  </span>
                  <span className="text-right font-mono text-[11px] text-accent-light tnum">
                    L{first}{last !== first ? `–${last}` : ''}
                  </span>
                </button>
              )
            })}
          </div>
          <div className="mt-2 flex items-center justify-between border-t border-line pt-2 pl-9 font-mono text-[10px] text-faint">
            <span>line 1</span>
            <span>line {Math.round(safeLines / 2)}</span>
            <span>line {lines}</span>
          </div>
        </section>
      )}
    </div>
  )
}
