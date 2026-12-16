import type { AnalysisResponse, AnalyzeInput, Language, Level, Mode, TopicDraft } from './types'

const DRAFT_KEY = 'pandora:draft'
const RESULT_KEY = 'pandora:result'

export interface Draft {
  language: Language
  code: string
  problem_statement: string
  constraints: string
  sample_input: string
  expected_output: string
  mode: Mode
  level: Level
  source_topic?: string
}

export interface StoredAnalysis {
  result: AnalysisResponse
  code: string
  topic?: string
}

const memory=new Map<string,unknown>()
function read<T>(key: string): T | null {
  if(memory.has(key)) return memory.get(key) as T
  try {
    const raw = sessionStorage.getItem(key)
    return raw ? (JSON.parse(raw) as T) : null
  } catch {
    return null
  }
}

function write(key: string, value: unknown) {
  memory.set(key,value)
  try {
    sessionStorage.setItem(key, JSON.stringify(value))
    return true
  } catch {
    return false
  }
}

export const loadDraft = () => read<Draft>(DRAFT_KEY)
export const saveDraft = (draft: Draft) => write(DRAFT_KEY, draft)
export const loadAnalysis = () => read<StoredAnalysis>(RESULT_KEY)
export const saveAnalysis = (analysis: StoredAnalysis) => write(RESULT_KEY, analysis)

export function draftFromInput(input: AnalyzeInput): Draft {
  return {
    language: input.language,
    code: input.code,
    problem_statement: input.problem_statement ?? '',
    constraints: input.constraints ?? '',
    sample_input: input.sample_input ?? '',
    expected_output: input.expected_output ?? '',
    mode: input.mode,
    level: input.level,
  }
}

export function draftFromTopic(topic: TopicDraft, level: Level): Draft {
  return {
    language: topic.language,
    code: topic.code,
    problem_statement: topic.problem_statement,
    constraints: topic.constraints ?? '',
    sample_input: topic.sample_input ?? '',
    expected_output: topic.expected_output ?? '',
    mode: 'learning',
    level,
    source_topic: topic.title,
  }
}

export function inputFromDraft(draft: Draft): AnalyzeInput {
  return {
    language: draft.language,
    code: draft.code,
    problem_statement: draft.problem_statement || undefined,
    constraints: draft.constraints || undefined,
    sample_input: draft.sample_input || undefined,
    expected_output: draft.expected_output || undefined,
    mode: draft.mode,
    level: draft.level,
  }
}
