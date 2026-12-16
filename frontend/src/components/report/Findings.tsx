import { Section, LineRef, Empty, Chip } from '../ui'
import { SEVERITY_TONE } from '../../lib/complexity'
import { useJump } from './Jump'
import type { Report } from '../../types'

const ASSESSMENT_TONE: Record<string, string> = {
  handled: 'border-accent/40 bg-accent/10 text-accent-light',
  fails: 'border-danger/40 bg-danger/10 text-danger',
  unknown: 'border-info/40 bg-info/10 text-info',
}

export function Findings({ report }: { report: Report }) {
  const jump = useJump()
  return (
    <>
      <Section id="findings" title="Findings" subtitle="Issues supported by evidence from the code.">
        {report.findings.length === 0 ? (
          <Empty>No defect or risk was reported for this code.</Empty>
        ) : (
          <ul className="space-y-3">
            {report.findings.map((finding, index) => (
              <li key={`${finding.title}-${index}`} className="rounded-lg border border-line bg-surface p-4">
                <div className="flex flex-wrap items-center gap-2">
                  <Chip tone={`border ${SEVERITY_TONE[finding.severity]}`}>{finding.severity}</Chip>
                  <h3 className="text-sm font-medium text-fg">{finding.title}</h3>
                  <span className="font-mono text-[10px] uppercase tracking-wide text-faint">{finding.category}</span>
                  <span className="ml-auto"><LineRef lines={finding.lines} onJump={jump} /></span>
                </div>
                <p className="mt-2 text-sm leading-relaxed text-muted">{finding.description}</p>
                <p className="mt-2 rounded border border-line bg-bg px-2.5 py-1.5 font-mono text-xs text-fg/80">
                  {finding.evidence}
                </p>
                <dl className="mt-2 grid gap-2 text-xs sm:grid-cols-2">
                  <div>
                    <dt className="text-faint">Impact</dt>
                    <dd className="mt-0.5 leading-relaxed text-muted">{finding.impact}</dd>
                  </div>
                  <div>
                    <dt className="text-faint">Fix</dt>
                    <dd className="mt-0.5 leading-relaxed text-accent-light">{finding.fix}</dd>
                  </div>
                </dl>
                {finding.counterexample ? (
                  <p className="mt-2 border-t border-line pt-2 font-mono text-xs text-warn">
                    Counterexample: {finding.counterexample}
                  </p>
                ) : null}
              </li>
            ))}
          </ul>
        )}
      </Section>

      <Section
        id="edge-cases"
        title="Edge cases"
        subtitle="Analytically inferred. No case was executed."
      >
        {report.edge_cases.length === 0 ? (
          <Empty>No edge cases were reported.</Empty>
        ) : (
          <div className="overflow-x-auto rounded-lg border border-line">
            <table className="w-full min-w-[640px] text-left text-sm">
              <thead className="bg-raised/60 text-xs uppercase tracking-wide text-faint">
                <tr>
                  <th className="px-3 py-2 font-medium">Case</th>
                  <th className="px-3 py-2 font-medium">Input</th>
                  <th className="px-3 py-2 font-medium">Inferred output</th>
                  <th className="px-3 py-2 font-medium">Assessment</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {report.edge_cases.map((edge, index) => (
                  <tr key={`${edge.title}-${index}`} className="align-top">
                    <td className="px-3 py-2">
                      <span className="text-fg">{edge.title}</span>
                      <p className="mt-1 text-xs leading-relaxed text-muted">{edge.explanation}</p>
                    </td>
                    <td className="px-3 py-2 font-mono text-xs text-fg/80">{edge.input}</td>
                    <td className="px-3 py-2 font-mono text-xs text-fg/80">
                      {edge.inferred_output ?? 'unknown'}
                      {edge.expected_output ? (
                        <p className="mt-1 text-[11px] text-faint">expected: {edge.expected_output}</p>
                      ) : null}
                    </td>
                    <td className="px-3 py-2">
                      <Chip tone={`border ${ASSESSMENT_TONE[edge.assessment]}`}>{edge.assessment}</Chip>
                      <p className="mt-1 text-[11px] text-faint">
                        {edge.within_constraints ? 'within constraints' : 'outside stated constraints'}
                      </p>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Section>
    </>
  )
}
