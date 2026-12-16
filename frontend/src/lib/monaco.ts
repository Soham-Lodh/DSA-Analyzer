import type { Language } from '../types'

export const MONACO_LANGUAGE: Record<Language, string> = {
  python: 'python',
  c: 'c',
  cpp: 'cpp',
  java: 'java',
  javascript: 'javascript',
  typescript: 'typescript',
  go: 'go',
  rust: 'rust',
  csharp: 'csharp',
  kotlin: 'kotlin',
  swift: 'swift',
  pseudocode: 'plaintext',
}

let setup: Promise<void> | undefined
export function setupMonaco() {
  return (setup ??= import('./editorSetup').then((module) => module.initialize()))
}
