import { useEffect, useRef, useState } from 'react'
import Editor from '@monaco-editor/react'
import { MONACO_LANGUAGE, setupMonaco } from '../lib/monaco'
import type { Language } from '../types'

export function CodeEditor({
  value,
  language,
  onChange,
  readOnly = false,
  height = '100%',
  onMountLine,
  actions,
}: {
  value: string
  language: Language
  onChange?: (value: string) => void
  readOnly?: boolean
  height?: string
  onMountLine?: number
  actions?: { run: () => void; save: () => void; fullscreen: () => void; exit: () => void }
}) {
  const current = useRef(actions)
  useEffect(() => {
    current.current = actions
  }, [actions])
  const [ready, setReady] = useState(false)
  const [error, setError] = useState(false)

  useEffect(() => {
    let alive = true
    setupMonaco()
      .then(() => alive && setReady(true))
      .catch(() => alive && setError(true))
    return () => {
      alive = false
    }
  }, [])

  if (error) {
    return (
      <textarea
        readOnly={readOnly}
        onKeyDown={(e) => {
          if (!actions || e.nativeEvent.isComposing) return
          const key = e.key.toLowerCase()
          const command =
            key === 'escape'
              ? actions.exit
              : (e.metaKey || e.ctrlKey) && !e.altKey
                ? e.shiftKey
                  ? key === 'f' && actions.fullscreen
                  : key === 'enter'
                    ? actions.run
                    : key === 's' && actions.save
                : null
          if (command) {
            e.preventDefault()
            if (!e.repeat) command()
          }
        }}
        value={value}
        onChange={(event) => onChange?.(event.target.value)}
        aria-label="Source code"
        className="h-full min-h-80 w-full resize-none bg-bg p-3 font-mono text-sm text-fg"
      />
    )
  }

  if (!ready) {
    return (
      <div className="flex h-full min-h-80 items-center justify-center text-sm text-muted" role="status">
        Loading editor…
      </div>
    )
  }

  return (
    <Editor
      height={height}
      language={MONACO_LANGUAGE[language]}
      theme="pandora"
      value={value}
      onChange={(next) => onChange?.(next ?? '')}
      onMount={(editor, m) => {
        if (actions) {
          const mod = m.KeyMod.CtrlCmd
          const bindings = [
            ['run', 'Analyze code', mod | m.KeyCode.Enter],
            ['save', 'Save draft in tab', mod | m.KeyCode.KeyS],
            ['fullscreen', 'Toggle fullscreen', mod | m.KeyMod.Shift | m.KeyCode.KeyF],
          ] as const
          for (const [name, label, binding] of bindings) {
            editor.addAction({
              id: 'pandora.' + name,
              label,
              keybindings: [binding],
              precondition: 'editorTextFocus',
              run: () => current.current?.[name](),
            })
          }
          editor.onKeyDown((e) => {
            const key = e.browserEvent
            if (
              key.key === 'Escape' &&
              !editor.getDomNode()?.querySelector('.find-widget.visible, .suggest-widget.visible')
            ) {
              current.current?.exit()
            }
            if (
              key.repeat &&
              (key.ctrlKey || key.metaKey) &&
              (key.key === 'Enter' || (key.shiftKey && key.key.toLowerCase() === 'f'))
            ) {
              e.preventDefault()
              e.stopPropagation()
            }
          })
        }
        editor.updateOptions({
          fontSize: 13,
          fontFamily: 'ui-monospace, Consolas, monospace',
          minimap: { enabled: false },
          scrollBeyondLastLine: false,
          padding: { top: 12 },
          automaticLayout: true,
        })
        if (onMountLine) editor.revealLineInCenter(onMountLine)
      }}
      options={{
        readOnly,
        lineNumbers: 'on',
        bracketPairColorization: { enabled: true },
        folding: true,
        formatOnPaste: true,
        tabSize: 2,
        wordWrap: 'off',
        renderLineHighlight: 'line',
        scrollbar: { verticalScrollbarSize: 8, horizontalScrollbarSize: 8 },
      }}
      loading={<span className="text-sm text-muted">Loading editor…</span>}
    />
  )
}
