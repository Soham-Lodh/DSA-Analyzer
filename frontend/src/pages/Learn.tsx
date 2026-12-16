import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react'
import { Link, useNavigate } from 'react-router-dom'
import {
  ArrowUp,
  Bot,
  Check,
  Code2,
  Copy,
  Lightbulb,
  LoaderCircle,
  Play,
  RotateCcw,
  ShieldCheck,
  Sparkles,
  Square,
} from 'lucide-react'
import {
  AssistantRuntimeProvider,
  AuiIf,
  ComposerPrimitive,
  MessagePrimitive,
  ThreadPrimitive,
  useAui,
  useAuiState,
  useLocalRuntime,
  type ChatModelAdapter,
  type DataMessagePartProps,
} from '@assistant-ui/react'
import { MarkdownTextPrimitive } from '@assistant-ui/react-markdown'
import { generateTopicCode } from '../api'
import { Seo } from '../components/Seo'
import { CodeBlock, Chip } from '../components/ui'
import { LANGUAGES } from '../lib/examples'
import { draftFromTopic, saveDraft } from '../store'
import type { Language, Level, TopicDraft, TopicRequest } from '../types'

type TopicCodeData = { draft: TopicDraft; revised: boolean }

type LearnUi = { level: Level; cancelAuto: () => void }
const LearnUiContext = createContext<LearnUi>({ level: 'intermediate', cancelAuto: () => {} })

const SUGGESTIONS = [
  'Merge sort',
  'Binary search',
  'Dijkstra shortest path',
  'Quick sort',
  'Reverse a linked list',
  '0/1 knapsack',
]

const LEVELS: { value: Level; label: string }[] = [
  { value: 'beginner', label: 'Beginner' },
  { value: 'intermediate', label: 'Intermediate' },
  { value: 'advanced', label: 'Advanced' },
]

type LoosePart = { type: string; name?: string; text?: string; data?: unknown }

function partsOf(message: unknown): LoosePart[] {
  const content = (message as { content?: unknown }).content
  return Array.isArray(content) ? (content as LoosePart[]) : []
}

function textOf(message: unknown): string {
  return partsOf(message)
    .filter((part) => part.type === 'text')
    .map((part) => part.text ?? '')
    .join('\n')
    .trim()
}

function latestTopicCode(messages: readonly unknown[]): TopicCodeData | null {
  let found: TopicCodeData | null = null
  for (const message of messages) {
    if ((message as { role?: string }).role !== 'assistant') continue
    for (const part of partsOf(message)) {
      if (part.type === 'data' && part.name === 'topic-code' && part.data) {
        found = part.data as TopicCodeData
      }
    }
  }
  return found
}

function isAbort(cause: unknown, signal: AbortSignal): boolean {
  if (signal.aborted) return true
  if (cause instanceof DOMException && cause.name === 'AbortError') return true
  return cause instanceof Error && cause.name === 'AbortError'
}

function languageLabel(value: string): string {
  return LANGUAGES.find((item) => item.value === value)?.label ?? value
}

function AssistantAvatar() {
  return (
    <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border border-accent/30 bg-accent/10 text-accent-light">
      <Bot size={15} aria-hidden />
    </span>
  )
}

function AssistantText() {
  return <MarkdownTextPrimitive smooth={false} className="aui-md text-sm leading-relaxed text-fg" />
}

function UserMessage() {
  return (
    <MessagePrimitive.Root className="mb-4 flex justify-end">
      <div className="max-w-[86%] rounded-2xl rounded-br-md bg-accent px-3.5 py-2.5 text-sm text-[#f3f1e9]">
        <MessagePrimitive.Parts
          components={{
            Text: ({ text }) => <p className="whitespace-pre-wrap leading-relaxed">{text}</p>,
          }}
        />
      </div>
    </MessagePrimitive.Root>
  )
}

function AssistantMessage() {
  return (
    <MessagePrimitive.Root className="mb-5 flex gap-3">
      <AssistantAvatar />
      <div className="min-w-0 flex-1 space-y-3">
        <MessagePrimitive.Parts
          components={{
            Text: AssistantText,
            data: { by_name: { 'topic-code': TopicCodeCard } },
          }}
        />
      </div>
    </MessagePrimitive.Root>
  )
}

function TopicCodeCard({ data }: DataMessagePartProps<TopicCodeData>) {
  const navigate = useNavigate()
  const ui = useContext(LearnUiContext)
  const [copied, setCopied] = useState(false)
  const timer = useRef<number | null>(null)
  const { draft, revised } = data

  useEffect(
    () => () => {
      if (timer.current !== null) window.clearTimeout(timer.current)
    },
    [],
  )

  const save = () => {
    ui.cancelAuto()
    const next = draftFromTopic(draft, ui.level)
    saveDraft(next)
    return next
  }

  const analyzeNow = () => {
    save()
    navigate('/analyze', { state: { autoRun: true } })
  }

  const openWorkspace = () => {
    save()
    navigate('/analyze')
  }

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(draft.code)
      setCopied(true)
      if (timer.current !== null) window.clearTimeout(timer.current)
      timer.current = window.setTimeout(() => setCopied(false), 1800)
    } catch {
      /* clipboard may be blocked */
    }
  }

  return (
    <article className="panel overflow-hidden">
      <header className="flex flex-wrap items-start justify-between gap-3 border-b border-line px-4 py-3.5">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <Code2 size={15} className="shrink-0 text-accent-light" aria-hidden />
            <h3 className="text-sm font-semibold text-fg">{draft.title}</h3>
            <Chip tone="border-accent/40 bg-accent/10 text-accent-light">
              {languageLabel(draft.language)}
            </Chip>
            {revised ? <Chip>revised example</Chip> : <Chip>generated example</Chip>}
          </div>
          <p className="mt-2 text-sm leading-relaxed text-muted">{draft.summary}</p>
        </div>
      </header>

      <div className="space-y-3 px-4 py-3.5">
        <p className="text-xs leading-relaxed text-muted">
          <span className="font-medium text-fg">Problem.</span> {draft.problem_statement}
        </p>
        {draft.sample_input || draft.expected_output || draft.constraints ? (
          <dl className="grid gap-2 text-xs sm:grid-cols-2">
            {draft.sample_input ? (
              <div className="rounded-lg border border-line bg-bg/60 px-3 py-2">
                <dt className="text-[10px] font-medium uppercase tracking-[0.12em] text-faint">
                  Sample input
                </dt>
                <dd className="mt-1 whitespace-pre-wrap font-mono text-[11px] text-fg/90">
                  {draft.sample_input}
                </dd>
              </div>
            ) : null}
            {draft.expected_output ? (
              <div className="rounded-lg border border-line bg-bg/60 px-3 py-2">
                <dt className="text-[10px] font-medium uppercase tracking-[0.12em] text-faint">
                  Expected output
                </dt>
                <dd className="mt-1 whitespace-pre-wrap font-mono text-[11px] text-fg/90">
                  {draft.expected_output}
                </dd>
              </div>
            ) : null}
            {draft.constraints ? (
              <div className="rounded-lg border border-line bg-bg/60 px-3 py-2 sm:col-span-2">
                <dt className="text-[10px] font-medium uppercase tracking-[0.12em] text-faint">
                  Constraints
                </dt>
                <dd className="mt-1 leading-relaxed text-fg/90">{draft.constraints}</dd>
              </div>
            ) : null}
          </dl>
        ) : null}

        <CodeBlock code={draft.code} maxHeight={300} />

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={analyzeNow}
            className="inline-flex items-center gap-1.5 rounded-lg bg-accent px-3.5 py-2 text-xs font-medium text-[#f3f1e9] transition-colors hover:bg-accent-dark"
          >
            <Play size={12} aria-hidden />
            Analyze this code
          </button>
          <button
            type="button"
            onClick={openWorkspace}
            className="inline-flex items-center gap-1.5 rounded-lg border border-line px-3 py-2 text-xs text-muted transition-colors hover:border-accent/50 hover:text-fg"
          >
            Open in workspace
          </button>
          <button
            type="button"
            onClick={() => void copy()}
            className="ml-auto inline-flex items-center gap-1.5 rounded-lg border border-line px-3 py-2 text-xs text-muted transition-colors hover:border-accent/50 hover:text-fg"
            aria-label="Copy generated code"
          >
            {copied ? <Check size={12} aria-hidden /> : <Copy size={12} aria-hidden />}
            {copied ? 'Copied' : 'Copy code'}
          </button>
        </div>
      </div>
    </article>
  )
}

function TypingRow() {
  return (
    <div className="mb-4 flex items-center gap-3" role="status" aria-live="polite">
      <AssistantAvatar />
      <div className="panel flex items-center gap-1.5 px-3 py-2.5 text-xs text-muted">
        <span className="h-1.5 w-1.5 motion-safe:animate-bounce rounded-full bg-accent-light [animation-delay:-0.2s]" />
        <span className="h-1.5 w-1.5 motion-safe:animate-bounce rounded-full bg-accent-light [animation-delay:-0.1s]" />
        <span className="h-1.5 w-1.5 motion-safe:animate-bounce rounded-full bg-accent-light" />
        <span className="ml-1.5">Writing the example…</span>
      </div>
    </div>
  )
}

function Welcome() {
  return (
    <div className="mx-auto flex h-full max-w-xl flex-col items-center justify-center px-2 py-8 text-center">
      <span className="flex h-12 w-12 items-center justify-center rounded-2xl border border-accent/30 bg-accent/10 text-accent-light">
        <Sparkles size={20} aria-hidden />
      </span>
      <h2 className="mt-4 text-lg font-semibold tracking-tight text-fg">
        What do you want to learn?
      </h2>
      <p className="mt-2 max-w-md text-sm leading-relaxed text-muted">
        Name an algorithm or data structure. Pandora writes a short, readable example, sends it to
        the analysis workspace and opens the full visual report.
      </p>
      <div className="mt-5 flex flex-wrap justify-center gap-2">
        {SUGGESTIONS.map((topic) => (
          <ThreadPrimitive.Suggestion
            key={topic}
            prompt={topic}
            send
            className="rounded-full border border-line bg-surface/70 px-3 py-1.5 text-xs text-muted transition-colors hover:border-accent/50 hover:bg-raised hover:text-fg"
          >
            {topic}
          </ThreadPrimitive.Suggestion>
        ))}
      </div>
    </div>
  )
}

function ChatHeader({
  language,
  setLanguage,
  level,
  setLevel,
  onReset,
  handoff,
}: {
  language: Language
  setLanguage: (value: Language) => void
  level: Level
  setLevel: (value: Level) => void
  onReset: () => void
  handoff: boolean
}) {
  const aui = useAui()
  const running = useAuiState((state) => state.thread.isRunning)
  return (
    <div className="flex flex-wrap items-center gap-2 border-b border-line px-3 py-2.5 sm:px-4">
      <span className="flex h-2 w-2 shrink-0 rounded-full bg-accent-light" aria-hidden />
      <div className="mr-auto min-w-0">
        <p className="text-xs font-medium text-fg">Pandora tutor</p>
        <p className="truncate text-[11px] text-faint">Writes code, then opens the report</p>
      </div>

      {handoff ? (
        <span
          role="status"
          className="hidden items-center gap-1.5 rounded-full border border-accent/40 bg-accent/10 px-2.5 py-1 text-[11px] text-accent-light sm:inline-flex"
        >
          <LoaderCircle size={12} className="motion-safe:animate-spin" aria-hidden />
          Opening analysis…
        </span>
      ) : null}

      <label className="flex items-center gap-1.5 text-[11px] text-faint">
        <span className="sr-only">Language</span>
        <select
          value={language}
          onChange={(event) => setLanguage(event.target.value as Language)}
          className="rounded-md border border-line bg-bg px-2 py-1.5 text-[11px] text-fg"
          aria-label="Language"
        >
          {LANGUAGES.map((item) => (
            <option key={item.value} value={item.value}>
              {item.label}
            </option>
          ))}
        </select>
      </label>

      <label className="flex items-center gap-1.5 text-[11px] text-faint">
        <span className="sr-only">Level</span>
        <select
          value={level}
          onChange={(event) => setLevel(event.target.value as Level)}
          className="rounded-md border border-line bg-bg px-2 py-1.5 text-[11px] text-fg"
          aria-label="Level"
        >
          {LEVELS.map((item) => (
            <option key={item.value} value={item.value}>
              {item.label}
            </option>
          ))}
        </select>
      </label>

      <button
        type="button"
        onClick={() => {
          if (running) aui.thread.cancelRun()
          onReset()
          aui.thread.reset()
        }}
        className="inline-flex items-center gap-1.5 rounded-md border border-line px-2.5 py-1.5 text-[11px] text-muted transition-colors hover:border-accent/50 hover:text-fg"
      >
        <RotateCcw size={11} aria-hidden />
        New topic
      </button>
    </div>
  )
}

function ComposerBar({
  autoAnalyze,
  setAutoAnalyze,
}: {
  autoAnalyze: boolean
  setAutoAnalyze: (value: boolean) => void
}) {
  return (
    <ComposerPrimitive.Root className="border-t border-line bg-surface/70 p-3">
      <div className="rounded-xl border border-line bg-bg/70 transition-colors focus-within:border-accent-light/70">
        <ComposerPrimitive.Input
          rows={1}
          maxRows={6}
          submitMode="enter"
          placeholder="Ask about an algorithm, e.g. merge sort…"
          className="max-h-40 w-full resize-none bg-transparent px-3.5 pb-1 pt-3 text-sm leading-relaxed text-fg outline-none placeholder:text-faint"
          aria-label="Ask about an algorithm"
        />
        <div className="flex flex-wrap items-center gap-2 px-2.5 pb-2.5 pt-1">
          <label className="flex cursor-pointer items-center gap-2 text-[11px] text-muted">
            <input
              type="checkbox"
              checked={autoAnalyze}
              onChange={(event) => setAutoAnalyze(event.target.checked)}
              className="peer sr-only"
            />
            <span
              aria-hidden
              className={`relative inline-flex h-4 w-7 shrink-0 items-center rounded-full border transition-colors peer-focus-visible:outline peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-accent-light ${
                autoAnalyze ? 'border-accent-light/60 bg-accent/70' : 'border-line bg-raised'
              }`}
            >
              <span
                className={`h-2.5 w-2.5 rounded-full bg-fg transition-transform ${
                  autoAnalyze ? 'translate-x-[15px]' : 'translate-x-[3px]'
                }`}
              />
            </span>
            Analyze automatically after writing
          </label>
          <span className="ml-auto hidden text-[11px] text-faint sm:inline">
            Enter to send · Shift+Enter for a new line
          </span>
          <AuiIf condition={(state) => !state.thread.isRunning}>
            <ComposerPrimitive.Send
              className="flex h-9 w-9 items-center justify-center rounded-lg bg-accent text-[#f3f1e9] transition-colors hover:bg-accent-dark disabled:cursor-not-allowed disabled:opacity-40"
              aria-label="Send topic"
              title="Send"
            >
              <ArrowUp size={16} aria-hidden />
            </ComposerPrimitive.Send>
          </AuiIf>
          <AuiIf condition={(state) => state.thread.isRunning}>
            <ComposerPrimitive.Cancel
              className="flex h-9 w-9 items-center justify-center rounded-lg border border-line bg-raised text-muted transition-colors hover:text-fg"
              aria-label="Stop generating"
              title="Stop"
            >
              <Square size={13} aria-hidden />
            </ComposerPrimitive.Cancel>
          </AuiIf>
        </div>
      </div>
    </ComposerPrimitive.Root>
  )
}

function LearnSidebar() {
  const steps = [
    { title: 'Ask a topic', body: 'Write what you want to study, or pick a suggestion.' },
    { title: 'Pandora writes code', body: 'A short teaching example in your chosen language.' },
    { title: 'Read the report', body: 'The workspace analyzes it and opens the full visual report.' },
  ]
  return (
    <aside className="space-y-4">
      <section className="panel p-4">
        <h2 className="text-xs font-medium uppercase tracking-[0.12em] text-faint">How it works</h2>
        <ol className="mt-3 space-y-3.5">
          {steps.map((step, index) => (
            <li key={step.title} className="flex gap-3">
              <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full border border-accent/40 bg-accent/10 font-mono text-[10px] text-accent-light">
                {index + 1}
              </span>
              <div>
                <h3 className="text-xs font-medium text-fg">{step.title}</h3>
                <p className="mt-0.5 text-xs leading-relaxed text-muted">{step.body}</p>
              </div>
            </li>
          ))}
        </ol>
      </section>

      <section className="panel p-4">
        <h2 className="flex items-center gap-2 text-xs font-medium uppercase tracking-[0.12em] text-faint">
          <Lightbulb size={13} className="text-accent-light" aria-hidden />
          Tips
        </h2>
        <ul className="mt-3 space-y-2 text-xs leading-relaxed text-muted">
          <li>Be specific: “merge sort in Python with recursion” gives a tighter example.</li>
          <li>Ask follow-ups to revise the code, like “make it iterative” or “use a while loop”.</li>
          <li>Save the example, then open the workspace to edit it before analysis.</li>
        </ul>
      </section>

      <section className="rounded-xl border border-line bg-surface/50 p-4">
        <p className="flex items-start gap-2 text-[11px] leading-relaxed text-faint">
          <ShieldCheck size={14} className="mt-0.5 shrink-0 text-accent-light" aria-hidden />
          Pandora never executes generated or submitted code. Analysis is static.
        </p>
        <Link
          to="/analyze"
          className="mt-3 inline-flex items-center gap-1 text-xs text-accent-light hover:text-fg"
        >
          Go to the workspace
          <ArrowUp size={12} className="rotate-45" aria-hidden />
        </Link>
      </section>
    </aside>
  )
}

function LearnApp() {
  const navigate = useNavigate()
  const [language, setLanguage] = useState<Language>('python')
  const [level, setLevel] = useState<Level>('intermediate')
  const [autoAnalyze, setAutoAnalyze] = useState(true)
  const [handoff, setHandoff] = useState(false)
  const timerRef = useRef<number | null>(null)

  const cancelAuto = useCallback(() => {
    if (timerRef.current !== null) {
      window.clearTimeout(timerRef.current)
      timerRef.current = null
    }
    setHandoff(false)
  }, [])

  useEffect(
    () => () => {
      if (timerRef.current !== null) {
        window.clearTimeout(timerRef.current)
        timerRef.current = null
      }
    },
    [],
  )

  const optionsRef = useRef<{
    language: Language
    level: Level
    autoAnalyze: boolean
    onGenerated: (draft: TopicDraft) => void
  }>({ language, level, autoAnalyze, onGenerated: () => {} })

  const onGenerated = useCallback(
    (draft: TopicDraft) => {
      const current = optionsRef.current
      if (!current.autoAnalyze) return
      if (timerRef.current !== null) window.clearTimeout(timerRef.current)
      setHandoff(true)
      timerRef.current = window.setTimeout(() => {
        timerRef.current = null
        saveDraft(draftFromTopic(draft, current.level))
        navigate('/analyze', { state: { autoRun: true } })
      }, 600)
    },
    [navigate],
  )

  useEffect(() => {
    optionsRef.current = { language, level, autoAnalyze, onGenerated }
  }, [language, level, autoAnalyze, onGenerated])

  const adapter = useMemo<ChatModelAdapter>(
    () => ({
      async run({ messages, abortSignal }) {
        const userMessages = messages.filter((message) => message.role === 'user')
        const lastUser = userMessages[userMessages.length - 1]
        const currentText = textOf(lastUser)
        if (!currentText) {
          return {
            content: [
              {
                type: 'text',
                text: 'Write an algorithm topic to begin. For example: merge sort.',
              },
            ],
          }
        }
        const firstText = userMessages.length
          ? textOf(userMessages[0]) || currentText
          : currentText
        const previous = latestTopicCode(messages)
        const revised = Boolean(previous)
        const current = optionsRef.current
        const request: TopicRequest = previous
          ? {
              topic: firstText,
              language: current.language,
              level: current.level,
              previous_code: previous.draft.code,
              instruction: currentText,
            }
          : { topic: currentText, language: current.language, level: current.level }
        try {
          const draft = await generateTopicCode(request, abortSignal)
          if (!abortSignal.aborted) optionsRef.current.onGenerated(draft)
          return {
            content: [
              {
                type: 'text',
                text: `${revised ? 'Updated' : 'Here is'} a **${draft.title}** example in ${languageLabel(
                  draft.language,
                )}. ${draft.summary}`,
              },
              { type: 'data', name: 'topic-code', data: { draft, revised } },
            ],
          }
        } catch (cause) {
          if (isAbort(cause, abortSignal)) throw cause
          const detail =
            cause instanceof Error && cause.message
              ? cause.message
              : 'Check your connection and try again.'
          return {
            content: [
              {
                type: 'text',
                text: `I could not write that example. ${detail}`,
              },
            ],
          }
        }
      },
    }),
    [],
  )

  const runtime = useLocalRuntime(adapter)
  const ui = useMemo<LearnUi>(() => ({ level, cancelAuto }), [level, cancelAuto])

  return (
    <div className="mx-auto max-w-6xl px-4 py-6 sm:py-8">
      <Seo
        title="Learn algorithms with AI — Pandora"
        description="Ask for an algorithm topic like merge sort. Pandora writes a readable example, sends it to the analysis workspace and builds a visual report with complexity, walkthroughs and findings."
        path="/learn"
      />

      <header className="mb-5 flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-[11px] font-medium uppercase tracking-[0.16em] text-accent-light">
            Learn
          </p>
          <h1 className="mt-1 text-2xl font-semibold tracking-tight text-fg">
            Ask about an algorithm.
          </h1>
        </div>
        <p className="max-w-md text-xs leading-relaxed text-muted">
          Name a topic. Pandora writes the code, runs the same static analysis as the workspace, and
          opens the full report. Nothing is executed.
        </p>
      </header>

      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_300px]">
        <section className="panel flex h-[min(76vh,760px)] min-h-[540px] flex-col overflow-hidden lg:h-[calc(100vh-190px)] lg:min-h-[600px]">
          <LearnUiContext.Provider value={ui}>
            <AssistantRuntimeProvider runtime={runtime}>
              <ChatHeader
                language={language}
                setLanguage={setLanguage}
                level={level}
                setLevel={setLevel}
                onReset={cancelAuto}
                handoff={handoff}
              />
              <ThreadPrimitive.Root className="flex min-h-0 flex-1 flex-col">
                <ThreadPrimitive.Viewport className="chat-scroll min-h-0 flex-1 overflow-y-auto px-4 py-5">
                  <AuiIf condition={(state) => state.thread.isEmpty}>
                    <Welcome />
                  </AuiIf>
                  <ThreadPrimitive.Messages>
                    {({ message }) =>
                      message.role === 'user' ? <UserMessage /> : <AssistantMessage />
                    }
                  </ThreadPrimitive.Messages>
                  <AuiIf condition={(state) => state.thread.isRunning}>
                    <TypingRow />
                  </AuiIf>
                </ThreadPrimitive.Viewport>
                <ComposerBar autoAnalyze={autoAnalyze} setAutoAnalyze={setAutoAnalyze} />
              </ThreadPrimitive.Root>
            </AssistantRuntimeProvider>
          </LearnUiContext.Provider>
        </section>

        <LearnSidebar />
      </div>
    </div>
  )
}

function LearnStatic() {
  return (
    <div className="mx-auto max-w-6xl px-4 py-6 sm:py-8">
      <Seo
        title="Learn algorithms with AI — Pandora"
        description="Ask for an algorithm topic like merge sort. Pandora writes a readable example, sends it to the analysis workspace and builds a visual report with complexity, walkthroughs and findings."
        path="/learn"
      />
      <header className="mb-5">
        <p className="text-[11px] font-medium uppercase tracking-[0.16em] text-accent-light">Learn</p>
        <h1 className="mt-1 text-2xl font-semibold tracking-tight text-fg">
          Ask about an algorithm.
        </h1>
        <p className="mt-2 max-w-2xl text-sm leading-relaxed text-muted">
          Name a topic like merge sort. Pandora writes a short example, sends it to the analysis
          workspace and opens the full visual report with complexity, walkthroughs and findings.
        </p>
      </header>
      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_300px]">
        <section className="panel p-5">
          <h2 className="text-sm font-medium text-fg">Example topics</h2>
          <ul className="mt-3 flex flex-wrap gap-2 text-xs text-muted">
            {SUGGESTIONS.map((topic) => (
              <li key={topic} className="rounded-full border border-line bg-surface/70 px-3 py-1.5">
                {topic}
              </li>
            ))}
          </ul>
          <Link
            to="/learn"
            className="mt-5 inline-flex items-center gap-1.5 rounded-lg bg-accent px-3.5 py-2 text-xs font-medium text-[#f3f1e9] hover:bg-accent-dark"
          >
            Start learning
            <ArrowUp size={13} className="rotate-45" aria-hidden />
          </Link>
        </section>
        <LearnSidebar />
      </div>
    </div>
  )
}

export default function Learn() {
  if (typeof window === 'undefined') return <LearnStatic />
  return <LearnApp />
}
