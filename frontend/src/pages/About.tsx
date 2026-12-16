import { Seo } from '../components/Seo'

export default function About() {
  return (
    <div className="mx-auto max-w-3xl px-4 py-10">
      <Seo
        title="Method and limits — Pandora"
        description="How Pandora analyzes algorithms: static inspection, structured AI requests, schema validation and honest limits."
        path="/about"
      />
      <h1 className="text-2xl font-semibold tracking-tight">Method and limits</h1>
      <p className="mt-3 text-sm leading-relaxed text-muted">
        Pandora inspects the submitted source code without running it, then asks one AI model for a
        structured report. The report is validated against a fixed schema and checked for internal
        consistency before it reaches the interface.
      </p>

      <div className="mt-8 space-y-8 text-sm leading-relaxed">
        <section>
          <h2 className="text-base font-medium text-fg">What happens to your code</h2>
          <ol className="mt-2 list-decimal space-y-1.5 pl-5 text-muted">
            <li>The request is validated locally: language, size and required fields.</li>
            <li>Python submissions are parsed with the standard AST module to detect syntax errors.</li>
            <li>The code and optional context go to the configured AI provider in one or more requests depending on size.</li>
            <li>The JSON answer is validated with the report schema, then checked for valid line references, control-flow ids and visualization indices.</li>
            <li>A failed report gets one bounded repair attempt; a second failure is returned as an error, never as a partial report.</li>
          </ol>
        </section>

        <section>
          <h2 className="text-base font-medium text-fg">What Pandora does not do</h2>
          <ul className="mt-2 list-disc space-y-1.5 pl-5 text-muted">
            <li>It does not execute, compile or benchmark the submitted code.</li>
            <li>It does not measure runtime or memory.</li>
            <li>It does not certify correctness. Verdicts are evidence-based assessments.</li>
            <li>Jobs expire automatically. No database or cache service is required.</li>
          </ul>
        </section>

        <section>
          <h2 className="text-base font-medium text-fg">Walkthroughs are inferred</h2>
          <p className="mt-2 text-muted">
            An execution walkthrough is a simulation inferred from the code, not a debugger session.
            Every step is labelled as inferred. Small illustrative inputs are used, and a trace can be
            simplified.
          </p>
        </section>

        <section>
          <h2 className="text-base font-medium text-fg">Limitations</h2>
          <ul className="mt-2 list-disc space-y-1.5 pl-5 text-muted">
            <li>Syntax is checked locally only for Python; other languages depend on the model.</li>
            <li>Average-case complexity depends on assumptions stated in the report.</li>
            <li>Rate limits are per server process. Multi-worker deployments limit per worker.</li>
            <li>AI output can be wrong. Treat findings as review prompts, not proof.</li>
          </ul>
        </section>
      </div>
    </div>
  )
}
