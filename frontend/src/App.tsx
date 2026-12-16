import { lazy, Suspense, useEffect } from 'react'
import { Link, NavLink, Route, Routes, useLocation } from 'react-router-dom'
import { ArrowUpRight } from 'lucide-react'
import Landing from './pages/Landing'
import { prefetch } from './lib/prefetch'

const Learn = lazy(() => import('./pages/Learn'))
const Workspace = lazy(() => import('./pages/Workspace'))
const Report = lazy(() => import('./pages/Report'))
const Examples = lazy(() => import('./pages/Examples'))
const About = lazy(() => import('./pages/About'))
const Privacy = lazy(() => import('./pages/Privacy'))

function ScrollTop() {
  const { pathname } = useLocation()
  useEffect(() => {
    window.scrollTo({ top: 0 })
  }, [pathname])
  return null
}

const NAV = [
  { to: '/learn', label: 'Learn', page: 'learn' },
  { to: '/analyze', label: 'Workspace', page: 'workspace' },
  { to: '/examples', label: 'Examples', page: 'examples' },
  { to: '/about', label: 'Method', page: 'about' },
] as const

export function Brand({ compact = false }: { compact?: boolean }) {
  return (
    <Link to="/" className="group flex shrink-0 items-center gap-2.5 text-fg" aria-label="Pandora home">
      <img
        src="/logo.svg"
        width="34"
        height="34"
        alt=""
        className="h-[34px] w-[34px] transition-transform duration-200 group-hover:-translate-y-0.5"
      />
      <span className="flex flex-col leading-none">
        <span className="text-[15px] font-semibold tracking-tight">Pandora</span>
        {!compact ? (
          <span className="mt-1 hidden text-[9px] font-medium uppercase tracking-[0.19em] text-faint sm:block">
            Algorithm intelligence
          </span>
        ) : null}
      </span>
    </Link>
  )
}

export function Header() {
  return (
    <header className="sticky top-0 z-30 border-b border-line bg-bg/95">
      <div className="mx-auto flex h-14 max-w-6xl items-center justify-between gap-2 px-3 sm:h-16 sm:gap-4 sm:px-4">
        <Brand />
        <nav className="flex items-center gap-0.5 text-sm sm:gap-1" aria-label="Main">
          {NAV.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              onMouseEnter={() => prefetch(item.page)}
              onFocus={() => prefetch(item.page)}
              className={({ isActive }) =>
                `rounded-lg px-2.5 py-1.5 transition-colors sm:px-3 ${
                  isActive ? 'bg-raised text-fg' : 'text-muted hover:bg-raised/60 hover:text-fg'
                }`
              }
            >
              {item.label}
            </NavLink>
          ))}
          <Link
            to="/analyze"
            onMouseEnter={() => prefetch('workspace')}
            onFocus={() => prefetch('workspace')}
            className="ml-1 hidden items-center gap-1 rounded-lg bg-accent px-3 py-2 text-xs font-medium text-[#f3f1e9] transition-colors hover:bg-accent-dark sm:flex"
          >
            Analyze code
            <ArrowUpRight size={13} aria-hidden />
          </Link>
        </nav>
      </div>
    </header>
  )
}

export function Footer() {
  return (
    <footer className="mt-20 border-t border-line bg-surface/40">
      <div className="mx-auto grid max-w-6xl gap-8 px-4 py-10 sm:grid-cols-[1.2fr_1fr] sm:items-start">
        <div>
          <Brand compact />
          <p className="mt-3 max-w-sm text-xs leading-relaxed text-muted">
            Pandora explains algorithms without running them. Every finding is a review prompt backed by
            source lines, not a proof.
          </p>
        </div>
        <div className="flex flex-wrap gap-x-10 gap-y-3 text-xs sm:justify-end">
          <div className="space-y-2">
            <p className="text-[10px] font-medium uppercase tracking-[0.16em] text-faint">Explore</p>
            <Link to="/learn" className="block text-muted hover:text-fg">
              Learn a topic
            </Link>
            <Link to="/analyze" className="block text-muted hover:text-fg">
              Workspace
            </Link>
            <Link to="/examples" className="block text-muted hover:text-fg">
              Examples
            </Link>
          </div>
          <div className="space-y-2">
            <p className="text-[10px] font-medium uppercase tracking-[0.16em] text-faint">Trust</p>
            <Link to="/about" className="block text-muted hover:text-fg">
              Method and limits
            </Link>
            <Link to="/privacy" className="block text-muted hover:text-fg">
              Privacy
            </Link>
          </div>
        </div>
      </div>
      <div className="border-t border-line">
        <p className="mx-auto max-w-6xl px-4 py-4 text-[11px] text-faint">
          Static algorithm analysis. Submitted code is never executed.
        </p>
      </div>
    </footer>
  )
}

export default function App() {
  return (
    <>
      <ScrollTop />
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-lg focus:bg-accent focus:px-3 focus:py-2 focus:text-sm focus:text-white"
      >
        Skip to content
      </a>
      <Header />
      <main id="main">
        <Suspense
          fallback={
            <p className="px-4 py-16 text-center text-sm text-muted">
              <span className="scan mx-auto block max-w-xs" role="status" aria-label="Loading page" />
            </p>
          }
        >
          <Routes>
            <Route path="/" element={<Landing />} />
            <Route path="/learn" element={<Learn />} />
            <Route path="/analyze" element={<Workspace />} />
            <Route path="/report" element={<Report />} />
            <Route path="/examples" element={<Examples />} />
            <Route path="/about" element={<About />} />
            <Route path="/privacy" element={<Privacy />} />
            <Route path="*" element={<Landing />} />
          </Routes>
        </Suspense>
      </main>
      <Footer />
    </>
  )
}
