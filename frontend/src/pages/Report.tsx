import { SummaryCharts } from '../components/report/SummaryCharts'
import { useEffect, useMemo, useRef, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { ArrowLeft, ShieldCheck, Sparkles } from 'lucide-react'
import { Seo } from '../components/Seo'
import { CodeBlock, Chip } from '../components/ui'
import { JumpContext } from '../components/report/Jump'
import { Overview } from '../components/report/Overview'
import { Anatomy } from '../components/report/Anatomy'
import { Complexity } from '../components/report/Complexity'
import { Walkthrough } from '../components/report/Walkthrough'
import { Findings } from '../components/report/Findings'
import { Optimization } from '../components/report/Optimization'
import { Learning } from '../components/report/Learning'
import { VERDICT_LABEL, VERDICT_TONE } from '../lib/complexity'
import { loadAnalysis, loadDraft, saveDraft } from '../store'
import type { Draft } from '../store'

export default function Report() {
  const navigate = useNavigate()
  const analysis = useMemo(() => loadAnalysis(), [])
  const [highlight, setHighlight] = useState<number[]>([])
  const [active, setActive] = useState('overview')
  const sourceRef = useRef<HTMLDivElement>(null)

  const sections = useMemo(() => {
    if (!analysis) return []
    const { report } = analysis.result
    return [
      { id: 'overview', label: 'Overview' },
      ...(report.stages.length ||
      report.conditions.length ||
      report.data_structures.length ||
      report.control_flow.nodes.length
        ? [{ id: 'anatomy', label: 'Anatomy' }]
        : []),
      { id: 'complexity', label: 'Complexity' },
      ...(report.walkthrough && report.walkthrough.steps.length
        ? [{ id: 'walkthrough', label: 'Walkthrough' }]
        : []),
      ...(report.findings.length ? [{ id: 'findings', label: 'Findings' }] : []),
      ...(report.edge_cases.length ? [{ id: 'edge-cases', label: 'Edge cases' }] : []),
      ...(report.optimizations.length || report.optimized_code
        ? [{ id: 'optimization', label: 'Optimization' }]
        : []),
      ...(report.concepts.length || report.misconceptions.length || report.quiz.length
        ? [{ id: 'learning', label: 'Learning' }]
        : []),
    ]
  }, [analysis])

  useEffect(() => {
    if (!sections.length) return
    let frame = 0
    const update = () => {
      frame = 0
      let current = sections[0].id
      for (const section of sections) {
        const element = document.getElementById(section.id)
        if (element && element.getBoundingClientRect().top <= 150) current = section.id
      }
      setActive(current)
    }
    const onScroll = () => {
      if (!frame) frame = window.requestAnimationFrame(update)
    }
    update()
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => {
      window.removeEventListener('scroll', onScroll)
      if (frame) window.cancelAnimationFrame(frame)
    }
  }, [sections])

  const jump = (line: number) => {
    setHighlight([line])
    const details = sourceRef.current?.querySelector('details')
    if (details) details.open = true
    const pre = details?.querySelector('pre')
    if (pre) pre.scrollTop = Math.max(0, (line - 1) * 24 - 120)
    details?.scrollIntoView({ block: 'center' })
  }

  const reanalyze = (code: string) => {
    const draft = loadDraft()
    const next: Draft = {
      language: draft?.language ?? 'python',
      code,
      problem_statement: draft?.problem_statement ?? '',
      constraints: draft?.constraints ?? '',
      sample_input: draft?.sample_input ?? '',
      expected_output: draft?.expected_output ?? '',
      mode: draft?.mode ?? 'comprehensive',
      level: draft?.level ?? 'intermediate',
      source_topic: draft?.source_topic,
    }
    saveDraft(next)
    navigate('/analyze')
  }

  if (!analysis) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-16">
        <Seo
          title="No analysis yet — Pandora"
          description="Open the workspace to analyze code."
          path="/report"
          noindex
        />
        <div className="panel p-8">
          <h1 className="text-xl font-semibold text-fg">No analysis to show</h1>
          <p className="mt-2 text-sm leading-relaxed text-muted">
            Reports are kept only for this browser tab. Submit code in the workspace to create one.
          </p>
          <div className="mt-5 flex flex-wrap gap-2">
            <Link
              to="/learn"
              className="inline-flex items-center gap-1.5 rounded-lg bg-accent px-3.5 py-2 text-sm text-[#f3f1e9] hover:bg-accent-dark"
            >
              <Sparkles size={14} aria-hidden />
              Ask for a topic
            </Link>
            <Link
              to="/analyze"
              className="inline-flex items-center gap-1.5 rounded-lg border border-line px-3.5 py-2 text-sm text-muted hover:border-accent/50 hover:text-fg"
            >
              <ArrowLeft size={14} aria-hidden />
              Open the workspace
            </Link>
          </div>
        </div>
      </div>
    )
  }

  const { report, meta } = analysis.result
  const lineCount = analysis.code.split(/\r\n?|\n/).length
  const scrollTo = (id: string) => document.getElementById(id)?.scrollIntoView({ block: 'start' })

  return (
    <JumpContext.Provider value={jump}>
      <div className="mx-auto max-w-7xl px-4 py-6">
        <Seo
          title={`${report.identification.name} — analysis`}
          description="Private algorithm analysis report."
          path="/report"
          noindex
        />

        <header className="panel relative mb-5 overflow-hidden p-5 sm:p-6">
          <div
            className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-accent-light/50 to-transparent"
            aria-hidden
          />
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="min-w-0">
              <p className="flex flex-wrap items-center gap-2 text-[11px] font-medium uppercase tracking-[0.14em] text-accent-light">
                <span>{report.language}</span>
                <span className="text-faint">·</span>
                <span className="text-faint">{report.identification.category}</span>
                <span className="text-faint">·</span>
                <span className="normal-case tracking-normal text-faint">{meta.model}</span>
              </p>
              <h1 className="mt-2 text-2xl font-semibold leading-tight tracking-tight text-fg sm:text-3xl">
                {report.identification.name}
              </h1>
              <p className="mt-2 max-w-2xl text-sm leading-relaxed text-muted">
                {report.identification.purpose}
              </p>
              <div className="mt-4 flex flex-wrap items-center gap-2">
                {analysis.topic ? (
                  <Chip tone="border-accent/50 bg-accent/10 text-accent-light">
                    <Sparkles size={11} className="mr-1.5" aria-hidden />
                    Topic: {analysis.topic}
                  </Chip>
                ) : null}
                <Chip tone={`border ${VERDICT_TONE[report.correctness.verdict]}`}>
                  {VERDICT_LABEL[report.correctness.verdict]}
                </Chip>
                <Chip>{report.complexity.worst_time ?? 'complexity unknown'}</Chip>
                <Chip>{meta.chunked ? `${meta.chunks} parts merged` : 'Single pass'}</Chip>
                {meta.calls ? (
                  <Chip>
                    {meta.calls} model call{meta.calls === 1 ? '' : 's'}
                  </Chip>
                ) : null}
                {meta.tokens ? <Chip>{meta.tokens.toLocaleString('en-US')} tokens</Chip> : null}
                {meta.retries ? <Chip>{meta.retries} retr{meta.retries === 1 ? 'y' : 'ies'}</Chip> : null}
                <Chip>{meta.elapsed_ms.toLocaleString('en-US')} ms</Chip>
                {meta.repaired ? <Chip tone="border-warn/40 bg-warn/10 text-warn">repaired output</Chip> : null}
                {meta.inspection.syntax_ok === true ? <Chip>Python AST: valid</Chip> : null}
                {meta.inspection.syntax_ok === false ? (
                  <Chip tone="border-danger/40 bg-danger/10 text-danger">Python AST: error</Chip>
                ) : null}
              </div>
            </div>
            <div className="flex shrink-0 flex-wrap items-center gap-2">
              <Link
                to="/learn"
                className="inline-flex items-center gap-1.5 rounded-lg border border-accent/50 bg-accent/10 px-3 py-2 text-xs text-accent-light transition-colors hover:bg-accent/20 hover:text-fg"
              >
                <Sparkles size={13} aria-hidden />
                Learn another topic
              </Link>
              <Link
                to="/analyze"
                className="inline-flex items-center gap-1.5 rounded-lg border border-line px-3 py-2 text-xs text-muted transition-colors hover:border-accent/50 hover:text-fg"
              >
                <ArrowLeft size={13} aria-hidden />
                New analysis
              </Link>
            </div>
          </div>
          <p className="mt-4 flex items-center gap-2 border-t border-line pt-3 text-[11px] text-faint">
            <ShieldCheck size={13} aria-hidden />
            Static analysis only. Code was not executed, compiled or benchmarked.
          </p>
        </header>

        {!report.supported ? (
          <div className="mt-6 rounded-xl border border-warn/40 bg-warn/10 p-5">
            <h2 className="text-sm font-medium text-warn">This submission was not analyzable</h2>
            <p className="mt-1.5 text-sm leading-relaxed text-muted">{report.correctness.evidence}</p>
            <Link to="/analyze" className="mt-3 inline-block text-sm text-accent-light hover:text-fg">
              Submit algorithm source code
            </Link>
          </div>
        ) : null}

        {report.supported && <SummaryCharts report={report} lines={lineCount} />}

        <div ref={sourceRef} className="mt-5 scroll-mt-20">
          <details className="group rounded-xl border border-line bg-surface">
            <summary className="flex cursor-pointer items-center justify-between px-4 py-3 text-xs text-muted">
              <span>
                Source code · {lineCount} line{lineCount === 1 ? '' : 's'}
              </span>
              <span className="text-faint group-open:hidden">Show</span>
              <span className="hidden text-faint group-open:inline">Hide</span>
            </summary>
            <div className="border-t border-line p-3">
              <CodeBlock code={analysis.code} highlight={highlight} maxHeight={360} />
            </div>
          </details>
        </div>

        <div className="mt-6 grid gap-8 lg:grid-cols-[184px_minmax(0,1fr)]">
          <aside className="min-w-0 lg:sticky lg:top-24 lg:self-start">
            <p className="mb-2 hidden px-3 text-[10px] font-medium uppercase tracking-[0.16em] text-faint lg:block">
              On this page
            </p>
            <nav aria-label="Report sections" className="flex w-full min-w-0 gap-1 overflow-x-auto lg:flex-col">
              {sections.map((section) => (
                <button
                  key={section.id}
                  type="button"
                  onClick={() => scrollTo(section.id)}
                  aria-current={active === section.id ? 'location' : undefined}
                  className={`whitespace-nowrap rounded-lg px-3 py-2 text-left text-sm transition-colors ${
                    active === section.id
                      ? 'bg-surface text-fg shadow-[inset_2px_0_0_var(--color-accent-light)]'
                      : 'text-muted hover:bg-surface/60 hover:text-fg'
                  }`}
                >
                  {section.label}
                </button>
              ))}
            </nav>
          </aside>

          <div className="min-w-0">
            {report.supported ? (
              <>
                <Overview report={report} inspection={meta.inspection} />
                <Anatomy report={report} />
                <Complexity report={report} />
                {report.walkthrough && report.walkthrough.steps.length ? (
                  <Walkthrough report={report} code={analysis.code} />
                ) : null}
                <Findings report={report} />
                <Optimization report={report} code={analysis.code} onReanalyze={reanalyze} />
                <Learning report={report} />

                {report.limitations.length ? (
                  <section className="border-t border-line py-8">
                    <h2 className="text-sm font-medium text-fg">Limitations of this analysis</h2>
                    <ul className="mt-2 list-disc space-y-1 pl-5 text-sm text-muted">
                      {report.limitations.map((item) => (
                        <li key={item}>{item}</li>
                      ))}
                    </ul>
                  </section>
                ) : null}
              </>
            ) : null}
          </div>
        </div>
      </div>
    </JumpContext.Provider>
  )
}
