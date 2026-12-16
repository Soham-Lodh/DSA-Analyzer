import { Section, Stat, Chip, Empty } from '../ui'
import { VERDICT_LABEL, VERDICT_TONE } from '../../lib/complexity'
import type { Inspection, Report } from '../../types'

export function Overview({ report, inspection }: { report: Report; inspection: Inspection }) {
  const { identification, correctness } = report
  return (
    <Section id="overview" title="Overview">
      <div className="rounded-xl border border-line bg-surface p-5">
        <div className="flex flex-wrap items-center gap-2">
          <h3 className="text-lg font-semibold tracking-tight text-fg">{identification.name}</h3>
          <Chip tone={`border ${VERDICT_TONE[correctness.verdict]}`}>
            {VERDICT_LABEL[correctness.verdict]}
          </Chip>
        </div>
        <p className="mt-2 max-w-3xl text-sm leading-relaxed text-muted">{identification.summary}</p>
        <p className="mt-2 max-w-3xl text-sm leading-relaxed text-fg/85">{identification.purpose}</p>

        <dl className="mt-5 grid grid-cols-2 gap-4 border-t border-line pt-4 sm:grid-cols-4">
          <Stat label="Category" value={identification.category} />
          <Stat label="Paradigm" value={identification.paradigm} />
          <Stat label="Worst time" value={report.complexity.worst_time ?? 'unknown'} />
          <Stat label="Auxiliary space" value={report.complexity.auxiliary_space ?? 'unknown'} />
        </dl>

        <div className="mt-4 flex flex-wrap gap-2">
          <Chip>{report.findings.length} finding{report.findings.length === 1 ? '' : 's'}</Chip>
          <Chip>{report.stages.length} stages</Chip>
          <Chip>{report.data_structures.length} data structure{report.data_structures.length === 1 ? '' : 's'}</Chip>
          {inspection.syntax_ok === true ? <Chip tone="border-accent/40 bg-accent/10 text-accent-light">Python syntax checked</Chip> : null}
          {inspection.syntax_ok === false ? <Chip tone="border-danger/40 bg-danger/10 text-danger">Python syntax error found</Chip> : null}
        </div>
      </div>

      <div className="mt-6 grid gap-6 md:grid-cols-2">
        <div>
          <h3 className="text-sm font-medium text-fg">Correctness evidence</h3>
          <p className="mt-1.5 text-sm leading-relaxed text-muted">{correctness.evidence}</p>
          <h3 className="mt-4 text-sm font-medium text-fg">Intent</h3>
          <p className="mt-1.5 text-sm leading-relaxed text-muted">
            <span className={correctness.intent.supplied ? 'text-accent-light' : 'text-warn'}>
              {correctness.intent.supplied ? 'Supplied by you. ' : 'Inferred from code. '}
            </span>
            {correctness.intent.description}
          </p>
          <h3 className="mt-4 text-sm font-medium text-fg">Termination</h3>
          <p className="mt-1.5 text-sm leading-relaxed text-muted">{correctness.termination}</p>
        </div>
        <div>
          <h3 className="text-sm font-medium text-fg">Inputs and outputs</h3>
          {report.inputs.length || report.outputs.length ? (
            <ul className="mt-1.5 space-y-1 text-sm text-muted">
              {report.inputs.map((input) => <li key={input}><span className="text-faint">in ·</span> {input}</li>)}
              {report.outputs.map((output) => <li key={output}><span className="text-faint">out ·</span> {output}</li>)}
            </ul>
          ) : (
            <Empty>No input or output description.</Empty>
          )}

          <h3 className="mt-4 text-sm font-medium text-fg">Invariants</h3>
          {correctness.invariants.length ? (
            <ul className="mt-1.5 list-disc space-y-1 pl-4 text-sm text-muted">
              {correctness.invariants.map((item) => <li key={item}>{item}</li>)}
            </ul>
          ) : (
            <Empty>No invariant reported.</Empty>
          )}

          {report.assumptions.length || report.preconditions.length ? (
            <>
              <h3 className="mt-4 text-sm font-medium text-fg">Assumptions and preconditions</h3>
              <ul className="mt-1.5 list-disc space-y-1 pl-4 text-sm text-muted">
                {[...report.preconditions, ...report.assumptions].map((item) => <li key={item}>{item}</li>)}
              </ul>
            </>
          ) : null}
        </div>
      </div>

      {inspection.note ? (
        <p className="mt-5 rounded-lg border border-line bg-raised/50 px-3 py-2 text-xs leading-relaxed text-muted">
          {inspection.note}
        </p>
      ) : null}
    </Section>
  )
}
