import { Section } from '../ui'
import { GrowthChart } from '../GrowthChart'
import type { Report } from '../../types'

const ROWS: { key: keyof Report['complexity']; label: string }[] = [
  { key: 'best_time', label: 'Best time' },
  { key: 'average_time', label: 'Average time' },
  { key: 'worst_time', label: 'Worst time' },
  { key: 'amortized_time', label: 'Amortized time' },
  { key: 'auxiliary_space', label: 'Auxiliary space' },
  { key: 'recursion_space', label: 'Recursion stack' },
  { key: 'output_space', label: 'Output space' },
  { key: 'total_space', label: 'Total space' },
]

export function Complexity({ report }: { report: Report }) {
  const { complexity } = report
  const optimized = report.optimizations[0]?.optimized_complexity

  return (
    <Section
      id="complexity"
      title="Complexity"
      subtitle="Growth is drawn from the reported Big-O expressions. No benchmarks and no measured times."
    >
      <div className="mb-5 grid gap-3 sm:grid-cols-3">
        {[
          { label: 'Worst-case time', value: complexity.worst_time ?? 'unknown', hint: complexity.best_time ? `Best ${complexity.best_time} · Average ${complexity.average_time ?? 'unknown'}` : undefined },
          { label: 'Auxiliary space', value: complexity.auxiliary_space ?? 'unknown', hint: complexity.recursion_space ? `Recursion stack ${complexity.recursion_space}` : undefined },
          { label: 'Total space', value: complexity.total_space ?? 'unknown', hint: complexity.output_space ? `Output space ${complexity.output_space}` : undefined },
        ].map((item) => (
          <div key={item.label} className="rounded-xl border border-line bg-surface p-4">
            <p className="text-[10px] font-medium uppercase tracking-[0.12em] text-faint">{item.label}</p>
            <p className="mt-2 truncate font-mono text-2xl font-medium tracking-tight text-fg" title={item.value}>
              {item.value}
            </p>
            <p className="mt-1 truncate text-[11px] text-muted" title={item.hint}>
              {item.hint ?? 'Reported bound'}
            </p>
          </div>
        ))}
      </div>
      <div className="grid gap-5 lg:grid-cols-[1.4fr_1fr]">
        <div className="rounded-lg border border-line bg-surface p-4">
          <p className="mb-3 text-xs font-medium text-muted">Reported bounds over input size</p>
          <GrowthChart
            specs={[
              { label: 'Best', expression: complexity.best_time, color: '#588157' },
              { label: 'Average', expression: complexity.average_time, color: '#a3b18a' },
              { label: 'Worst', expression: complexity.worst_time, color: '#d9b26a' },
              ...(optimized
                ? [{ label: 'Optimized', expression: optimized, color: '#86a8c8' }]
                : []),
            ]}
          />
        </div>

        <div className="rounded-lg border border-line bg-surface p-4">
          <dl className="divide-y divide-line text-sm">
            {ROWS.map((row) => {
              const value = complexity[row.key]
              if (!value) return null
              return (
                <div key={row.key} className="flex items-center justify-between gap-3 py-1.5">
                  <dt className="text-muted">{row.label}</dt>
                  <dd className="font-mono text-xs text-fg">{value}</dd>
                </div>
              )
            })}
          </dl>
          <p className="mt-3 border-t border-line pt-3 text-xs text-faint">
            Variables: <span className="font-mono text-muted">{complexity.variables.join(', ') || 'n'}</span>
          </p>
        </div>
      </div>

      <div className="mt-5 grid gap-4 md:grid-cols-2">
        <div>
          <h3 className="text-sm font-medium text-fg">Derivation</h3>
          <p className="mt-1.5 text-sm leading-relaxed text-muted">{complexity.derivation}</p>
        </div>
        <div>
          <h3 className="text-sm font-medium text-fg">Average case assumptions</h3>
          <p className="mt-1.5 text-sm leading-relaxed text-muted">
            {complexity.average_assumptions ?? 'No distribution assumption reported.'}
          </p>
        </div>
      </div>

      <table className="sr-only">
        <caption>Complexity summary</caption>
        <tbody>
          {ROWS.filter((row) => complexity[row.key]).map((row) => (
            <tr key={row.key}>
              <th scope="row">{row.label}</th>
              <td>{String(complexity[row.key])}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </Section>
  )
}
