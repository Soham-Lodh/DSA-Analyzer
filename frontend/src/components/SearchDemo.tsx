import { useState } from 'react'

const values = [2, 5, 8, 12, 16, 23, 38, 56, 72]
const steps = [
  { lo: 0, hi: 8, mid: 4, text: '16 is less than 23. Discard indices 0 through 4.' },
  { lo: 5, hi: 8, mid: 6, text: '38 is greater than 23. Discard indices 6 through 8.' },
  { lo: 5, hi: 5, mid: 5, text: '23 matches the midpoint. Return index 5.' },
]

export function SearchDemo() {
  const [step, setStep] = useState(0)
  const { lo, hi, mid, text } = steps[step]
  const pointers = [
    { label: 'lo', index: lo },
    { label: 'mid', index: mid },
    { label: 'hi', index: hi },
  ]
  return (
    <figure className="panel relative min-w-0 overflow-hidden p-5 sm:p-6">
      <figcaption className="flex items-center justify-between border-b border-line pb-4 text-sm font-medium text-fg">
        Binary search
        <span className="rounded-md border border-accent/30 bg-accent/10 px-2 py-0.5 font-mono text-[11px] text-accent-light">
          O(log n)
        </span>
      </figcaption>

      <div className="mt-4 flex items-center justify-between text-xs text-muted">
        <span>
          Find <b className="font-mono text-fg">23</b> in a sorted array
        </span>
        <span className="font-mono">
          {step + 1} / {steps.length}
        </span>
      </div>

      <div className="mt-5 overflow-x-auto pb-1">
        <div className="flex min-w-[300px] gap-1.5" aria-hidden>
          {values.map((v, i) => {
            const outside = i < lo || i > hi
            const isMid = mid === i
            const marks = pointers.filter((p) => p.index === i)
            return (
              <div key={v} className="min-w-0 flex-1 text-center font-mono">
                <div className="flex h-5 items-end justify-center gap-1 text-[9px] uppercase tracking-wide">
                  {marks.map((p) => (
                    <span key={p.label} className={isMid ? 'text-accent-light' : 'text-warn'}>
                      {p.label}
                    </span>
                  ))}
                </div>
                <div
                  className={
                    'rounded-lg border py-3 text-xs transition-all duration-300 sm:text-sm ' +
                    (isMid
                      ? 'border-accent-light bg-accent-light font-bold text-bg'
                      : outside
                        ? 'border-transparent bg-bg/40 text-faint line-through opacity-55'
                        : 'border-line bg-bg text-fg')
                  }
                >
                  {v}
                </div>
                <div className="mt-2 text-[10px] text-faint">{i}</div>
              </div>
            )
          })}
        </div>
      </div>

      <div className="relative mt-3 h-1.5 rounded-full bg-bg" aria-hidden>
        <div
          className="absolute h-full rounded-full bg-accent transition-all duration-300"
          style={{ left: (100 * lo) / 9 + '%', width: (100 * (1 + hi - lo)) / 9 + '%' }}
        />
      </div>

      <p className="mt-5 min-h-12 text-sm leading-6 text-fg" aria-live="polite">
        {text}
      </p>

      <div className="mt-4 flex items-center justify-between gap-3">
        <div className="flex items-center gap-1.5" aria-hidden>
          {steps.map((_, index) => (
            <span
              key={index}
              className={'h-1.5 rounded-full transition-all ' + (index === step ? 'w-5 bg-accent-light' : 'w-1.5 bg-line')}
            />
          ))}
        </div>
        <div className="flex gap-2">
          <button
            type="button"
            className="rounded-lg border border-line px-3 py-2 text-xs text-muted transition-colors hover:border-accent/50 hover:text-fg disabled:opacity-40"
            disabled={!step}
            onClick={() => setStep(step - 1)}
          >
            Back
          </button>
          <button
            type="button"
            className="rounded-lg bg-accent-dark px-4 py-2 text-sm text-fg transition-colors hover:bg-accent"
            onClick={() => setStep((step + 1) % steps.length)}
          >
            {step === steps.length - 1 ? 'Start again' : 'Next step →'}
          </button>
        </div>
      </div>
    </figure>
  )
}
