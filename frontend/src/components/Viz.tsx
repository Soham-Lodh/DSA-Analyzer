import type { VizEdge, VizNode, VizState } from '../types'

function format(value: number): string {
  return Number.isInteger(value) ? String(value) : String(Number(value.toFixed(2)))
}

function ArrayView({ state }: { state: VizState }) {
  const values = state.values ?? []
  const active = new Set(state.active_indices ?? [])
  const pointers = state.pointers ?? []
  return (
    <div className="overflow-x-auto">
      <div className="inline-flex gap-1 pt-5">
        {values.map((value, index) => (
          <div key={index} className="flex flex-col items-center gap-1">
            <div className="h-4 font-mono text-[10px] text-accent-light">
              {pointers.filter((pointer) => pointer.index === index).map((pointer) => pointer.name).join(' ')}
            </div>
            <div
              className={`flex h-11 min-w-11 items-center justify-center rounded border px-2 font-mono text-sm ${
                active.has(index) ? 'border-accent-light bg-accent/25' : 'border-line bg-raised'
              }`}
            >
              {format(value)}
            </div>
            <span className="font-mono text-[10px] text-faint">{index}</span>
          </div>
        ))}
      </div>
    </div>
  )
}

function MatrixView({ state }: { state: VizState }) {
  const matrix = state.matrix ?? []
  const active = new Set((state.active_cells ?? []).map(([row, col]) => `${row}:${col}`))
  return (
    <div className="overflow-x-auto">
      <div className="inline-grid gap-1" style={{ gridTemplateColumns: `repeat(${matrix[0]?.length ?? 1}, minmax(2.25rem, 1fr))` }}>
        {matrix.flatMap((row, rowIndex) =>
          row.map((value, colIndex) => (
            <div
              key={`${rowIndex}-${colIndex}`}
              className={`flex h-9 min-w-9 items-center justify-center rounded border px-1 font-mono text-xs ${
                active.has(`${rowIndex}:${colIndex}`) ? 'border-accent-light bg-accent/25' : 'border-line bg-raised'
              }`}
            >
              {format(value)}
            </div>
          )),
        )}
      </div>
    </div>
  )
}

function nodePositions(nodes: VizNode[], edges: VizEdge[], tree: boolean) {
  const positions = new Map<string, { x: number; y: number }>()
  if (tree) {
    const children = new Map<string, string[]>()
    const seen = new Set<string>([nodes[0]?.id])
    edges.forEach((edge) => {
      children.set(edge.source, [...(children.get(edge.source) ?? []), edge.target])
    })
    let level = [nodes[0]?.id].filter(Boolean) as string[]
    let depth = 0
    while (level.length) {
      level.forEach((id, index) => {
        positions.set(id, { x: 8 + ((index + 0.5) * 84) / level.length, y: 8 + depth * 18 })
      })
      const next: string[] = []
      level.forEach((id) => {
        ;(children.get(id) ?? []).forEach((child) => {
          if (!seen.has(child)) {
            seen.add(child)
            next.push(child)
          }
        })
      })
      level = next
      depth += 1
      if (depth > 8) break
    }
    return positions
  }
  const radius = 32
  nodes.forEach((node, index) => {
    const angle = (2 * Math.PI * index) / Math.max(nodes.length, 1) - Math.PI / 2
    positions.set(node.id, { x: 50 + radius * Math.cos(angle), y: 50 + radius * Math.sin(angle) })
  })
  return positions
}

function GraphView({ state, tree }: { state: VizState; tree: boolean }) {
  const nodes = state.nodes ?? []
  const edges = state.edges ?? []
  const positions = nodePositions(nodes, edges, tree)
  const byId = new Map(nodes.map((node) => [node.id, node]))
  return (
    <svg viewBox="0 0 100 100" className="h-64 w-full" role="img" aria-label={tree ? 'Tree state' : 'Graph state'}>
      {edges.map((edge, index) => {
        const from = positions.get(edge.source)
        const to = positions.get(edge.target)
        if (!from || !to) return null
        return (
          <line
            key={`${edge.source}-${edge.target}-${index}`}
            x1={from.x}
            y1={from.y}
            x2={to.x}
            y2={to.y}
            stroke={edge.state === 'default' ? '#3a5a40' : '#a3b18a'}
            strokeWidth={edge.state === 'default' ? 0.5 : 0.9}
          />
        )
      })}
      {nodes.map((node) => {
        const position = positions.get(node.id)
        if (!position) return null
        const fill =
          node.state === 'active' ? '#588157' : node.state === 'visited' ? '#3a5a40' : node.state === 'pruned' ? '#5a2a2a' : '#1e2a22'
        const stroke = byId.get(node.id)?.state === 'active' ? '#a3b18a' : '#3f4c43'
        return (
          <g key={node.id}>
            <circle cx={position.x} cy={position.y} r={5.5} fill={fill} stroke={stroke} strokeWidth={0.6} />
            <text x={position.x} y={position.y + 1.6} textAnchor="middle" fontSize={3.2} fill="#dad7cd" fontFamily="monospace">
              {node.label}
            </text>
          </g>
        )
      })}
    </svg>
  )
}

function SeriesView({ state, horizontal }: { state: VizState; horizontal: boolean }) {
  const values = state.values ?? []
  const active = new Set(state.active_indices ?? [])
  const items = values.map((value, index) => (
    <div
      key={index}
      className={`flex h-8 items-center justify-center rounded border px-2 font-mono text-xs ${
        active.has(index) ? 'border-accent-light bg-accent/25' : 'border-line bg-raised'
      }`}
    >
      {format(value)}
    </div>
  ))
  if (horizontal) return <div className="flex flex-wrap gap-1">{items}</div>
  return (
    <div className="flex items-center gap-3">
      <div className="flex flex-col-reverse gap-1">{items}</div>
      <span className="text-xs text-faint">top = bottom of stack</span>
    </div>
  )
}

export function Viz({ state, title }: { state: VizState; title?: string }) {
  return (
    <figure className="rounded-lg border border-line bg-bg/60 p-3">
      <figcaption className="mb-2 flex items-center justify-between text-[11px] uppercase tracking-wide text-faint">
        <span>{title ?? state.kind}</span>
        <span className="normal-case tracking-normal">{state.kind}</span>
      </figcaption>
      {state.kind === 'array' ? <ArrayView state={state} /> : null}
      {state.kind === 'matrix' ? <MatrixView state={state} /> : null}
      {state.kind === 'graph' ? <GraphView state={state} tree={false} /> : null}
      {state.kind === 'tree' ? <GraphView state={state} tree /> : null}
      {(state.kind === 'stack' || state.kind === 'queue' || state.kind === 'list') ? (
        <SeriesView state={state} horizontal={state.kind !== 'stack'} />
      ) : null}
      {state.kind === 'generic' ? (
        <p className="text-sm text-muted">{state.note ?? 'No structured visualization for this step.'}</p>
      ) : null}
      {state.note && state.kind !== 'generic' ? <p className="mt-2 text-xs text-muted">{state.note}</p> : null}
    </figure>
  )
}
