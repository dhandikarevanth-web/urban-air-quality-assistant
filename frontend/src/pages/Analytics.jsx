import { useState } from 'react'
import { Download } from 'lucide-react'
import { useApp } from '../lib/context.jsx'
import { useApi } from '../lib/useApi.js'
import { at } from '../lib/api.js'
import { Async, PageHeader, SourceNote } from '../components/ui.jsx'
import { AqiBars, DataTable, Lines, SERIES_COLORS } from '../components/Charts.jsx'

const POLLUTANTS = [['pm2_5', 'PM2.5'], ['pm10', 'PM10'], ['no2', 'NO2'], ['so2', 'SO2'], ['co', 'CO'], ['o3', 'O3']]
const PERIODS = [['daily', 'Daily'], ['weekly', 'Weekly'], ['monthly', 'Monthly']]
const COLUMNS = [{ key: 'label', label: 'Period' }, { key: 'aqi', label: 'Avg AQI' }, { key: 'days', label: 'Days' }, ...POLLUTANTS.map(([key, label]) => ({ key, label }))]

function download(rows, filename) {
  const csv = ['# Modelled CAMS data via Open-Meteo. Not station measurements. Pollutants in ug/m3.', COLUMNS.map((c) => c.label).join(','),
    ...rows.map((r) => COLUMNS.map((c) => r[c.key] ?? '').join(','))].join('\n')
  const link = document.createElement('a')
  link.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv' }))
  link.download = filename
  link.click()
  setTimeout(() => URL.revokeObjectURL(link.href), 1000)
}

export default function Analytics() {
  const { location, meta } = useApp()
  const [period, setPeriod] = useState('daily')
  const [pollutant, setPollutant] = useState('pm2_5')
  const [cities, setCities] = useState(['delhi', 'mumbai', 'bengaluru'])
  const stats = useApi(`/api/analytics?${at(location)}&period=${period}`)
  const compare = useApi(`/api/compare?cities=${cities.join(',')}&period=${period}`)
  // each city keeps one colour slot for as long as it stays selected
  const [slots, setSlots] = useState({ delhi: 0, mumbai: 1, bengaluru: 2 })

  function toggleCity(id) {
    if (cities.includes(id)) {
      if (cities.length === 1) return
      setCities(cities.filter((c) => c !== id))
    } else if (cities.length < 4) {
      const used = cities.map((c) => slots[c])
      setSlots({ ...slots, [id]: [0, 1, 2, 3].find((n) => !used.includes(n)) })
      setCities([...cities, id])
    }
  }

  const pollutantName = POLLUTANTS.find((p) => p[0] === pollutant)[1]

  return (
    <div className="space-y-5">
      <PageHeader title="Pollution Analytics" subtitle="Statistics from up to the last 92 days of modelled data. Today is excluded; partial weeks and months are marked.">
        <div className="flex gap-2">{PERIODS.map(([key, label]) => <button key={key} className={`chip ${period === key ? 'chip-on' : ''}`} onClick={() => setPeriod(key)}>{label}</button>)}</div>
      </PageHeader>
      <h2 className="text-lg font-bold text-forest-900">{location.name}</h2>
      <Async state={stats} label="Crunching historical data…">
        {(data) => {
          const rows = data.buckets.map((b) => ({ ...b, label: b.partial ? `${b.label}*` : b.label }))
          return (
            <>
              <SourceNote data={data} />
              {data.summary ? (
                <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
                  {[['Average daily AQI', data.summary.average, `${data.summary.days} days`],
                    ['Highest day', data.summary.worst.aqi, data.summary.worst.date],
                    ['Lowest day', data.summary.best.aqi, data.summary.best.date],
                    ['Poor or worse days', data.summary.unhealthy_days, 'AQI above 200']].map(([title, value, note]) => (
                    <div key={title} className="card card-hover"><p className="text-sm text-slate-500">{title}</p><p className="text-3xl font-black">{value}</p><p className="text-xs">{note}</p></div>
                  ))}
                </div>
              ) : <p className="card text-sm">Not enough historical data for this location.</p>}
              <section className="card">
                <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                  <h3 className="font-bold text-forest-900">{PERIODS.find((p) => p[0] === period)[1]} average AQI</h3>
                  <button className="btn btn-light" onClick={() => download(rows, `air-quality-${period}.csv`)} disabled={!rows.length}><Download size={16} />CSV</button>
                </div>
                <AqiBars data={rows} />
                <p className="text-xs text-slate-500">* partial period</p>
                <DataTable columns={COLUMNS} rows={rows} />
              </section>
              <div className="grid gap-5 lg:grid-cols-[2fr_1fr]">
                <section className="card">
                  <h3 className="font-bold text-forest-900">{pollutantName} trend (µg/m³)</h3>
                  <div className="my-3 flex flex-wrap gap-2">{POLLUTANTS.map(([key, label]) => <button key={key} className={`chip ${pollutant === key ? 'chip-on' : ''}`} onClick={() => setPollutant(key)}>{label}</button>)}</div>
                  <Lines data={rows} unit="µg/m³" series={[{ key: pollutant, name: pollutantName, color: '#047857' }]} />
                  <p className="text-xs text-slate-500">PM, NO2 and SO2: daily means. CO and O3: daily maximum 8-hour mean. Weekly and monthly values average these.</p>
                </section>
                <section className="card">
                  <h3 className="mb-3 font-bold text-forest-900">Days in each category</h3>
                  <ul className="space-y-3">{data.distribution.map((d) => (
                    <li key={d.label} className="text-sm">
                      <div className="flex justify-between"><span>{d.label}</span><strong>{d.days}</strong></div>
                      <div className="h-2.5 rounded-full bg-slate-100"><div className="h-full rounded-full transition-all duration-700" style={{ width: `${data.summary ? (100 * d.days) / data.summary.days : 0}%`, background: d.color }} /></div>
                    </li>
                  ))}</ul>
                </section>
              </div>
            </>
          )
        }}
      </Async>

      <section className="card">
        <h2 className="font-bold text-forest-900">Compare cities (city-centre average AQI)</h2>
        <p className="mb-2 text-sm text-slate-500">Choose up to 4.</p>
        <div className="mb-3 flex flex-wrap gap-2">{(meta.data?.cities || []).map((c) => <button key={c.id} aria-pressed={cities.includes(c.id)} disabled={!cities.includes(c.id) && cities.length >= 4} className={`chip disabled:opacity-40 ${cities.includes(c.id) ? 'chip-on' : ''}`} onClick={() => toggleCity(c.id)}>{c.name}</button>)}</div>
        <Async state={compare} label="Comparing cities…">
          {(data) => {
            const labels = data.series[0]?.buckets.map((b) => b.label) || []
            const rows = labels.map((label) => ({ label, ...Object.fromEntries(data.series.map((s) => [s.id, s.buckets.find((b) => b.label === label)?.aqi ?? null])) }))
            return (
              <>
                <Lines data={rows} series={data.series.map((s) => ({ key: s.id, name: s.name, color: SERIES_COLORS[slots[s.id] ?? 0] }))} height={320} />
                <DataTable columns={[{ key: 'label', label: 'Period' }, ...data.series.map((s) => ({ key: s.id, label: s.name }))]} rows={rows} />
                <div className="mt-3"><SourceNote data={data} /></div>
              </>
            )
          }}
        </Async>
      </section>
    </div>
  )
}
