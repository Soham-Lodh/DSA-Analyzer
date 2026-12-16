import { Section, Card, LineRef, Empty } from '../ui'
import { useJump } from './Jump'
import type { Report } from '../../types'

const FLOW_TONE: Record<string, string> = {
  start: 'border-accent/60 bg-accent/15',
  end: 'border-accent/60 bg-accent/15',
  decision: 'border-warn/50 bg-warn/10',
  loop: 'border-info/40 bg-info/10',
  call: 'border-line bg-raised',
  process: 'border-line bg-raised',
  return: 'border-accent/40 bg-accent/5',
}

export function Anatomy({ report }: { report: Report }) {
  const jump = useJump()
  return (
    <Section
      id="anatomy"
      title="Algorithm anatomy"
      subtitle="Stages, conditions, data structures and control flow as the model read them."
    >
      <ol className="grid gap-3 sm:grid-cols-2">
        {report.stages.map((stage, index) => (
          <li key={`${stage.title}-${index}`} className="rounded-lg border border-line bg-surface p-4">
            <div className="flex items-center gap-2">
              <span className="flex h-6 w-6 items-center justify-center rounded-md bg-accent-deep font-mono text-[11px] text-accent-light">
                {index + 1}
              </span>
              <h3 className="text-sm font-medium text-fg">{stage.title}</h3>
              <span className="ml-auto"><LineRef lines={stage.lines} onJump={jump} /></span>
            </div>
            <p className="mt-2 text-sm leading-relaxed text-muted">{stage.purpose}</p>
            {stage.invariant ? (
              <p className="mt-2 border-t border-line pt-2 text-xs text-faint">Invariant: {stage.invariant}</p>
            ) : null}
          </li>
        ))}
        {report.stages.length === 0 ? <li><Empty>No stages reported.</Empty></li> : null}
      </ol>

      {report.conditions.length ? (
        <div className="mt-8">
          <h3 className="text-sm font-medium text-fg">Conditions</h3>
          <div className="mt-3 space-y-2">
            {report.conditions.map((condition, index) => (
              <details key={`${condition.label}-${index}`} className="rounded-lg border border-line bg-surface px-4 py-3">
                <summary className="flex cursor-pointer flex-wrap items-center gap-2 text-sm text-fg">
                  <span className="font-mono text-xs text-accent-light">{condition.label}</span>
                  <LineRef lines={condition.lines} onJump={jump} />
                </summary>
                <div className="mt-2 grid gap-2 text-sm sm:grid-cols-2">
                  <p className="text-muted"><span className="text-accent-light">true →</span> {condition.when_true}</p>
                  <p className="text-muted"><span className="text-warn">false →</span> {condition.when_false}</p>
                </div>
                <p className="mt-2 text-xs leading-relaxed text-faint">{condition.why}</p>
              </details>
            ))}
          </div>
        </div>
      ) : null}

      {report.data_structures.length ? (
        <div className="mt-8">
          <h3 className="text-sm font-medium text-fg">Data structures</h3>
          <div className="mt-3 grid gap-3 sm:grid-cols-2">
            {report.data_structures.map((structure) => (
              <Card key={structure.name} className="p-4">
                <div className="flex items-center justify-between gap-2">
                  <h4 className="text-sm font-medium text-fg">{structure.name}</h4>
                  <span className="font-mono text-[11px] text-faint">{structure.variables.join(', ')}</span>
                </div>
                <p className="mt-1.5 text-sm leading-relaxed text-muted">{structure.role}</p>
                {structure.operations.length ? (
                  <ul className="mt-2 space-y-1 border-t border-line pt-2 text-xs">
                    {structure.operations.map((operation) => (
                      <li key={operation.name} className="flex justify-between gap-3">
                        <span className="text-muted">{operation.name}</span>
                        <span className="font-mono text-accent-light">{operation.complexity}</span>
                      </li>
                    ))}
                  </ul>
                ) : null}
                {structure.assumptions ? <p className="mt-2 text-xs text-faint">Assumes: {structure.assumptions}</p> : null}
                {structure.alternatives ? <p className="mt-1 text-xs text-faint">Alternative: {structure.alternatives}</p> : null}
              </Card>
            ))}
          </div>
        </div>
      ) : null}

      {report.control_flow.nodes.length ? (
        <div className="mt-8">
          <h3 className="text-sm font-medium text-fg">Control flow</h3>
          <div className="mt-3 overflow-x-auto rounded-lg border border-line bg-surface p-4">
            <div className="flex min-w-max items-start gap-3">
              {report.control_flow.nodes.map((node) => {
                const outgoing = report.control_flow.edges.filter((edge) => edge.source === node.id)
                return (
                  <div key={node.id} className="w-44 shrink-0">
                    <div className={`rounded-md border px-3 py-2 ${FLOW_TONE[node.kind] ?? 'border-line bg-raised'}`}>
                      <p className="font-mono text-[10px] uppercase tracking-wide text-faint">{node.kind}</p>
                      <p className="mt-0.5 text-xs text-fg">{node.label}</p>
                      <div className="mt-1"><LineRef lines={node.lines} onJump={jump} /></div>
                    </div>
                    {outgoing.map((edge, index) => (
                      <p key={`${edge.target}-${index}`} className="mt-1 font-mono text-[10px] text-faint">
                        → {edge.label ? `${edge.label} → ` : ''}{edge.target}
                      </p>
                    ))}
                  </div>
                )
              })}
            </div>
          </div>
        </div>
      ) : null}
    </Section>
  )
}
