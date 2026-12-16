import { renderToStaticMarkup } from 'react-dom/server'
import { MemoryRouter } from 'react-router-dom'
import { Header, Footer } from './App'
import Landing from './pages/Landing'
import Learn from './pages/Learn'
import Examples from './pages/Examples'
import About from './pages/About'
import Privacy from './pages/Privacy'

const pages: Record<string, typeof Landing> = {
  '/': Landing,
  '/learn': Learn,
  '/examples': Examples,
  '/about': About,
  '/privacy': Privacy,
}
export function render(path: string) {
  const Content = pages[path]
  if (!Content) return ''
  return renderToStaticMarkup(
    <MemoryRouter initialEntries={[path]}>
      <Header />
      <main>
        <Content />
      </main>
      <Footer />
    </MemoryRouter>,
  )
}
