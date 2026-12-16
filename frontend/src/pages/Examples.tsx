import { Link, useNavigate } from 'react-router-dom'
import { ArrowRight } from 'lucide-react'
import { Seo } from '../components/Seo'
import { CodeBlock } from '../components/ui'
import { EXAMPLES } from '../lib/examples'
import { loadDraft, saveDraft } from '../store'

export default function Examples() {
  const navigate = useNavigate()

  const open = (id: string) => {
    const example = EXAMPLES.find((item) => item.id === id)
    if (!example) return
    const draft = loadDraft()
    if (draft?.code.trim() && !window.confirm("Replace your workspace draft?")) return
    saveDraft({
      language: example.language,
      code: example.code,
      problem_statement: example.problem,
      constraints: '',
      sample_input: '',
      expected_output: '',
      mode: 'comprehensive',
      level: 'intermediate',
    })
    navigate('/analyze')
  }

  return (
    <div className="mx-auto max-w-5xl px-4 py-10">
      <Seo
        title="Algorithm examples — Pandora"
        description="Representative algorithms in Python, JavaScript, C++ and Go. Open any example in the analysis workspace."
        path="/examples"
      />
      <h1 className="text-2xl font-semibold tracking-tight">Examples</h1>
      <p className="mt-2 max-w-2xl text-sm leading-relaxed text-muted">
        Small, readable algorithms across several languages. Open one in the workspace to analyze
        it, or copy the code into your own editor.
      </p>

      <div className="mt-8 grid gap-6 md:grid-cols-2">
        {EXAMPLES.map((example) => (
          <article key={example.id} className="panel min-w-0 p-4">
            <header className="mb-3 flex items-start justify-between gap-2">
              <div>
                <h2 className="text-sm font-medium text-fg">{example.name}</h2>
                <p className="mt-1 text-xs leading-relaxed text-muted">{example.problem}</p>
              </div>
              <span className="shrink-0 rounded border border-line px-1.5 py-0.5 font-mono text-[10px] uppercase text-faint">
                {example.language}
              </span>
            </header>
            <CodeBlock code={example.code} maxHeight={220} />
            <div className="mt-3 flex items-center justify-between">
              <button
                type="button"
                onClick={() => open(example.id)}
                className="inline-flex items-center gap-1 text-xs text-accent-light hover:text-fg"
              >
                Open in workspace
                <ArrowRight size={12} aria-hidden />
              </button>
              <Link to="/about" className="text-[11px] text-faint hover:text-muted">
                How analysis works
              </Link>
            </div>
          </article>
        ))}
      </div>
    </div>
  )
}
