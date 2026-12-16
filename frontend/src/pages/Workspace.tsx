import { useCallback, useEffect, useRef, useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { AlertCircle, Maximize2, Minimize2, Play, RotateCcw, Sparkles } from 'lucide-react'
import { analyze, pendingKey, type Stage, type StageDetail } from '../api'
import { CodeEditor } from '../components/CodeEditor'
import { AnalysisProgress } from '../components/Loader'
import { Seo } from '../components/Seo'
import { EXAMPLES, LANGUAGES } from '../lib/examples'
import { inputFromDraft, loadDraft, saveAnalysis, saveDraft, type Draft } from '../store'
import type { Level, Mode } from '../types'

const MAX_CHARS = 60000

const DEFAULT_DRAFT: Draft = {
  language: 'python',
  code: '',
  problem_statement: '',
  constraints: '',
  sample_input: '',
  expected_output: '',
  mode: 'comprehensive',
  level: 'intermediate',
}

const MODES: { value: Mode; label: string }[] = [
  { value: 'quick', label: 'Quick' },
  { value: 'comprehensive', label: 'Comprehensive' },
  { value: 'learning', label: 'Learning' },
]

const LEVELS: { value: Level; label: string }[] = [
  { value: 'beginner', label: 'Beginner' },
  { value: 'intermediate', label: 'Intermediate' },
  { value: 'advanced', label: 'Advanced' },
]

const CONTEXT_FIELDS = [
  ['problem_statement', 'Problem statement', 'What should this code do?'],
  ['constraints', 'Constraints', 'e.g. n ≤ 10^5, values may be negative'],
  ['sample_input', 'Sample input', 'One small example input'],
  ['expected_output', 'Expected output', 'What the example should return'],
] as const

export default function Workspace() {
  const navigate = useNavigate()
  const location = useLocation()
  const autoRun = Boolean((location.state as { autoRun?: boolean } | null)?.autoRun)
  const autoRan = useRef(false)
  const [draft, setDraft] = useState<Draft>(() => loadDraft() ?? DEFAULT_DRAFT)
  const [stage, setStage] = useState<Stage | null>(null)
  const [phase, setPhase] = useState<Stage>('validating')
  const [detail, setDetail] = useState<StageDetail>()
  const [startedAt, setStartedAt] = useState(0)
  const [error, setError] = useState<string | null>(null)
  const [expanded, setExpanded] = useState(false)
  const [notice, setNotice] = useState('')
  const abortRef = useRef<AbortController | null>(null)

  const update = (patch: Partial<Draft>) => {
    setDraft((current) => ({ ...current, ...patch }))
  }

  useEffect(() => {
    const persist = () => saveDraft(draft)
    const timer = setTimeout(persist, 250)
    window.addEventListener('pagehide', persist)
    return () => {
      clearTimeout(timer)
      window.removeEventListener('pagehide', persist)
    }
  }, [draft])
  useEffect(
    () => () => {
      if (!abortRef.current) return
      abortRef.current.abort()
    },
    [],
  )

  const run = useCallback(
    async (resume = false) => {
      if (stage || abortRef.current) return
      if (!draft.code.trim()) {
        setError('Add some source code before you analyze.')
        return
      }
      saveDraft(draft)
      setExpanded(false)
      const controller = new AbortController()
      abortRef.current = controller
      setError(null)
      setStartedAt(Date.now())
      setDetail(undefined)
      setStage('validating')
      setPhase('validating')
      try {
        const result = await analyze(inputFromDraft(draft), {
          onStage: (next, extra) => {
            setStage(next)
            if (!['waiting_rate_limit', 'retrying', 'reconnecting', 'switching_key'].includes(next)) {
              setPhase(next)
            }
            setDetail((old) => ({ index: old?.index, total: old?.total, ...extra }))
          },
          signal: controller.signal,
          resume,
        })
        if (controller.signal.aborted) return
        saveAnalysis({ result, code: draft.code, topic: draft.source_topic })
        navigate('/report')
      } catch (cause) {
        if (controller.signal.aborted) {
          setError('Analysis cancelled. Your code is unchanged.')
        } else {
          setError(cause instanceof Error ? cause.message : 'The analysis failed. Try again.')
        }
      } finally {
        setStage(null)
        setDetail(undefined)
        abortRef.current = null
      }
    },
    [draft, navigate, stage],
  )

  useEffect(() => {
    if (!autoRun) return
    let cancelled = false
    const timer = window.setTimeout(() => {
      if (cancelled || autoRan.current) return
      autoRan.current = true
      navigate('/analyze', { replace: true, state: null })
      void run()
    }, 80)
    return () => {
      cancelled = true
      window.clearTimeout(timer)
    }
  }, [autoRun, navigate, run])

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.defaultPrevented || event.repeat) return
      const target = event.target as HTMLElement | null
      if (target?.closest('.monaco-editor, textarea, input, select, [contenteditable="true"]')) return
      if ((event.ctrlKey || event.metaKey) && !event.altKey && event.key === 'Enter') {
        event.preventDefault()
        void run()
      } else if (event.key === 'Escape' && expanded) {
        event.preventDefault()
        setExpanded(false)
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [run, expanded])

  useEffect(() => {
    if (!notice) return
    const timer = setTimeout(() => setNotice(''), 2400)
    return () => clearTimeout(timer)
  }, [notice])

  const canResume = Boolean(pendingKey(inputFromDraft(draft)))
  const running = stage !== null
  const lines = draft.code ? draft.code.split('\n').length : 0
  const contextChars = CONTEXT_FIELDS.reduce((sum, [field]) => sum + draft[field].length, 0)
  const totalChars = draft.code.length + contextChars
  const overLimit = totalChars > MAX_CHARS

  const editor = (
    <div
      onKeyDown={(e) => {
        if (e.key === 'Escape' && e.target instanceof HTMLButtonElement) setExpanded(false)
      }}
      className={expanded ? 'fixed inset-0 z-40 flex flex-col bg-bg' : 'flex h-full flex-col'}
    >
      <div className="flex items-center justify-between border-b border-line px-3 py-2">
        <span className="flex items-center gap-2 font-mono text-[11px] uppercase tracking-[0.12em] text-faint">
          <span className="h-1.5 w-1.5 rounded-full bg-accent-light" aria-hidden />
          source · {draft.language}
        </span>
        <details className="relative ml-auto text-xs text-muted">
          <summary className="rounded-md px-2 py-2 hover:bg-raised hover:text-fg">Shortcuts</summary>
          <div className="panel absolute right-0 z-20 w-60 p-4 text-xs leading-6 shadow-xl">
            <b className="text-fg">Editor · Ctrl or ⌘</b>
            <p>Enter · Analyze</p>
            <p>S · Save draft in this tab</p>
            <p>Shift F · Toggle fullscreen</p>
            <p>Esc · Exit fullscreen</p>
            <p className="mt-2 border-t border-line pt-2 text-faint">Built into Monaco</p>
            <p>F · Find &nbsp; / · Toggle comment</p>
            <p>Z · Undo &nbsp; F1 · Command palette</p>
          </div>
        </details>
        <button
          type="button"
          title="Toggle fullscreen (Ctrl/⌘ Shift F)"
          onClick={() => setExpanded((value) => !value)}
          className="flex items-center gap-1 rounded-md px-2 py-1 text-xs text-muted hover:bg-raised hover:text-fg"
          aria-label={expanded ? 'Exit fullscreen editor' : 'Open fullscreen editor'}
        >
          {expanded ? <Minimize2 size={13} aria-hidden /> : <Maximize2 size={13} aria-hidden />}
          {expanded ? 'Exit' : 'Fullscreen'}
        </button>
      </div>
      <div className="min-h-0 flex-1">
        <CodeEditor
          actions={{
            run: () => void run(),
            fullscreen: () => setExpanded((v) => !v),
            exit: () => setExpanded(false),
            save: () => setNotice(saveDraft(draft) ? 'Draft saved in this tab' : 'Draft kept in memory only'),
          }}
          value={draft.code}
          language={draft.language}
          onChange={(code) => update({ code, source_topic: undefined })}
          height="100%"
        />
      </div>
      <div className="relative border-t border-line px-3 py-2">
        <div className="flex items-center gap-3 text-[11px] text-faint">
          <span className="font-mono tnum">{lines} lines</span>
          <span className="font-mono tnum">{draft.code.length.toLocaleString('en-US')} chars</span>
          <span role="status" className="ml-auto truncate text-muted">
            {notice || 'Ctrl/⌘ + Enter to analyze'}
          </span>
        </div>
        <div className="absolute inset-x-0 bottom-0 h-0.5 bg-line" aria-hidden>
          <div
            className={`h-full transition-[width] ${overLimit ? 'bg-danger' : 'bg-accent'}`}
            style={{ width: `${Math.min(100, (100 * totalChars) / MAX_CHARS)}%` }}
          />
        </div>
      </div>
    </div>
  )

  return (
    <div className="mx-auto max-w-7xl px-4 py-6">
      <Seo
        title="Workspace — Pandora"
        description="Submit source code for structured algorithm analysis."
        path="/analyze"
        noindex
      />

      <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-[11px] font-medium uppercase tracking-[0.16em] text-accent-light">Workspace</p>
          <h1 className="mt-1 text-2xl font-semibold tracking-tight text-fg">Analyze a solution</h1>
        </div>
        <p className="max-w-md text-xs leading-relaxed text-muted">
          Static analysis only. Pandora reads your code and never executes it. Large files are split into
          parts automatically and merged into one report.
        </p>
      </div>

      {draft.source_topic ? (
        <div className="panel mb-4 flex flex-wrap items-center gap-2.5 px-3 py-2.5 text-xs">
          <Sparkles size={14} className="shrink-0 text-accent-light" aria-hidden />
          <span className="text-muted">Learning topic</span>
          <span className="font-medium text-fg">{draft.source_topic}</span>
          <Link to="/learn" className="ml-auto text-accent-light hover:text-fg">
            Ask another topic
          </Link>
        </div>
      ) : null}

      <div className="panel mb-4 flex flex-wrap items-center gap-2 px-3 py-2.5 sm:gap-3">
        <label className="flex items-center gap-2 text-xs text-muted">
          Language
          <select
            value={draft.language}
            onChange={(event) =>
              update({ language: event.target.value as Draft['language'], source_topic: undefined })
            }
            className="rounded-lg border border-line bg-bg px-2.5 py-1.5 text-xs text-fg"
          >
            {LANGUAGES.map((item) => (
              <option key={item.value} value={item.value}>
                {item.label}
              </option>
            ))}
          </select>
        </label>

        <label className="flex items-center gap-2 text-xs text-muted">
          Example
          <select
            value=""
            onChange={(event) => {
              const example = EXAMPLES.find((item) => item.id === event.target.value)
              if (!example) return
              if (draft.code.trim() && !window.confirm('Replace the current code with this example?')) return
              update({
                code: example.code,
                language: example.language,
                problem_statement: example.problem,
                source_topic: undefined,
              })
            }}
            className="rounded-lg border border-line bg-bg px-2.5 py-1.5 text-xs text-fg"
          >
            <option value="">Load an example…</option>
            {EXAMPLES.map((example) => (
              <option key={example.id} value={example.id}>
                {example.name}
              </option>
            ))}
          </select>
        </label>

        <span className="hidden h-5 w-px bg-line sm:block" aria-hidden />

        <label className="flex items-center gap-2 text-xs text-muted">
          Mode
          <select
            value={draft.mode}
            onChange={(event) => update({ mode: event.target.value as Mode })}
            className="rounded-lg border border-line bg-bg px-2.5 py-1.5 text-xs text-fg"
          >
            {MODES.map((item) => (
              <option key={item.value} value={item.value}>
                {item.label}
              </option>
            ))}
          </select>
        </label>

        <label className="flex items-center gap-2 text-xs text-muted">
          Level
          <select
            value={draft.level}
            onChange={(event) => update({ level: event.target.value as Level })}
            className="rounded-lg border border-line bg-bg px-2.5 py-1.5 text-xs text-fg"
          >
            {LEVELS.map((item) => (
              <option key={item.value} value={item.value}>
                {item.label}
              </option>
            ))}
          </select>
        </label>

        <div className="ml-auto flex items-center gap-2">
          <button
            type="button"
            onClick={() => {
              if (!window.confirm('Clear the editor and context?')) return
              const cleared = { ...DEFAULT_DRAFT, language: draft.language }
              saveDraft(cleared)
              setDraft(cleared)
              setError(null)
            }}
            className="inline-flex items-center gap-1 rounded-lg border border-line px-2.5 py-1.5 text-xs text-muted transition-colors hover:border-line hover:text-fg"
          >
            <RotateCcw size={12} aria-hidden />
            Clear
          </button>
          <button
            type="button"
            onClick={() => void run()}
            title="Analyze code (Ctrl/⌘ Enter)"
            aria-keyshortcuts="Control+Enter Meta+Enter"
            disabled={running}
            className="inline-flex items-center gap-1.5 rounded-lg bg-accent px-3.5 py-2 text-xs font-medium text-[#f3f1e9] transition-colors hover:bg-accent-dark disabled:opacity-60"
          >
            <Play size={13} aria-hidden />
            {running ? 'Analyzing…' : 'Analyze'}
          </button>
        </div>
      </div>

      {overLimit ? (
        <p
          role="alert"
          className="mb-4 flex items-center gap-2 rounded-lg border border-danger/40 bg-danger/10 px-3 py-2 text-xs text-danger"
        >
          <AlertCircle size={14} aria-hidden />
          Code and context use {totalChars.toLocaleString('en-US')} of {MAX_CHARS.toLocaleString('en-US')}{' '}
          characters. Shorten the source or context before analyzing.
        </p>
      ) : null}

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-[minmax(0,1fr)_360px]">
        <div className="panel h-[460px] overflow-hidden bg-surface lg:h-[calc(100vh-240px)] lg:min-h-[520px]">
          {editor}
        </div>

        <aside
          className={running || error || canResume ? 'order-first space-y-4 lg:order-last' : 'space-y-4'}
        >
          {running ? (
            <AnalysisProgress
              stage={stage ?? 'validating'}
              phase={phase}
              detail={detail}
              startedAt={startedAt}
              onCancel={() => abortRef.current?.abort()}
            />
          ) : null}

          {!running && canResume ? (
            <div className="panel p-4">
              <h2 className="text-sm font-medium text-fg">Resume previous analysis</h2>
              <p className="mt-1 text-xs leading-relaxed text-muted">
                Your last run stopped before finishing. Completed parts stay saved for this tab.
              </p>
              <button
                type="button"
                onClick={() => void run(true)}
                className="mt-3 w-full rounded-lg border border-accent/50 bg-accent/10 px-3 py-2 text-sm text-accent-light transition-colors hover:bg-accent/20"
              >
                Resume analysis
              </button>
            </div>
          ) : null}

          {error ? (
            <div
              role="alert"
              className="flex items-start gap-2.5 rounded-xl border border-danger/40 bg-danger/10 p-3.5 text-sm text-danger"
            >
              <AlertCircle size={16} className="mt-0.5 shrink-0" aria-hidden />
              <p className="leading-relaxed">{error}</p>
            </div>
          ) : null}

          <div className={running ? 'panel hidden p-4 lg:block' : 'panel p-4'}>
            <div className="flex items-center justify-between">
              <h2 className="text-xs font-medium uppercase tracking-[0.12em] text-faint">Context</h2>
              <span className="rounded-md border border-line px-1.5 py-0.5 text-[10px] text-faint">Optional</span>
            </div>
            <p className="mt-2 text-xs leading-relaxed text-muted">
              A problem statement helps Pandora judge intent and constraints.
            </p>
            <div className="mt-4 space-y-3">
              {CONTEXT_FIELDS.map(([field, label, placeholder]) => (
                <label key={field} className="block text-xs text-muted">
                  <span className="flex items-center justify-between gap-2">
                    {label}
                    <span className="font-mono text-[10px] text-faint tnum">
                      {draft[field].length.toLocaleString('en-US')}
                    </span>
                  </span>
                  <textarea
                    value={draft[field]}
                    onChange={(event) => update({ [field]: event.target.value } as Partial<Draft>)}
                    rows={field === 'problem_statement' ? 4 : 2}
                    className="mt-1.5 w-full resize-y rounded-lg border border-line bg-bg px-2.5 py-2 text-xs leading-relaxed text-fg placeholder:text-faint"
                    placeholder={placeholder}
                  />
                </label>
              ))}
            </div>
            <p className="mt-3 text-[11px] leading-relaxed text-faint">
              Without a problem statement Pandora infers intent and marks the verdict as unverified rather
              than incorrect.
            </p>
          </div>
        </aside>
      </div>
    </div>
  )
}
