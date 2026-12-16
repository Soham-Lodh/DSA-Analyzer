import { createServer, loadEnv } from 'vite'
import { readFile, writeFile, mkdir } from 'node:fs/promises'

const site = loadEnv('production', process.cwd()).VITE_SITE_URL
const origin = site ? new URL(site).origin : ''
if (site && !/^https?:\/\//.test(origin)) throw new Error('Use an HTTP(S) site origin.')
const today = new Date().toISOString().slice(0, 10)

const pages = [
  {
    path: '/',
    title: 'Pandora — Algorithm analysis, complexity and visual walkthroughs',
    description:
      'Analyze algorithms in 12 languages: correctness evidence, Big-O complexity curves, inferred walkthroughs, findings, edge cases and optimizations. Static analysis only; code never runs.',
    schema: (url, description) => ({
      '@context': 'https://schema.org',
      '@graph': [
        {
          '@type': 'WebApplication',
          name: 'Pandora',
          applicationCategory: 'EducationalApplication',
          operatingSystem: 'Web',
          description,
          url,
          offers: { '@type': 'Offer', price: '0', priceCurrency: 'USD' },
          featureList: [
            'Static algorithm analysis in 12 languages',
            'Big-O time and space complexity curves',
            'Inferred execution walkthrough',
            'Source-linked findings and optimizations',
            'Chunked analysis for large source files',
          ],
        },
        {
          '@type': 'WebSite',
          name: 'Pandora',
          url,
        },
      ],
    }),
  },
  {
    path: '/learn',
    title: 'Learn algorithms with AI — Pandora',
    description:
      'Ask for an algorithm topic like merge sort. Pandora writes a readable example, sends it to the analysis workspace and builds a visual report with complexity, walkthroughs and findings.',
    schema: (url, description) => ({
      '@context': 'https://schema.org',
      '@type': 'LearningResource',
      name: 'Learn algorithms with AI',
      description,
      url,
      learningResourceType: 'Algorithm lesson',
      teaches: ['Algorithms', 'Data structures', 'Complexity analysis'],
      provider: { '@type': 'Organization', name: 'Pandora' },
      isAccessibleForFree: true,
    }),
  },
  {
    path: '/examples',
    title: 'Algorithm examples in Python, JavaScript, C++ and Go — Pandora',
    description:
      'Explore binary search, two sum, maximum subarray and the Euclidean algorithm in Python, JavaScript, C++ and Go. Open any example directly in the Pandora workspace.',
    schema: (url, description) => ({
      '@context': 'https://schema.org',
      '@type': 'CollectionPage',
      name: 'Algorithm examples',
      description,
      url,
      mainEntity: {
        '@type': 'ItemList',
        itemListElement: ['Binary search', 'Two sum', 'Maximum subarray', 'Euclidean algorithm'].map(
          (name, index) => ({
            '@type': 'ListItem',
            position: index + 1,
            name,
          }),
        ),
      },
    }),
  },
  {
    path: '/about',
    title: 'Method and limits — Pandora algorithm analysis',
    description:
      'How Pandora analyzes source code: static inspection, structured model output, citation checks, bounded repair and honest limits. No code execution.',
    schema: (url, description) => ({
      '@context': 'https://schema.org',
      '@type': 'TechArticle',
      headline: 'Pandora method and limits',
      description,
      url,
      author: { '@type': 'Organization', name: 'Pandora' },
    }),
  },
  {
    path: '/privacy',
    title: 'Privacy — Pandora algorithm analysis',
    description:
      'How Pandora handles source code, temporary jobs, browser drafts and AI provider processing. No database or response cache is used.',
    schema: (url, description) => ({
      '@context': 'https://schema.org',
      '@type': 'WebPage',
      name: 'Privacy',
      description,
      url,
    }),
  },
  { path: '/analyze', title: 'Analysis workspace — Pandora', description: 'Submit source code for static analysis.' },
  { path: '/report', title: 'Private report — Pandora', description: 'View a report saved in this browser tab.' },
]

const server = await createServer({
  server: { middlewareMode: true, watch: null },
  appType: 'custom',
  optimizeDeps: { noDiscovery: true },
})
try {
  const { render } = await server.ssrLoadModule('/src/prerender.tsx')
  const base = await readFile('dist/index.html', 'utf8')
  const urls = []
  for (const page of pages) {
    const { path, title, description } = page
    const content = render(path)
    const indexable = Boolean(content && page.schema)
    const url = origin + path
    if (indexable) urls.push(url)
    const canonical =
      origin && indexable
        ? '<link rel="canonical" href="' + url + '"><meta property="og:url" content="' + url + '">'
        : ''
    const schema = indexable
      ? '<script type="application/ld+json">' +
        JSON.stringify(page.schema(url, description)).replace(/</g, '\\u003c') +
        '</script>'
      : ''
    const html = base
      .replace(/<title>[\s\S]*?<\/title>/, '<title>' + title + '</title>')
      .replace(/(name="description"|property="og:description"|name="twitter:description")\s+content="[^"]*"/g, '$1 content="' + description + '"')
      .replace(/property="og:title" content="[^"]*"/, 'property="og:title" content="' + title + '"')
      .replace(/name="twitter:title" content="[^"]*"/, 'name="twitter:title" content="' + title + '"')
      .replace(/content="\/og.png"/g, origin ? 'content="' + origin + '/og.png"' : 'content="/og.png"')
      .replace('index, follow', indexable ? 'index, follow' : 'noindex, nofollow')
      .replace('</head>', canonical + schema + '</head>')
      .replace('<div id="root"></div>', () => '<div id="root">' + content + '</div>')
    await mkdir('dist' + path, { recursive: true })
    await writeFile('dist' + path + '/index.html', html)
  }
  await writeFile(
    'dist/robots.txt',
    'User-agent: *\nAllow: /\nDisallow: /report\n' + (origin ? 'Sitemap: ' + origin + '/sitemap.xml\n' : ''),
  )
  if (origin)
    await writeFile(
      'dist/sitemap.xml',
      '<?xml version="1.0" encoding="UTF-8"?>' +
        '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">' +
        urls
          .map((u) => '<url><loc>' + u + '</loc><lastmod>' + today + '</lastmod></url>')
          .join('') +
        '</urlset>',
    )
} finally {
  await server.close()
}
