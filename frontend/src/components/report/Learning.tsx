import { useState } from 'react'
import { Check, X } from 'lucide-react'
import { Section, Empty } from '../ui'
import type { Report } from '../../types'

function QuizItem({ item }: { item: Report['quiz'][number] }) {
  const [selected, setSelected] = useState<number | null>(null)
  return (
    <div className="rounded-lg border border-line bg-surface p-4">
      <p className="text-sm font-medium text-fg">{item.question}</p>
      <div className="mt-2 space-y-1.5">
        {item.options.map((option, index) => {
          const chosen = selected === index
          const reveal = selected !== null
          const correct = index === item.answer_index
          return (
            <button
              key={index}
              type="button"
              onClick={() => setSelected(index)}
              aria-pressed={chosen}
              className={`flex w-full items-center gap-2 rounded-md border px-3 py-1.5 text-left text-sm transition-colors ${
                reveal && correct
                  ? 'border-accent/50 bg-accent/10 text-fg'
                  : reveal && chosen
                    ? 'border-danger/40 bg-danger/10 text-fg'
                    : 'border-line text-muted hover:text-fg'
              }`}
            >
              <span className="flex-1">{option}</span>
              {reveal && correct ? <Check size={13} className="text-accent-light" aria-hidden /> : null}
              {reveal && chosen && !correct ? <X size={13} className="text-danger" aria-hidden /> : null}
            </button>
          )
        })}
      </div>
      {selected !== null ? (
        <p className="mt-2 text-xs leading-relaxed text-muted">{item.explanation}</p>
      ) : null}
    </div>
  )
}

export function Learning({ report }: { report: Report }) {
  const { concepts, misconceptions, quiz } = report
  if (!concepts.length && !misconceptions.length && !quiz.length) return null

  return (
    <Section id="learning" title="Learning" subtitle="Context for the algorithm you submitted.">
      <div className="grid gap-5 lg:grid-cols-2">
        <div>
          <h3 className="text-sm font-medium text-fg">Concepts</h3>
          {concepts.length ? (
            <div className="mt-2 space-y-2">
              {concepts.map((concept, index) => (
                <details key={`${concept.title}-${index}`} open={index === 0} className="rounded-lg border border-line bg-surface px-3 py-2">
                  <summary className="cursor-pointer text-sm text-fg">{concept.title}</summary>
                  <p className="mt-1.5 text-sm leading-relaxed text-muted">{concept.body}</p>
                </details>
              ))}
            </div>
          ) : (
            <Empty>No concepts reported.</Empty>
          )}

          {misconceptions.length ? (
            <>
              <h3 className="mt-5 text-sm font-medium text-fg">Common misconceptions</h3>
              <ul className="mt-2 space-y-2">
                {misconceptions.map((item, index) => (
                  <li key={index} className="rounded-lg border border-line bg-surface px-3 py-2 text-sm">
                    <p className="text-muted line-through decoration-danger/60">{item.claim}</p>
                    <p className="mt-1 leading-relaxed text-accent-light">{item.correction}</p>
                  </li>
                ))}
              </ul>
            </>
          ) : null}
        </div>

        <div>
          <h3 className="text-sm font-medium text-fg">Knowledge check</h3>
          {quiz.length ? (
            <div className="mt-2 space-y-3">
              {quiz.map((item, index) => <QuizItem key={index} item={item} />)}
            </div>
          ) : (
            <Empty>No knowledge check was generated.</Empty>
          )}
        </div>
      </div>
    </Section>
  )
}
