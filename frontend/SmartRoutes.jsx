import { useEffect, useMemo, useRef, useState } from 'react'
import { ArrowUpDown, Bike, Car, Footprints, Leaf, LoaderCircle } from 'lucide-react'
import { useApp } from '../lib/context.jsx'
import { api } from '../lib/api.js'
import { show } from '../lib/format.js'
import { ErrorBox, PageHeader, PlaceSearch, SourceNote } from '../components/ui.jsx'
import MapView from '../components/MapView.jsx'

const MODES = [['foot', 'Walk', Footprints], ['bike', 'Cycle', Bike], ['car', 'Car', Car]]
const KINDS = { direct: 'Suggested by router', alternative: 'Alternative', detour: 'Detour option' }

export default function SmartRoutes() {
  const { location } = useApp()
  const [start, setStart] = useState(null)
  const [end, setEnd] = useState(null)
  const [picking, setPicking] = useState('start')
  const [mode, setMode] = useState('bike')
  const [result, setResult] = useState(null)
  const [selected, setSelected] = useState(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const request = useRef(null)

  useEffect(() => { request.current?.abort(); setResult(null); setError(''); setBusy(false) }, [start, end, mode])
  useEffect(() => () => request.current?.abort(), [])

  function setPoint(which, place) {
    if (which === 'start') { setStart(place); if (!end) setPicking('end') } else setEnd(place)
  }

  async function compare() {
    const controller = new AbortController()
    request.current = controller
    setBusy(true); setError(''); setResult(null)
    try {
      const data = await api('/api/routes', {
        method: 'POST', headers: { 'Content-Type': 'application/json' }, signal: controller.signal,
        body: JSON.stringify({ start: { lat: start.lat, lon: start.lon }, end: { lat: end.lat, lon: end.lon }, mode }),
      })
      setResult(data); setSelected(data.recommended ?? data.routes[0]?.id); setBusy(false)
    } catch (e) {
      if (e.name !== 'AbortError') { setError(e.message); setBusy(false) }
    }
  }

  const markers = useMemo(() => [
    start && { id: 'a', lat: start.lat, lon: start.lon, color: '#064e3b', text: 'A', popup: ['Start', start.name] },
    end && { id: 'b', lat: end.lat, lon: end.lon, color: '#334155', text: 'B', popup: ['Destination', end.name] },
  ].filter(Boolean), [start, end])

  const lines = useMemo(() => [...(result?.routes || [])]
    .sort((a, b) => (a.id === selected) - (b.id === selected))
    .map((r) => ({ id: r.id, coords: r.coords, color: r.id === selected ? '#047857' : '#64748b', weight: r.id === selected ? 7 : 4,
      dash: r.id === result.recommended ? undefined : '8 6', onClick: () => setSelected(r.id) })), [result, selected])

  return (
    <div className="space-y-5">
      <PageHeader title="Smart Routes" subtitle="Compare routes by estimated PM2.5 inhaled. Choose points by searching, or click the map." />
      <div className="grid gap-5 lg:grid-cols-[380px_1fr]">
        <div className="card space-y-4">
          {[['start', 'Start (A)', start], ['end', 'Destination (B)', end]].map(([key, label, value]) => (
            <div key={key}>
              <p className="mb-1 text-sm font-bold text-forest-900">{label}</p>
              <PlaceSearch onSelect={(p) => setPoint(key, p)} placeholder={`Search ${key === 'start' ? 'start' : 'destination'}`} />
              <p className="mt-1 break-words text-xs text-slate-600">{value ? value.name : 'Not selected'}</p>
              <button className={`chip mt-1 ${picking === key ? 'chip-on' : ''}`} onClick={() => setPicking(key)}>Pick on map</button>
            </div>
          ))}
          <button className="btn btn-light w-full" disabled={!start && !end} onClick={() => { setStart(end); setEnd(start) }}><ArrowUpDown size={16} />Swap</button>
          <div className="grid grid-cols-3 gap-2">
            {MODES.map(([key, label, Icon]) => <button key={key} className={`btn ${mode === key ? 'btn-primary' : 'btn-light'}`} aria-pressed={mode === key} onClick={() => setMode(key)}><Icon size={16} />{label}</button>)}
          </div>
          <button className="btn btn-primary w-full" disabled={!start || !end || busy} onClick={compare}>
            {busy ? <><LoaderCircle size={16} className="animate-spin" />Comparing…</> : 'Compare routes'}
          </button>
        </div>
        <MapView center={[location.lat, location.lon]} zoom={12} markers={markers} lines={lines} fitKey={result ? JSON.stringify([start, end, mode, result.fetched_at]) : null}
          onClick={(p) => setPoint(picking, { ...p, name: `Map point ${p.lat.toFixed(4)}, ${p.lon.toFixed(4)}` })} className="h-[420px] lg:h-full lg:min-h-[560px]" />
      </div>
      {error && <ErrorBox message={error} onRetry={compare} />}
      {result && (
        <>
          <div className="rounded-2xl bg-forest-900 p-4 text-sm text-white">{result.note}</div>
          <div className="grid gap-4 md:grid-cols-3">
            {result.routes.map((r, i) => (
              <button key={r.id} onClick={() => setSelected(r.id)} aria-pressed={selected === r.id} className={`card card-hover cursor-pointer text-left ${selected === r.id ? 'ring-2 ring-forest-700' : ''}`}>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="font-bold text-forest-900">Route {i + 1}</h3>
                  {result.recommended === r.id && result.routes.length > 1 && <span className="inline-flex items-center gap-1 rounded-full bg-leaf-300 px-2 py-1 text-xs font-bold text-forest-950"><Leaf size={13} />Lowest estimate</span>}
                </div>
                <p className="text-xs text-slate-500">{KINDS[r.kind]}</p>
                <p className="mt-3 text-3xl font-black">{show(r.dose_ug)} <span className="text-sm font-normal">µg PM2.5 inhaled (est.)</span></p>
                <dl className="mt-3 grid grid-cols-2 gap-y-1 text-sm">
                  <dt>Distance</dt><dd className="text-right">{r.distance_km} km</dd>
                  <dt>Time (no traffic)</dt><dd className="text-right">{Math.round(r.duration_min)} min</dd>
                  <dt>Average PM2.5</dt><dd className="text-right">{show(r.mean_pm25)} µg/m³</dd>
                  <dt>Citizen reports nearby</dt><dd className="text-right">{r.nearby_reports}</dd>
                </dl>
              </button>
            ))}
          </div>
          <p className="text-xs text-slate-600">{result.method} Report counts cover the last 48 hours within 300 m, are unverified, and do not change the estimate. Not for navigation; follow road signs and local rules.</p>
          <SourceNote data={result} />
        </>
      )}
    </div>
  )
}
