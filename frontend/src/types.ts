export type Verdict =
  | 'likely_correct'
  | 'incorrect'
  | 'constraint_violation'
  | 'incomplete'
  | 'syntax_error'
  | 'unverified'
  | 'unsupported'

export type VizKind = 'array' | 'matrix' | 'graph' | 'tree' | 'stack' | 'queue' | 'list' | 'generic'
export type VizStatus = 'default' | 'active' | 'visited' | 'done' | 'pruned'
export type FlowKind = 'start' | 'process' | 'decision' | 'loop' | 'call' | 'return' | 'end'
export type Severity = 'info' | 'low' | 'medium' | 'high'
export type Category =
  | 'correctness'
  | 'syntax'
  | 'complexity'
  | 'constraint'
  | 'edge_case'
  | 'memory'
  | 'maintainability'
export type Language =
  | 'python' | 'c' | 'cpp' | 'java' | 'javascript' | 'typescript'
  | 'go' | 'rust' | 'csharp' | 'kotlin' | 'swift' | 'pseudocode'
export type Mode = 'quick' | 'comprehensive' | 'learning'
export type Level = 'beginner' | 'intermediate' | 'advanced'

export interface VizNode {
  id: string
  label: string
  state: VizStatus
}

export interface VizEdge {
  source: string
  target: string
  state: VizStatus
}

export interface VizState {
  kind: VizKind
  note: string | null
  values: number[] | null
  active_indices: number[] | null
  pointers: { name: string; index: number }[] | null
  matrix: number[][] | null
  active_cells: number[][] | null
  nodes: VizNode[] | null
  edges: VizEdge[] | null
}

export interface WalkthroughStep {
  id: number
  title: string
  operation: string
  lines: number[]
  variables: { name: string; value: string }[]
  condition: string | null
  condition_result: boolean | null
  change: string | null
  state: VizState
  explanation: string
}

export interface Walkthrough {
  illustrative_input: string
  simplified: boolean
  steps: WalkthroughStep[]
}

export interface Finding {
  severity: Severity
  category: Category
  title: string
  description: string
  evidence: string
  lines: number[]
  impact: string
  fix: string
  counterexample: string | null
}

export interface EdgeCase {
  title: string
  input: string
  expected_output: string | null
  inferred_output: string | null
  assessment: 'handled' | 'fails' | 'unknown'
  within_constraints: boolean
  explanation: string
}

export interface Optimization {
  title: string
  priority: 'high' | 'medium' | 'low'
  problem: string
  solution: string
  lines: number[]
  original_complexity: string
  optimized_complexity: string
  tradeoffs: string
  preconditions: string
  benefit: string
}

export interface Report {
  language: string
  supported: boolean
  identification: {
    name: string
    category: string
    paradigm: string
    purpose: string
    summary: string
  }
  inputs: string[]
  outputs: string[]
  preconditions: string[]
  assumptions: string[]
  correctness: {
    verdict: Verdict
    evidence: string
    invariants: string[]
    termination: string
    intent: { supplied: boolean; description: string }
  }
  complexity: {
    variables: string[]
    best_time: string | null
    average_time: string | null
    worst_time: string | null
    amortized_time: string | null
    auxiliary_space: string | null
    recursion_space: string | null
    output_space: string | null
    total_space: string | null
    derivation: string
    average_assumptions: string | null
  }
  stages: { title: string; purpose: string; lines: number[]; invariant: string | null }[]
  conditions: { label: string; lines: number[]; when_true: string; when_false: string; why: string }[]
  data_structures: {
    name: string
    role: string
    variables: string[]
    operations: { name: string; complexity: string }[]
    assumptions: string | null
    alternatives: string | null
  }[]
  control_flow: {
    nodes: { id: string; label: string; kind: FlowKind; lines: number[] }[]
    edges: { source: string; target: string; label: string | null }[]
  }
  walkthrough: Walkthrough | null
  findings: Finding[]
  edge_cases: EdgeCase[]
  optimizations: Optimization[]
  optimized_code: { code: string; explanation: string } | null
  concepts: { title: string; body: string }[]
  misconceptions: { claim: string; correction: string }[]
  quiz: { question: string; options: string[]; answer_index: number; explanation: string }[]
  limitations: string[]
}

export interface Inspection {
  language: string
  syntax_ok: boolean | null
  functions: string[]
  loops: number
  note: string | null
}

export interface AnalysisResponse {
  id: string
  report: Report
  meta: {
    model: string
    elapsed_ms: number
    repaired: boolean
    chunked?: boolean
    chunks?: number
    inspection: Inspection
    calls?: number
    tokens?: number
    retries?: number
    stage_ms?: Record<string, number>
  }
}

export interface AnalyzeInput {
  language: Language
  code: string
  problem_statement?: string
  constraints?: string
  sample_input?: string
  expected_output?: string
  mode: Mode
  level: Level
}

export interface TopicDraft {
  title: string
  summary: string
  language: Language
  code: string
  problem_statement: string
  constraints: string | null
  sample_input: string | null
  expected_output: string | null
}

export interface TopicRequest {
  topic: string
  language: Language
  level: Level
  previous_code?: string
  instruction?: string
}
