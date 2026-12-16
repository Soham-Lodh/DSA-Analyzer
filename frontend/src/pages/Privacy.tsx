import { Seo } from '../components/Seo'

export default function Privacy() {
  return (
    <div className="mx-auto max-w-3xl px-4 py-10">
      <Seo
        title="Privacy — Pandora"
        description="How Pandora handles submitted source code: temporary jobs, browser drafts and provider processing."
        path="/privacy"
      />
      <h1 className="text-2xl font-semibold tracking-tight">Privacy</h1>
      <p className="mt-3 text-sm leading-relaxed text-muted">
        Pandora is an analysis tool, not a code host. It keeps as little as possible.
      </p>

      <div className="mt-8 space-y-8 text-sm leading-relaxed">
        <section>
          <h2 className="text-base font-medium text-fg">Code handling</h2>
          <ul className="mt-2 list-disc space-y-1.5 pl-5 text-muted">
            <li>Your code is sent to the configured AI provider to produce the report.</li>
            <li>Jobs and results live in server memory for a limited time (10 minutes after completion by default). Optional recovery files can include summaries and code excerpts until completion, cancellation or expiry.</li>
            <li>Avoid submitting secrets or confidential code. Large analyses may involve multiple requests.</li>
            <li>The browser keeps your draft and the last report in session storage. Closing the tab clears them.</li>
          </ul>
        </section>

        <section>
          <h2 className="text-base font-medium text-fg">Third-party processing</h2>
          <p className="mt-2 text-muted">
            Analysis uses the Groq API. The provider receives the source code, the optional problem
            context and the analysis instructions. Its retention policy applies to that request.
          </p>
        </section>

        <section>
          <h2 className="text-base font-medium text-fg">URLs and indexing</h2>
          <p className="mt-2 text-muted">
            Source code never appears in a URL. The workspace and report pages are marked
            <span className="font-mono text-xs"> noindex </span>
            and excluded from the sitemap.
          </p>
        </section>

        <section>
          <h2 className="text-base font-medium text-fg">Keys</h2>
          <p className="mt-2 text-muted">
            The provider key stays on the server. No provider credential is exposed to the browser.
          </p>
        </section>
      </div>
    </div>
  )
}
