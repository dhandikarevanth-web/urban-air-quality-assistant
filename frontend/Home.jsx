import { Link } from 'react-router-dom'
import { Bot, HeartPulse, Map, Megaphone, Route, TrendingUp } from 'lucide-react'
import { useApp } from '../lib/context.jsx'
import { useApi } from '../lib/useApi.js'
import { at } from '../lib/api.js'
import { dayHour, hourLabel } from '../lib/format.js'
import { AlertsPanel, Async, Badge, Gauge, LinkCard, PollutantGrid, SourceNote } from '../components/ui.jsx'
import { AqiBars } from '../components/Charts.jsx'

export default function Home() {
  const { location } = useApp()
  const current = useApi(`/api/current?${at(location)}`, { refreshMs: 600000 })
  const forecast = useApi(`/api/forecast?${at(location)}`, { refreshMs: 600000 })

  return (
    <div className="space-y-6">
      <section className="fade-up overflow-hidden rounded-3xl bg-gradient-to-br from-forest-950 via-forest-900 to-forest-700 p-6 text-white sm:p-10">
        <p className="text-sm font-semibold uppercase tracking-widest text-leaf-300">Smart city air intelligence</p>
        <h1 className="mt-2 max-w-3xl text-3xl font-black sm:text-4xl">Know your air before you step outside</h1>
        <p className="mt-2 max-w-2xl text-emerald-100">AQI, 24-hour forecasts, health guidance and lower-exposure routes for {location.name}.</p>
        <div className="mt-5 flex flex-wrap gap-3">
          <Link to="/assistant" className="btn bg-leaf-300 text-forest-950 hover:bg-white"><Bot size={18} />Ask the assistant</Link>
          <Link to="/routes" className="btn border border-white/40 hover:bg-white/10"><Route size={18} />Plan a cleaner route</Link>
        </div>
      </section>

      <Async state={current} label="Fetching current air quality…">
        {(data) => (
          <>
            <SourceNote data={data} />
            <div className="grid gap-5 lg:grid-cols-[340px_1fr]">
              <div className="card text-center">
                <h2 className="font-bold text-forest-900">Current air quality</h2>
                <p className="text-xs text-slate-500">Model hour: {dayHour(data.time)} (local)</p>
                <div className="my-3"><Gauge value={data.aqi} category={data.category} /></div>
                <Badge label={data.category.label} color={data.category.color} />
                <p className="mt-3 text-sm text-slate-600">{data.category.meaning}</p>
                <div className="mt-4 flex flex-wrap justify-center gap-2">
                  <Link to="/live" className="btn btn-light">Details</Link>
                  <Link to="/health" className="btn btn-primary">Health advice</Link>
                </div>
              </div>
              <PollutantGrid pollutants={data.pollutants} />
            </div>
          </>
        )}
      </Async>

      <div className="grid gap-5 lg:grid-cols-2">
        <AlertsPanel />
        <section className="card">
          <div className="mb-3 flex items-center justify-between gap-2">
            <h2 className="font-bold text-forest-900">Next 24 hours (forecast)</h2>
            <Link to="/forecast" className="text-sm font-semibold text-forest-700 underline">Full forecast</Link>
          </div>
          <Async state={forecast} label="Loading forecast…">
            {(data) => <AqiBars data={data.hours.map((h) => ({ ...h, label: hourLabel(h.time) }))} />}
          </Async>
        </section>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <LinkCard to="/map" icon={Map} title="Pollution map" text="See hotspots and compare city areas." />
        <LinkCard to="/assistant" icon={Bot} title="AI assistant" text="Plain-language answers and precautions." />
        <LinkCard to="/health" icon={HeartPulse} title="Health advisory" text="Guidance for children, older adults and sensitive groups." />
        <LinkCard to="/routes" icon={Route} title="Smart routes" text="Compare estimated pollution exposure." />
        <LinkCard to="/report" icon={Megaphone} title="Report pollution" text="Share burning, smoke, emissions or dust." />
        <LinkCard to="/analytics" icon={TrendingUp} title="Analytics" text="Daily, weekly and monthly trends." />
      </div>
    </div>
  )
}
