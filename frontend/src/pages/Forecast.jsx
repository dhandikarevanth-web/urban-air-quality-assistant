import { useState } from 'react'
import { useApp } from '../lib/context.jsx'
import { useApi } from '../lib/useApi.js'
import { at } from '../lib/api.js'
import { dayHour, hourLabel } from '../lib/format.js'
import { Async, Badge, PageHeader, SourceNote } from '../components/ui.jsx'
import { AqiBars, DataTable, Lines } from '../components/Charts.jsx'

const METRICS = [['aqi', 'AQI', ''], ['pm2_5', 'PM2.5', 'µg/m³'], ['pm10', 'PM10', 'µg/m³'], ['no2', 'NO2', 'µg/m³'], ['so2', 'SO2', 'µg/m³'], ['co', 'CO', 'µg/m³'], ['o3', 'O3', 'µg/m³']]

function Stat({ title, point }) {
  return (
    <div className="card">
      <p className="text-sm text-slate-500">{title}</p>
      {point ? <><p className="my-1 text-3xl font-black">{point.aqi}</p><Badge label={point.category} color={point.color} /><p className="mt-2 text-sm">{dayHour(point.time)}</p></> : <p>Not available</p>}
    </div>
  )
}

export default function Forecast() {
  const { location } = useApp()
  const [metric, setMetric] = useState('pm2_5')
  const forecast = useApi(`/api/forecast?${at(location)}`, { refreshMs: 600000 })
  const [, name, unit] = METRICS.find((m) => m[0] === metric)

  return (
    <div className="space-y-5">
      <PageHeader title="AQI Forecast" subtitle={`24-hour outlook and recent trend for ${location.name}. Predictions come from the CAMS atmospheric model, not from the chatbot. Actual conditions can differ.`} />
      <Async state={forecast} label="Loading forecast…">
        {(data) => {
          const trend = [...data.history, ...data.hours].map((p, i) => ({
            label: dayHour(p.time),
            past: i < data.history.length ? p[metric] : null,
            future: i >= data.history.length - 1 ? p[metric] : null,
          }))
          return (
            <>
              <SourceNote data={data} />
              <div className="grid gap-4 sm:grid-cols-3">
                <Stat title="Forecast peak" point={data.peak} />
                <Stat title="Lowest AQI window" point={data.best} />
                <div className="card"><p className="text-sm text-slate-500">Possible PM spikes</p><p className="my-1 text-3xl font-black">{data.spikes.length}</p><p className="text-sm">Rise of 30% or more within 3 h (with a minimum size)</p></div>
              </div>
              <section className="card">
                <h2 className="mb-3 font-bold text-forest-900">Next 24 hours: AQI</h2>
                <AqiBars data={data.hours.map((h) => ({ ...h, label: hourLabel(h.time) }))} />
                <p className="mt-2 text-xs text-slate-500">AQI uses rolling 24 h / 8 h averages, so it changes more slowly than hourly concentrations.</p>
                <DataTable columns={[{ key: 'label', label: 'Time' }, { key: 'aqi', label: 'AQI' }, { key: 'category', label: 'Category' }, { key: 'pm2_5', label: 'PM2.5' }, { key: 'pm10', label: 'PM10' }]}
                  rows={data.hours.map((h) => ({ ...h, label: dayHour(h.time) }))} />
              </section>
              <section className="card">
                <h2 className="font-bold text-forest-900">Past 72 hours and next 24 hours: {name} {unit && `(${unit})`}</h2>
                <div className="my-3 flex flex-wrap gap-2">{METRICS.map(([key, label]) => <button key={key} className={`chip ${metric === key ? 'chip-on' : ''}`} onClick={() => setMetric(key)}>{label}</button>)}</div>
                <Lines data={trend} unit={unit} series={[{ key: 'past', name: 'Past (model)', color: '#047857' }, { key: 'future', name: 'Forecast', color: '#eb6834', dash: '6 4' }]} />
              </section>
              <section className="card">
                <h2 className="mb-2 font-bold text-forest-900">Possible pollution spikes</h2>
                {data.spikes.length === 0 ? <p className="text-sm">No sharp particle increase is forecast in the next 24 hours.</p> : (
                  <ul className="space-y-2">{data.spikes.map((s) => (
                    <li key={s.pollutant + s.time} className="rounded-xl border-l-4 border-orange-400 bg-orange-50 p-3 text-sm"><strong>{dayHour(s.time)} · {s.pollutant} +{s.percent}%</strong> ({s.from} → {s.to} µg/m³)</li>
                  ))}</ul>
                )}
              </section>
            </>
          )
        }}
      </Async>
    </div>
  )
}
