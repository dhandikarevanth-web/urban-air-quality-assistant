import { useState } from 'react'
import { Link } from 'react-router-dom'
import { TriangleAlert, Bell, BellOff, Info, LoaderCircle, LocateFixed, RefreshCw, Search } from 'lucide-react'
import { api } from '../lib/api.js'
import { dateTime, dayHour, getPosition, show, textOn } from '../lib/format.js'
import { useApp } from '../lib/context.jsx'

export function PageHeader({ title, subtitle, children }) {
  return (
    <div className="fade-up mb-6 flex flex-wrap items-end justify-between gap-3">
      <div>
        <h1 className="text-2xl font-extrabold tracking-tight text-forest-900 sm:text-3xl">{title}</h1>
        {subtitle && <p className="mt-1 max-w-2xl text-sm text-slate-600">{subtitle}</p>}
      </div>
      {children}
    </div>
  )
}

export function Loading({ label = 'Loading data…' }) {
  return (
    <div role="status" className="card flex flex-col items-center gap-3 py-10 text-sm text-slate-500">
      <LoaderCircle className="animate-spin text-forest-700" size={28} />
      {label}
      <div className="h-2 w-2/3 animate-pulse rounded bg-leaf-100" />
    </div>
  )
}

export function ErrorBox({ message, onRetry }) {
  return (
    <div role="alert" className="flex flex-wrap items-center gap-3 rounded-2xl border border-red-200 bg-red-50 p-4 text-sm text-red-800">
      <TriangleAlert size={20} className="shrink-0" />
      <span className="flex-1">{message}</span>
      {onRetry && <button className="btn btn-light" onClick={onRetry}><RefreshCw size={16} />Retry</button>}
    </div>
  )
}

/** Standard loading / error / content switch for a useApi() result. */
export function Async({ state, label, children }) {
  if (state.data) {
    return (
      <div className="space-y-5">
        {state.error && <ErrorBox message={`Could not refresh: ${state.error} Showing the last data received.`} onRetry={state.reload} />}
        {children(state.data)}
      </div>
    )
  }
  if (state.loading) return <Loading label={label} />
  if (state.error) return <ErrorBox message={state.error} onRetry={state.reload} />
  return null
}

export function SourceNote({ data }) {
  if (!data?.source) return null
  return (
    <div className={`flex items-start gap-2 rounded-xl border p-3 text-xs ${data.stale ? 'border-amber-300 bg-amber-50 text-amber-900' : 'border-emerald-200 bg-white text-slate-600'}`}>
      <Info size={16} className="mt-0.5 shrink-0" />
      <p>
        <strong className="mr-1 rounded bg-leaf-100 px-1.5 py-0.5 text-forest-900">MODELLED DATA</strong>
        {data.stale && <strong>Cached: the data provider is unreachable. </strong>}
        {data.source.note} Source: <a className="underline" href={data.source.url} target="_blank" rel="noreferrer">{data.source.name}</a>.
        {' '}Retrieved {dateTime(data.fetched_at)}.
      </p>
    </div>
  )
}

export function Badge({ label, color }) {
  if (!label) return <span className="rounded-full bg-slate-100 px-2.5 py-1 text-xs text-slate-500">No data</span>
  return <span className="inline-block whitespace-nowrap rounded-full px-2.5 py-1 text-xs font-bold" style={{ background: color, color: textOn(color) }}>{label}</span>
}

export function Gauge({ value, category }) {
  const radius = 80
  const length = Math.PI * radius
  return (
    <div className="relative mx-auto w-full max-w-64">
      <svg viewBox="0 0 200 115" role="img" aria-label={`AQI ${value}, ${category.label}`}>
        <path d="M20 100 A80 80 0 0 1 180 100" fill="none" stroke="#e2e8f0" strokeWidth="16" strokeLinecap="round" />
        <path className="gauge-arc" d="M20 100 A80 80 0 0 1 180 100" fill="none" stroke={category.color} strokeWidth="16" strokeLinecap="round"
          strokeDasharray={length} strokeDashoffset={length * (1 - Math.min(value, 500) / 500)} />
      </svg>
      <div className="absolute inset-x-0 bottom-0 text-center">
        <div className="text-5xl font-black text-slate-900">{value}</div>
        <div className="text-xs uppercase tracking-widest text-slate-500">AQI (CPCB)</div>
      </div>
    </div>
  )
}

export function PollutantGrid({ pollutants }) {
  return (
    <div className="grid grid-cols-2 gap-3 md:grid-cols-3">
      {pollutants.map((p) => (
        <div key={p.key} className="card card-hover fade-up !p-4">
          <div className="flex flex-wrap items-center justify-between gap-1">
            <h3 className="font-bold text-forest-900">{p.label}</h3>
            <Badge label={p.category} color={p.color} />
          </div>
          <p className="text-xs text-slate-500">{p.name}</p>
          <p className="mt-2 text-2xl font-extrabold">{show(p.value)} <span className="text-xs font-normal text-slate-500">{p.unit}</span></p>
          <div className="mt-2 h-1.5 rounded-full bg-slate-100">
            <div className="h-full rounded-full transition-all duration-700" style={{ width: `${Math.min(100, (p.sub_index || 0) / 5)}%`, background: p.color }} />
          </div>
          <p className="mt-1.5 text-xs text-slate-500">Sub-index {p.sub_index ?? '—'} · {p.window_hours} h avg {show(p.average)} {p.unit}</p>
        </div>
      ))}
    </div>
  )
}

export function CategoryScale({ categories, active }) {
  if (!categories) return null
  return (
    <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
      {categories.map((c) => (
        <div key={c.key} className={`rounded-xl border-l-8 bg-white p-3 ${active === c.key ? 'ring-2 ring-forest-900' : ''}`} style={{ borderColor: c.color }}>
          <p className="font-bold">{c.label} <span className="font-normal text-slate-500">{c.min}–{c.max}</span>{active === c.key && <span className="ml-2 text-xs text-forest-700">● Now</span>}</p>
          <p className="text-xs text-slate-600">{c.meaning}</p>
        </div>
      ))}
    </div>
  )
}

const ALERT_STYLE = {
  info: 'border-sky-300 bg-sky-50',
  caution: 'border-yellow-400 bg-yellow-50',
  warning: 'border-orange-400 bg-orange-50',
  danger: 'border-red-500 bg-red-50',
}

export function AlertsPanel() {
  const { alerts, notifications, toggleNotifications, notifyMessage, location } = useApp()
  return (
    <section id="alerts" className="card scroll-mt-32">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <h2 className="font-bold text-forest-900">Pollution alerts · {location.name}</h2>
        <button className="btn btn-light" onClick={toggleNotifications}>
          {notifications ? <><BellOff size={16} />Turn off notifications</> : <><Bell size={16} />Notify me</>}
        </button>
      </div>
      {notifyMessage && <p className="mb-2 text-sm text-red-700">{notifyMessage}</p>}
      <Async state={alerts} label="Checking alerts…">
        {(data) => (
          <div className="space-y-2">
            {data.alerts.length === 0 && <p className="rounded-xl bg-leaf-100 p-3 text-sm">No active alerts from the modelled data.</p>}
            {data.alerts.map((a) => (
              <div key={a.id + a.time} className={`rounded-xl border-l-4 p-3 text-sm ${ALERT_STYLE[a.level]}`}>
                <p className="font-bold">{a.title}</p>
                <p>{a.message} <span className="text-slate-500">({dayHour(a.time)})</span></p>
              </div>
            ))}
            {data.daily && (
              <div className="rounded-xl bg-forest-900 p-4 text-sm text-white">
                <p className="font-bold text-leaf-300">Daily update · {data.daily.date}</p>
                <p>Now AQI {data.daily.current_aqi} ({data.daily.current_category}).
                  {data.daily.peak && ` Next 24 h peak: ${data.daily.peak.aqi} around ${dayHour(data.daily.peak.time)}.`}
                  {data.daily.best && ` Lowest: ${data.daily.best.aqi} around ${dayHour(data.daily.best.time)}.`}</p>
              </div>
            )}
          </div>
        )}
      </Async>
      <p className="mt-3 text-xs text-slate-500">Alerts refresh every 10 minutes. Browser notifications work only while this site is open.</p>
    </section>
  )
}

/** Search on submit (no autocomplete: OpenStreetMap's geocoder forbids it). */
export function PlaceSearch({ onSelect, placeholder = 'Search an area or address', locate = true }) {
  const [query, setQuery] = useState('')
  const [results, setResults] = useState(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  function pick(place) {
    setResults(null)
    setQuery('')
    onSelect(place)
  }

  async function submit(event) {
    event.preventDefault()
    if (query.trim().length < 3) return setError('Type at least 3 characters.')
    setBusy(true); setError(''); setResults(null)
    try {
      setResults((await api(`/api/geocode?q=${encodeURIComponent(query.trim())}`)).results)
    } catch (e) { setError(e.message) } finally { setBusy(false) }
  }

  async function useMine() {
    setBusy(true); setError('')
    try { pick(await getPosition()) } catch (e) { setError(e.message) } finally { setBusy(false) }
  }

  return (
    <div className="relative">
      <form onSubmit={submit} className="flex gap-2">
        <input className="input" aria-label={placeholder} placeholder={placeholder} value={query} maxLength={150} onChange={(e) => setQuery(e.target.value)} />
        <button className="btn btn-primary" disabled={busy} aria-label="Search">{busy ? <LoaderCircle size={18} className="animate-spin" /> : <Search size={18} />}</button>
        {locate && <button type="button" className="btn btn-light" onClick={useMine} disabled={busy} aria-label="Use my location" title="Use my location"><LocateFixed size={18} /></button>}
      </form>
      {error && <p role="alert" className="mt-1 text-xs text-red-700">{error}</p>}
      {results && (
        <ul className="absolute inset-x-0 z-[1100] mt-1 max-h-72 overflow-auto rounded-xl border border-emerald-200 bg-white p-1 text-sm text-slate-800 shadow-xl">
          {results.length === 0 && <li className="p-3">No places found.</li>}
          {results.map((r) => (
            <li key={`${r.lat},${r.lon}`}>
              <button type="button" className="w-full cursor-pointer rounded-lg p-2 text-left hover:bg-leaf-100" onClick={() => pick({ ...r, name: r.name.split(',').slice(0, 2).join(',') })}>{r.name}</button>
            </li>
          ))}
          <li className="flex justify-between p-2 text-xs text-slate-500"><span>© OpenStreetMap contributors</span><button type="button" className="cursor-pointer underline" onClick={() => setResults(null)}>Close</button></li>
        </ul>
      )}
    </div>
  )
}

export function LinkCard({ to, icon: Icon, title, text }) {
  return (
    <Link to={to} className="card card-hover fade-up block">
      <span className="inline-flex rounded-xl bg-leaf-100 p-2.5 text-forest-900"><Icon size={22} /></span>
      <h3 className="mt-3 font-bold text-forest-900">{title}</h3>
      <p className="text-sm text-slate-600">{text}</p>
    </Link>
  )
}
