import { useMemo, useState } from 'react'
import {
  Line,
  LineChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import { buildSeries, formatNumber, parseComplexity } from '../lib/complexity'

export interface CurveSpec {
  label: string
  expression: string | null
  color: string
}

const COLORS = ['#a3b18a', '#588157', '#86a8c8', '#d9b26a']

/** Theoretical growth from the reported Big-O expressions. No benchmark data. */
export function GrowthChart({ specs }: { specs: CurveSpec[] }) {
  const [maxN, setMaxN] = useState(64)
  const [scale, setScale] = useState<'linear' | 'log'>('linear')

  const curves = useMemo(
    () =>
      specs
        .map((spec, index) => {
          const growth = parseComplexity(spec.expression)
          return growth
            ? { label: spec.label, expression: spec.expression as string, growth, color: spec.color || COLORS[index % COLORS.length] }
            : null
        })
        .filter((curve): curve is NonNullable<typeof curve> => curve !== null),
    [specs],
  )

  const unsupported = specs.filter((spec) => !parseComplexity(spec.expression))
  const data = useMemo(() => (curves.length ? buildSeries(curves, maxN) : []), [curves, maxN])

  return (
    <div>
      <div className="mb-3 flex flex-wrap items-center gap-4">
        <label className="flex items-center gap-2 text-xs text-muted">
          Input size n
          <input
            type="range"
            min={8}
            max={256}
            step={8}
            value={maxN}
            onChange={(event) => setMaxN(Number(event.target.value))}
            className="w-40 accent-[#588157]"
            aria-label="Maximum input size shown in the growth chart"
          />
          <span className="w-8 font-mono text-fg">{maxN}</span>
        </label>
        <div className="flex rounded-md border border-line p-0.5" role="group" aria-label="Y axis scale">
          {(['linear', 'log'] as const).map((option) => (
            <button
              key={option}
              type="button"
              onClick={() => setScale(option)}
              aria-pressed={scale === option}
              className={`rounded px-2 py-1 text-xs capitalize ${
                scale === option ? 'bg-accent/20 text-accent-light' : 'text-muted hover:text-fg'
              }`}
            >
              {option}
            </button>
          ))}
        </div>
      </div>

      {curves.length ? (
        <div className="h-72 w-full">
          <ResponsiveContainer>
            <LineChart data={data} margin={{ top: 8, right: 12, bottom: 4, left: 4 }}>
              <CartesianGrid stroke="#2b362e" strokeDasharray="3 3" vertical={false} />
              <XAxis dataKey="n" stroke="#6c786f" tickLine={false} tick={{ fontSize: 11 }} />
              <YAxis
                stroke="#6c786f"
                tickLine={false}
                tick={{ fontSize: 11 }}
                scale={scale === 'log' ? 'log' : 'linear'}
                domain={scale === 'log' ? ['auto', 'auto'] : [0, 'auto']}
                allowDataOverflow={false}
                width={54}
                tickFormatter={(value: number) => formatNumber(value)}
              />
              <Tooltip
                contentStyle={{ background: '#18211b', border: '1px solid #2b362e', borderRadius: 8, fontSize: 12 }}
                labelStyle={{ color: '#dad7cd' }}
                formatter={(value) => formatNumber(Number(value))}
              />
              {curves.map((curve) => (
                <Line
                  key={curve.label}
                  type="monotone"
                  dataKey={curve.label}
                  stroke={curve.color}
                  strokeWidth={2}
                  dot={false}
                  isAnimationActive={false}
                />
              ))}
            </LineChart>
          </ResponsiveContainer>
        </div>
      ) : (
        <p className="text-sm text-muted">
          No supported single-variable growth expression was reported.
        </p>
      )}

      <ul className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted">
        {curves.map((curve) => (
          <li key={curve.label} className="flex items-center gap-1.5">
            <span className="inline-block h-2 w-2 rounded-sm" style={{ background: curve.color }} aria-hidden />
            {curve.label} · <span className="font-mono">{curve.expression}</span>
          </li>
        ))}
        {unsupported.map((spec) => (
          <li key={spec.label} className="text-faint">
            {spec.label} · <span className="font-mono">{spec.expression ?? 'unknown'}</span> (not plotted)
          </li>
        ))}
      </ul>
    </div>
  )
}
