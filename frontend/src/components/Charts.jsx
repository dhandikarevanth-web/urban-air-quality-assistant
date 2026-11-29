import { Bar, BarChart, CartesianGrid, Cell, Legend, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'

export const SERIES_COLORS = ['#2a78d6', '#eb6834', '#1baf7a', '#4a3aa7']
const axis = { fontSize: 11, fill: '#64748b' }

function Frame({ height = 280, children }) {
  return <div style={{ height }} className="w-full"><ResponsiveContainer width="100%" height="100%">{children}</ResponsiveContainer></div>
}

/** Bars coloured by AQI category; the tooltip names the category. */
export function AqiBars({ data, xKey = 'label', yKey = 'aqi', height }) {
  return (
    <Frame height={height}>
      <BarChart data={data} margin={{ top: 8, right: 8, left: -12, bottom: 0 }}>
        <CartesianGrid vertical={false} stroke="#e2e8f0" />
        <XAxis dataKey={xKey} tick={axis} tickLine={false} minTickGap={12} />
        <YAxis tick={axis} tickLine={false} axisLine={false} />
        <Tooltip formatter={(value, _name, item) => [`${value}${item.payload.category ? ` · ${item.payload.category}` : ''}`, 'AQI']} />
        <Bar dataKey={yKey} radius={[4, 4, 0, 0]} maxBarSize={44}>
          {data.map((row, i) => <Cell key={i} fill={row.color || '#94a3b8'} />)}
        </Bar>
      </BarChart>
    </Frame>
  )
}

export function Lines({ data, xKey = 'label', series, unit = '', height }) {
  return (
    <Frame height={height}>
      <LineChart data={data} margin={{ top: 8, right: 8, left: -12, bottom: 0 }}>
        <CartesianGrid vertical={false} stroke="#e2e8f0" />
        <XAxis dataKey={xKey} tick={axis} tickLine={false} minTickGap={24} />
        <YAxis tick={axis} tickLine={false} axisLine={false} />
        <Tooltip formatter={(value, name) => [`${value} ${unit}`, name]} />
        {series.length > 1 && <Legend wrapperStyle={{ fontSize: 12 }} />}
        {series.map((s) => (
          <Line key={s.key} dataKey={s.key} name={s.name} stroke={s.color} strokeWidth={2} strokeDasharray={s.dash} dot={false} activeDot={{ r: 5 }} />
        ))}
      </LineChart>
    </Frame>
  )
}

export function DataTable({ columns, rows, summary = 'View as table' }) {
  return (
    <details className="mt-3 text-sm">
      <summary className="cursor-pointer font-semibold text-forest-700">{summary}</summary>
      <div className="mt-2 max-h-72 overflow-auto">
        <table className="w-full text-left">
          <thead><tr>{columns.map((c) => <th key={c.key} className="sticky top-0 bg-leaf-100 p-2">{c.label}</th>)}</tr></thead>
          <tbody>{rows.map((r, i) => <tr key={i} className="border-b border-slate-100">{columns.map((c) => <td key={c.key} className="p-2">{r[c.key] ?? '—'}</td>)}</tr>)}</tbody>
        </table>
      </div>
    </details>
  )
}
