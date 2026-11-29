import { useEffect, useMemo, useState } from 'react'
import { useApp } from '../lib/context.jsx'
import { useApi } from '../lib/useApi.js'
import { at } from '../lib/api.js'
import { show } from '../lib/format.js'
import { Async, Badge, ErrorBox, Loading, PageHeader, PlaceSearch, SourceNote } from '../components/ui.jsx'
import MapView from '../components/MapView.jsx'
import { AqiBars } from '../components/Charts.jsx'

const NO_DATA = '#94a3b8'
const toRow = (name, reading) => ({
  label: name,
  aqi: reading?.aqi ?? null,
  category: reading?.category.label,
  color: reading?.category.color,
  values: Object.fromEntries((reading?.pollutants || []).map((p) => [p.key, p.value])),
})

export default function PollutionMap() {
  const { meta, location, setLocation } = useApp()
  const [city, setCity] = useState('delhi')
  const [searched, setSearched] = useState(null)
  const [compare, setCompare] = useState([])
  const [showReports, setShowReports] = useState(true)
  const map = useApi(`/api/map?city=${city}`, { refreshMs: 600000 })
  const point = useApi(searched ? `/api/current?${at(searched)}` : null)
  const reports = useApi('/api/reports')

  useEffect(() => { setCompare([]) }, [city])

  const cityEntry = meta.data?.cities.find((c) => c.id === city)
  const center = searched ? [searched.lat, searched.lon] : map.data?.center || [cityEntry?.lat ?? 28.6139, cityEntry?.lon ?? 77.209]
  const toggle = (name) => setCompare((list) => (list.includes(name) ? list.filter((n) => n !== name) : [...list, name].slice(-4)))

  const markers = useMemo(() => {
    const list = (map.data?.areas || []).map((a) => ({
      id: a.name, lat: a.lat, lon: a.lon, color: a.reading?.category.color || NO_DATA, text: a.reading?.aqi ?? '?',
      selected: compare.includes(a.name), onClick: () => toggle(a.name),
      popup: [a.name, a.reading ? `AQI ${a.reading.aqi} · ${a.reading.category.label} (modelled)` : 'No current data'],
    }))
    if (searched) {
      list.push({ id: 'searched', lat: searched.lat, lon: searched.lon, selected: true,
        color: point.data?.category.color || NO_DATA, text: point.data?.aqi ?? '…',
        popup: [searched.name, point.data ? `AQI ${point.data.aqi} · ${point.data.category.label} (modelled)` : 'Reading not available'] })
    }
    if (showReports) {
      (reports.data?.reports || []).forEach((r) => list.push({ id: r.id, lat: r.lat, lon: r.lon, color: '#334155', text: '!',
        popup: [`Citizen report: ${r.category_label}`, r.description, 'Unverified', new Date(r.created_at).toLocaleString()] }))
    }
    return list
  }, [map.data, searched, point.data, reports.data, showReports, compare])

  const rows = (map.data?.areas || []).map((a) => toRow(a.name, a.reading)).sort((a, b) => (b.aqi ?? -1) - (a.aqi ?? -1))
  const chosen = rows.filter((r) => compare.includes(r.label))
  if (searched && point.data) chosen.push(toRow(searched.name, point.data))

  return (
    <div className="space-y-5">
      <PageHeader title="Pollution Map" subtitle="Coloured markers show modelled AQI. Select up to 4 areas to compare, or search for your own place. Grey “!” markers are unverified citizen reports." />
      <div className="grid gap-3 md:grid-cols-[200px_1fr_auto]">
        <select className="input" aria-label="Map city" value={city} onChange={(e) => { setCity(e.target.value); setSearched(null) }}>
          {(meta.data?.cities || [{ id: 'delhi', name: 'Delhi' }]).map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
        </select>
        <PlaceSearch onSelect={setSearched} placeholder="Find your location on the map" />
        <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={showReports} onChange={(e) => setShowReports(e.target.checked)} />Citizen reports</label>
      </div>
      {reports.error && <ErrorBox message={`Citizen reports unavailable: ${reports.error}`} onRetry={reports.reload} />}
      {searched && (
        <div className="card flex flex-wrap items-center gap-3 !p-3 text-sm">
          <strong className="flex-1">{searched.name}</strong>
          {point.loading && <span>Loading reading…</span>}
          {point.error && <span className="text-red-700">{point.error}</span>}
          {point.data && <><span>AQI {point.data.aqi}</span><Badge label={point.data.category.label} color={point.data.category.color} /></>}
          <button className="btn btn-light" disabled={location.lat === searched.lat && location.lon === searched.lon} onClick={() => setLocation({ name: searched.name, lat: searched.lat, lon: searched.lon })}>Use across dashboard</button>
          <button className="btn btn-light" onClick={() => setSearched(null)}>Clear</button>
        </div>
      )}
      <MapView center={center} zoom={searched ? 13 : 10} markers={markers} className="h-[380px] md:h-[520px]" />
      {map.loading && !map.data && <Loading label="Loading city readings…" />}
      <Async state={map}>
        {(data) => (
          <>
            {data.available > 1 && data.distinct_readings < data.available && (
              <p className="rounded-xl border border-amber-300 bg-amber-50 p-3 text-sm text-amber-900">
                <strong>Resolution limit:</strong> {data.available} areas share {data.distinct_readings} distinct model reading(s). Identical values do not prove the streets are equally polluted.
              </p>
            )}
            <SourceNote data={data} />
            <div className="grid gap-5 lg:grid-cols-2">
              <div className="card">
                <h2 className="mb-2 font-bold text-forest-900">Areas in {data.city}, highest AQI first</h2>
                <ul className="divide-y divide-slate-100">
                  {rows.map((r) => (
                    <li key={r.label}>
                      <label className="flex cursor-pointer items-center gap-3 py-2.5 text-sm">
                        <input type="checkbox" checked={compare.includes(r.label)} onChange={() => toggle(r.label)} />
                        <span className="flex-1">{r.label}</span><strong>{r.aqi ?? '—'}</strong><Badge label={r.category} color={r.color} />
                      </label>
                    </li>
                  ))}
                </ul>
              </div>
              <div className="card">
                <h2 className="mb-2 font-bold text-forest-900">Area comparison</h2>
                {chosen.length === 0 ? <p className="text-sm text-slate-500">Tick areas in the list or click map markers.</p> : (
                  <>
                    <AqiBars data={chosen} height={230} />
                    <div className="overflow-x-auto">
                      <table className="w-full text-left text-sm">
                        <thead><tr><th className="p-2">µg/m³ (latest hour)</th>{chosen.map((c) => <th key={c.label} className="p-2">{c.label}</th>)}</tr></thead>
                        <tbody>{[['pm2_5', 'PM2.5'], ['pm10', 'PM10'], ['no2', 'NO2'], ['so2', 'SO2'], ['co', 'CO'], ['o3', 'O3']].map(([key, label]) => (
                          <tr key={key} className="border-t border-slate-100"><th className="p-2">{label}</th>{chosen.map((c) => <td key={c.label} className="p-2">{show(c.values[key])}</td>)}</tr>
                        ))}</tbody>
                      </table>
                    </div>
                  </>
                )}
              </div>
            </div>
          </>
        )}
      </Async>
    </div>
  )
}
