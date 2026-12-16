import type { Verdict, Severity } from '../types'

const warn = 'border-warn/40 text-warn bg-warn/10'
const danger = 'border-danger/40 text-danger bg-danger/10'
const info = 'border-info/40 text-info bg-info/10'
export const SEVERITY_TONE: Record<Severity, string> = {
  high: danger,
  medium: warn,
  low: info,
  info: 'border-line text-muted',
}
export const VERDICT_TONE: Record<Verdict, string> = {
  likely_correct: 'border-accent/60 text-accent-light bg-accent/10',
  incorrect: danger,
  constraint_violation: warn,
  incomplete: warn,
  syntax_error: danger,
  unverified: info,
  unsupported: warn,
}
export const VERDICT_LABEL: Record<Verdict, string> = {
  likely_correct: 'Likely correct',
  incorrect: 'Incorrect',
  constraint_violation: 'Constraint violation',
  incomplete: 'Incomplete',
  syntax_error: 'Syntax error',
  unverified: 'Unverified',
  unsupported: 'Unsupported',
}
const curves = new Map<string, (n: number) => number>([
  ['1', () => 1],
  ['logn', Math.log2],
  ['log(n)', Math.log2],
  ['n', (n) => n],
  ['nlogn', (n) => n * Math.log2(n)],
  ['nlog(n)', (n) => n * Math.log2(n)],
  ['n^2', (n) => n * n],
  ['n^3', (n) => n ** 3],
  ['2^n', (n) => 2 ** n],
  ['√n', Math.sqrt],
])
export function parseComplexity(expression: string | null) {
  const match = /^O\((.+)\)$/.exec(
    expression?.replace(/[\s·]/g, '').replace('²', '^2').replace('³', '^3') ?? '',
  )
  return match ? curves.get(match[1]) : undefined
}
export function buildSeries(series: { label: string; growth: (n: number) => number }[], max: number) {
  return Array.from({ length: max - 1 }, (_, i) => ({
    n: i + 2,
    ...Object.fromEntries(series.map((s) => [s.label, s.growth(i + 2)])),
  }))
}
const formatter = new Intl.NumberFormat('en', { notation: 'compact', maximumFractionDigits: 1 })
export const formatNumber = (n: number) => (n >= 1e12 ? n.toExponential(1) : formatter.format(n))
