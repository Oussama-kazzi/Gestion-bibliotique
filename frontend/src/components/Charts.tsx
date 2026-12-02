import type { ReactNode } from 'react'
import { Bar, BarChart, CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { useTheme } from '../lib/theme'

// Couleurs des graphiques : palette catégorielle validée (daltonisme + contraste), une version par thème.
// Ordre fixe : série 1 = vert forêt, série 2 = or (validée : daltonisme, contraste, clair et sombre). Les textes restent dans les couleurs de texte.
export function useChartColors() {
  const { isDark } = useTheme()
  return isDark
    ? { series: ['#2fa58a', '#c98d3a'], grid: '#343b35', axis: '#a39c8b', surface: '#1a1f1b', text: '#f1ede3' }
    : { series: ['#16774f', '#c07f2a'], grid: '#ddd3bf', axis: '#6a665a', surface: '#faf9f6', text: '#202420' }
}

function tooltipStyle(c: ReturnType<typeof useChartColors>) {
  return {
    contentStyle: { background: c.surface, border: `1px solid ${c.grid}`, borderRadius: 8, color: c.text, fontSize: 13 },
    labelStyle: { color: c.text, fontWeight: 600 },
    itemStyle: { color: c.text },
    cursor: { fill: c.grid, opacity: 0.5 },
  }
}

// Carte de graphique : titre, légende (si plusieurs séries), graphique et tableau des données (accessibilité)
export function ChartCard({ title, legend, children, table }: {
  title: string
  legend?: { label: string; color: string }[]
  children: ReactNode
  table: { headers: string[]; rows: (string | number)[][] }
}) {
  return (
    <section className="rounded-xl border border-line bg-surface p-5 shadow-sm">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <h2 className="font-display text-lg font-semibold text-ink">{title}</h2>
        {legend && legend.length > 1 && (
          <ul className="flex flex-wrap gap-4 text-xs text-ink-2">
            {legend.map((l) => (
              <li key={l.label} className="flex items-center gap-1.5"><span className="h-2 w-3 rounded-sm" style={{ background: l.color }} aria-hidden />{l.label}</li>
            ))}
          </ul>
        )}
      </div>
      <div className="h-64" aria-hidden>{children}</div>
      <details className="mt-2 text-sm">
        <summary className="cursor-pointer text-xs text-ink-3 hover:text-ink">Voir les données sous forme de tableau</summary>
        <div className="mt-2 max-h-56 overflow-auto">
          <table className="w-full text-left text-xs">
            <thead><tr>{table.headers.map((h) => <th key={h} className="border-b border-line py-1 pr-3 font-medium text-ink-2">{h}</th>)}</tr></thead>
            <tbody>{table.rows.map((r, i) => <tr key={i}>{r.map((v, j) => <td key={j} className="border-b border-line py-1 pr-3 tabular-nums text-ink">{v}</td>)}</tr>)}</tbody>
          </table>
        </div>
      </details>
    </section>
  )
}

type Row = Record<string, string | number>

export function MultiLineChart({ data, xKey, series }: { data: Row[]; xKey: string; series: { key: string; label: string }[] }) {
  const c = useChartColors()
  return (
    <ResponsiveContainer width="100%" height="100%">
      <LineChart accessibilityLayer={false} data={data} margin={{ top: 8, right: 12, bottom: 0, left: -12 }}>
        <CartesianGrid stroke={c.grid} vertical={false} />
        <XAxis dataKey={xKey} tick={{ fill: c.axis, fontSize: 12 }} tickLine={false} axisLine={{ stroke: c.grid }} interval="preserveStartEnd" minTickGap={16} />
        <YAxis tick={{ fill: c.axis, fontSize: 12 }} tickLine={false} axisLine={false} allowDecimals={false} />
        <Tooltip {...tooltipStyle(c)} cursor={{ stroke: c.axis, strokeDasharray: '3 3' }} />
        {series.map((s, i) => (
          <Line key={s.key} type="monotone" dataKey={s.key} name={s.label} stroke={c.series[i]} strokeWidth={2}
            dot={false} activeDot={{ r: 5, stroke: c.surface, strokeWidth: 2 }} />
        ))}
      </LineChart>
    </ResponsiveContainer>
  )
}

export function SimpleBarChart({ data, xKey, yKey, label, horizontal = false }: { data: Row[]; xKey: string; yKey: string; label: string; horizontal?: boolean }) {
  const c = useChartColors()
  return (
    <ResponsiveContainer width="100%" height="100%">
      {horizontal ? (
        <BarChart accessibilityLayer={false} data={data} layout="vertical" margin={{ top: 0, right: 16, bottom: 0, left: 0 }} barCategoryGap={4}>
          <CartesianGrid stroke={c.grid} horizontal={false} />
          <XAxis type="number" tick={{ fill: c.axis, fontSize: 12 }} tickLine={false} axisLine={false} allowDecimals={false} />
          <YAxis type="category" dataKey={xKey} width={150} tick={{ fill: c.axis, fontSize: 11 }} tickLine={false} axisLine={false}
            tickFormatter={(v: string) => (v.length > 22 ? v.slice(0, 21) + '…' : v)} />
          <Tooltip {...tooltipStyle(c)} />
          <Bar dataKey={yKey} name={label} fill={c.series[0]} radius={[0, 4, 4, 0]} maxBarSize={18} />
        </BarChart>
      ) : (
        <BarChart accessibilityLayer={false} data={data} margin={{ top: 8, right: 8, bottom: 0, left: -12 }} barCategoryGap="20%">
          <CartesianGrid stroke={c.grid} vertical={false} />
          <XAxis dataKey={xKey} tick={{ fill: c.axis, fontSize: 12 }} tickLine={false} axisLine={{ stroke: c.grid }} interval="preserveStartEnd" minTickGap={8} />
          <YAxis tick={{ fill: c.axis, fontSize: 12 }} tickLine={false} axisLine={false} allowDecimals={false} />
          <Tooltip {...tooltipStyle(c)} />
          <Bar dataKey={yKey} name={label} fill={c.series[0]} radius={[4, 4, 0, 0]} maxBarSize={36} />
        </BarChart>
      )}
    </ResponsiveContainer>
  )
}
