import { RefreshCw } from 'lucide-react'
import { useApp } from '../lib/context.jsx'
import { useApi } from '../lib/useApi.js'
import { at } from '../lib/api.js'
import { dayHour } from '../lib/format.js'
import { Async, Badge, CategoryScale, Gauge, PageHeader, PollutantGrid, SourceNote } from '../components/ui.jsx'

export default function LiveAQI() {
  const { location, meta } = useApp()
  const current = useApi(`/api/current?${at(location)}`, { refreshMs: 300000 })
  return (
    <>
      <PageHeader title="Live AQI" subtitle={`Latest model hour for ${location.name}. Checks for updates every 5 minutes.`}>
        <button className="btn btn-primary" onClick={current.reload} disabled={current.loading}>
          <RefreshCw size={16} className={current.loading ? 'animate-spin' : ''} />Refresh
        </button>
      </PageHeader>
      <Async state={current}>
        {(data) => (
          <>
            <SourceNote data={data} />
            <div className="card grid items-center gap-6 md:grid-cols-[280px_1fr]">
              <Gauge value={data.aqi} category={data.category} />
              <div>
                <Badge label={data.category.label} color={data.category.color} />
                <p className="mt-3 text-lg">{data.category.meaning}</p>
                <p className="mt-2 text-sm text-slate-600">Main pollutant: <strong>{data.pollutants.find((p) => p.key === data.dominant)?.label}</strong> · Model hour {dayHour(data.time)} (local)</p>
              </div>
            </div>
            <PollutantGrid pollutants={data.pollutants} />
            <p className="text-xs text-slate-600">Large numbers are the latest hourly concentrations. Colours and AQI use CPCB averaging: 24 hours (PM2.5, PM10, NO2, SO2) or 8 hours (CO, O3).</p>
          </>
        )}
      </Async>
      <section className="mt-8">
        <h2 className="mb-3 text-lg font-bold text-forest-900">AQI categories (India CPCB)</h2>
        <CategoryScale categories={meta.data?.categories} active={current.data?.category.key} />
      </section>
    </>
  )
}
