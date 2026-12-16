import { lazy, Suspense, useState, useEffect, useRef } from 'react'
import { Link } from 'react-router-dom'
import { ArrowRight, GitBranch, Gauge, Layers, ShieldCheck } from 'lucide-react'
import { Seo } from '../components/Seo'
import { SearchDemo } from '../components/SearchDemo'
import { prefetch } from '../lib/prefetch'
const GrowthChart = lazy(() => import('../components/GrowthChart').then((m) => ({ default: m.GrowthChart })))

const DEMO = [
  { id: 'linear', name: 'Linear scan', expression: 'O(n)', note: 'One pass over n items.' },
  { id: 'binary', name: 'Binary search', expression: 'O(log n)', note: 'Halves the range each step.' },
  { id: 'quadratic', name: 'Pairwise compare', expression: 'O(n^2)', note: 'Every pair is compared.' },
  { id: 'nlogn', name: 'Merge sort', expression: 'O(n log n)', note: 'Log n merge levels over n items.' },
]

const FEATURES = [
  {
    icon: Layers,
    title: 'Algorithm anatomy',
    body: 'Stages, conditions, invariants and data structures tied to the exact lines that support them.',
  },
  {
    icon: Gauge,
    title: 'Complexity, drawn',
    body: 'Best, average, worst and optimized bounds on one growth chart. No invented benchmarks.',
  },
  {
    icon: GitBranch,
    title: 'Inferred walkthrough',
    body: 'Step through an illustrative input with array, matrix, tree, graph and stack states.',
  },
  {
    icon: ShieldCheck,
    title: 'Static by design',
    body: 'Pandora reads code and never runs it. Large files are analysed in parts with every citation checked.',
  },
]

const STEPS = [
  {
    title: 'Ask',
    body: 'Type a topic like merge sort and pick a language. Pandora writes one short, readable example, or you can paste your own code in the workspace.',
  },
  {
    title: 'Analyse',
    body: 'Structured model calls read each part. Finished parts stay saved, short rate limits wait, and an exhausted key hands the unfinished work to the next configured key.',
  },
  {
    title: 'Explore',
    body: 'Open the report as a visual map: stages over your source, complexity curves, a step-through trace, findings with fixes, and edge cases ranked by status.',
  },
]

const ROLES = [
  { icon: Layers, title: 'For learners', body: 'See why a pointer moves, what an invariant protects, and where a solution breaks on an edge case.' },
  { icon: GitBranch, title: 'For interview prep', body: 'Compare your bound with the expected one and practise explaining each decision out loud.' },
  { icon: ShieldCheck, title: 'For reviewers', body: 'Get a quick second read on long solutions with source anchors you can check yourself.' },
]

export default function Landing() {
  const chart = useRef<HTMLDivElement>(null)
  const [visible, show] = useState(false)
  useEffect(() => {
    const observer = new IntersectionObserver((entries) => {
      if (entries.some((e) => e.isIntersecting)) {
        show(true)
        observer.disconnect()
      }
    })
    if (chart.current) observer.observe(chart.current)
    return () => observer.disconnect()
  }, [])
  const [demo, setDemo] = useState(DEMO[1])

  return (
    <div className="mx-auto max-w-6xl px-4">
      <Seo
        title="Pandora — Algorithm analysis, complexity and visual walkthroughs"
        description="Analyze algorithms in 12 languages: correctness evidence, Big-O complexity curves, inferred walkthroughs, findings, edge cases and optimizations. Static analysis only; code never runs."
        path="/"
      />

      <section className="relative grid gap-10 py-12 lg:grid-cols-[1.08fr_0.92fr] lg:items-center lg:py-20">
        <div className="page-rise">
          <p className="inline-flex items-center gap-2 rounded-full border border-line bg-surface px-3 py-1 text-[11px] font-medium text-accent-light">
            <ShieldCheck size={13} aria-hidden />
            Static analysis · no code execution
          </p>
          <h1 className="mt-5 max-w-[13ch] text-4xl font-semibold leading-[1.05] tracking-[-0.03em] text-fg sm:text-5xl lg:text-[3.4rem]">
            See how your algorithm <span className="text-accent-light">works.</span>
          </h1>
          <p className="mt-5 max-w-xl text-base leading-relaxed text-muted">
            Ask for a topic like merge sort. Pandora writes the code in any of 12 languages, sends it to
            the analysis workspace, and maps its stages, complexity bounds, example trace and the lines
            behind every finding.
          </p>
          <div className="mt-7 flex flex-wrap gap-3">
            <Link
              to="/learn"
              onMouseEnter={() => prefetch('learn')}
              onFocus={() => prefetch('learn')}
              className="group inline-flex items-center gap-2 rounded-lg bg-accent px-4 py-2.5 text-sm font-medium text-[#f3f1e9] transition-colors hover:bg-accent-dark"
            >
              Learn an algorithm
              <ArrowRight size={15} aria-hidden className="transition-transform group-hover:translate-x-0.5" />
            </Link>
            <Link
              to="/analyze"
              onMouseEnter={() => prefetch('workspace')}
              onFocus={() => prefetch('workspace')}
              className="inline-flex items-center gap-2 rounded-lg border border-line bg-surface/60 px-4 py-2.5 text-sm text-fg transition-colors hover:border-accent/60 hover:bg-raised"
            >
              Analyze your code
            </Link>
          </div>

          <dl className="mt-9 grid max-w-md grid-cols-3 gap-4 border-t border-line pt-5">
            {[
              ['12', 'languages'],
              ['3', 'analysis modes'],
              ['0', 'code runs'],
            ].map(([value, label]) => (
              <div key={label}>
                <dt className="sr-only">{label}</dt>
                <dd className="font-mono text-2xl font-medium tracking-tight text-fg">{value}</dd>
                <dd className="mt-1 text-[11px] uppercase tracking-[0.12em] text-faint">{label}</dd>
              </div>
            ))}
          </dl>
          <p className="mt-5 max-w-xl text-[11px] leading-relaxed text-faint">
            Python · C · C++ · Java · JavaScript · TypeScript · Go · Rust · C# · Kotlin · Swift · Pseudocode
          </p>
        </div>

        <div className="page-rise min-w-0 [animation-delay:90ms]">
          <SearchDemo />
        </div>
      </section>

      <section className="border-t border-line py-14">
        <div className="mb-7 flex flex-wrap items-end justify-between gap-3">
          <div>
            <p className="text-[11px] font-medium uppercase tracking-[0.16em] text-accent-light">One report, many views</p>
            <h2 className="mt-2 text-2xl font-semibold tracking-tight text-fg">Built to be read at a glance.</h2>
          </div>
          <p className="max-w-sm text-sm leading-relaxed text-muted">
            Each section answers one question and links back to the source lines that support it.
          </p>
        </div>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {FEATURES.map((feature, index) => (
            <article key={feature.title} className="feature-card panel relative overflow-hidden p-5">
              <div className="flex items-start justify-between gap-3">
                <span className="flex h-10 w-10 items-center justify-center rounded-xl border border-accent/30 bg-accent/10 text-accent-light">
                  <feature.icon size={18} aria-hidden />
                </span>
                <span className="font-mono text-[11px] text-faint">0{index + 1}</span>
              </div>
              <h3 className="mt-5 text-[15px] font-medium text-fg">{feature.title}</h3>
              <p className="mt-2 text-sm leading-relaxed text-muted">{feature.body}</p>
            </article>
          ))}
        </div>
      </section>

      <section className="border-t border-line py-14">
        <div className="grid gap-8 lg:grid-cols-[0.78fr_1.22fr] lg:items-start">
          <div>
            <p className="text-[11px] font-medium uppercase tracking-[0.16em] text-accent-light">How it works</p>
            <h2 className="mt-2 text-2xl font-semibold tracking-tight text-fg">A careful read, not a guess.</h2>
            <p className="mt-3 text-sm leading-relaxed text-muted">
              The pipeline validates structure, checks every line reference against your source, and tells you
              when a long file was read in parts.
            </p>
            <Link
              to="/about"
              onMouseEnter={() => prefetch('about')}
              onFocus={() => prefetch('about')}
              className="mt-5 inline-flex items-center gap-1.5 text-sm text-accent-light hover:text-fg"
            >
              Read the method and limits
              <ArrowRight size={14} aria-hidden />
            </Link>
          </div>
          <ol className="panel overflow-hidden">
            {STEPS.map((step, index) => (
              <li key={step.title} className="flex gap-4 px-5 py-5 [&+&]:border-t [&+&]:border-line sm:px-6">
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-accent/40 bg-accent/10 font-mono text-xs text-accent-light">
                  {index + 1}
                </span>
                <div>
                  <h3 className="text-sm font-medium text-fg">{step.title}</h3>
                  <p className="mt-1.5 text-sm leading-relaxed text-muted">{step.body}</p>
                </div>
              </li>
            ))}
          </ol>
        </div>
      </section>

      <section className="border-t border-line py-14">
        <div className="grid gap-8 lg:grid-cols-[0.8fr_1.2fr] lg:items-center">
          <div>
            <p className="text-[11px] font-medium uppercase tracking-[0.16em] text-accent-light">Complexity</p>
            <h2 className="mt-2 text-2xl font-semibold tracking-tight text-fg">Compare growth rates.</h2>
            <p className="mt-3 text-sm leading-relaxed text-muted">
              Pandora reads complexity from the code and draws the reported bounds as mathematical growth
              curves. No benchmarks and no invented measurements.
            </p>
            <div className="mt-5 flex flex-wrap gap-2" role="group" aria-label="Example algorithm">
              {DEMO.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setDemo(item)}
                  aria-pressed={demo.id === item.id}
                  className={`rounded-lg border px-3 py-2 text-xs transition-colors ${
                    demo.id === item.id
                      ? 'border-accent/60 bg-accent/15 text-fg'
                      : 'border-line bg-surface/40 text-muted hover:border-line hover:text-fg'
                  }`}
                >
                  {item.name}
                </button>
              ))}
            </div>
            <p className="mt-4 flex items-center gap-2 text-sm text-fg">
              <span className="font-mono text-accent-light">{demo.expression}</span>
              <span className="text-faint">·</span>
              {demo.note}
            </p>
          </div>
          <div ref={chart} className="panel min-h-96 min-w-0 p-4 sm:p-5">
            {visible && (
              <Suspense fallback={<div className="scan mt-8" />}>
                <GrowthChart specs={[{ label: demo.name, expression: demo.expression, color: '#a3b18a' }]} />
              </Suspense>
            )}
          </div>
        </div>
      </section>

      <section className="border-t border-line py-14">
        <div className="mb-7">
          <p className="text-[11px] font-medium uppercase tracking-[0.16em] text-accent-light">Who it helps</p>
          <h2 className="mt-2 text-2xl font-semibold tracking-tight text-fg">Different questions, same source.</h2>
        </div>
        <div className="grid gap-4 md:grid-cols-3">
          {ROLES.map((role) => (
            <article key={role.title} className="panel p-5">
              <role.icon size={17} className="text-accent-light" aria-hidden />
              <h3 className="mt-3 text-sm font-medium text-fg">{role.title}</h3>
              <p className="mt-1.5 text-sm leading-relaxed text-muted">{role.body}</p>
            </article>
          ))}
        </div>
      </section>

      <section className="pb-6 pt-4">
        <div className="panel relative overflow-hidden px-6 py-8 sm:px-9 sm:py-10">
          <div className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-accent-light/50 to-transparent" aria-hidden />
          <div className="flex flex-col justify-between gap-6 sm:flex-row sm:items-center">
            <div>
              <h2 className="max-w-lg text-2xl font-semibold leading-tight tracking-tight text-fg">
                Bring the algorithm you are stuck on.
              </h2>
              <p className="mt-2 max-w-lg text-sm leading-relaxed text-muted">
                Ask for a topic, or paste your own solution in the workspace. You keep your draft in
                this tab.
              </p>
            </div>
            <div className="flex shrink-0 flex-wrap gap-2">
              <Link
                to="/learn"
                onMouseEnter={() => prefetch('learn')}
                onFocus={() => prefetch('learn')}
                className="group inline-flex items-center justify-center gap-2 rounded-lg bg-accent px-5 py-3 text-sm font-medium text-[#f3f1e9] transition-colors hover:bg-accent-dark"
              >
                Start with a topic
                <ArrowRight size={15} aria-hidden className="transition-transform group-hover:translate-x-0.5" />
              </Link>
              <Link
                to="/analyze"
                onMouseEnter={() => prefetch('workspace')}
                onFocus={() => prefetch('workspace')}
                className="inline-flex items-center justify-center gap-2 rounded-lg border border-line px-5 py-3 text-sm text-muted transition-colors hover:border-accent/50 hover:text-fg"
              >
                Open the workspace
              </Link>
            </div>
          </div>
        </div>
      </section>
    </div>
  )
}
