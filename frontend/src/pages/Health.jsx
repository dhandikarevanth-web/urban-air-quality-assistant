import { CircleCheck, OctagonX, ShieldCheck, TriangleAlert, CircleMinus } from 'lucide-react'
import { useApp } from '../lib/context.jsx'
import { useApi } from '../lib/useApi.js'
import { at } from '../lib/api.js'
import { Async, Badge, PageHeader, SourceNote } from '../components/ui.jsx'

const STATUS = {
  ok: { label: 'OK', icon: CircleCheck, style: 'bg-green-100 text-green-800' },
  caution: { label: 'Take care', icon: TriangleAlert, style: 'bg-yellow-100 text-yellow-900' },
  limit: { label: 'Limit', icon: CircleMinus, style: 'bg-orange-100 text-orange-900' },
  avoid: { label: 'Avoid', icon: OctagonX, style: 'bg-red-100 text-red-800' },
}

function Pill({ status }) {
  const { label, icon: Icon, style } = STATUS[status]
  return <span className={`inline-flex shrink-0 items-center gap-1 rounded-full px-2.5 py-1 text-xs font-bold ${style}`}><Icon size={14} />{label}</span>
}

export default function Health() {
  const { location, groups, setGroups, meta } = useApp()
  const advice = useApi(`/api/advisory?${at(location)}&groups=${groups.join(',')}`, { refreshMs: 600000 })
  const toggle = (key) => setGroups(groups.includes(key) ? groups.filter((g) => g !== key) : [...groups, key])

  return (
    <div className="space-y-5">
      <PageHeader title="Health Advisory" subtitle={`Personalised precautions based on the modelled AQI in ${location.name}.`} />
      <section className="card">
        <h2 className="font-bold text-forest-900">Who is this advice for?</h2>
        <p className="mb-3 text-sm text-slate-600">Select all that apply. Saved in this browser. Your selection is sent to the server to tailor advice, including by the assistant. With none selected, all groups are shown.</p>
        <div className="flex flex-wrap gap-2">
          {Object.entries(meta.data?.groups || {}).map(([key, label]) => (
            <button key={key} className={`chip ${groups.includes(key) ? 'chip-on' : ''}`} aria-pressed={groups.includes(key)} onClick={() => toggle(key)}>{label}</button>
          ))}
          {groups.length > 0 && <button className="chip" onClick={() => setGroups([])}>Clear</button>}
        </div>
      </section>
      <Async state={advice} label="Preparing your advice…">
        {(data) => (
          <>
            <SourceNote data={data} />
            <div className="card flex flex-wrap items-center gap-3">
              <span className="text-3xl font-black">AQI {data.aqi}</span>
              <Badge label={data.category.label} color={data.category.color} />
              <p className="text-sm">{data.category.meaning}</p>
            </div>
            <div className="grid gap-4 md:grid-cols-2">
              {data.groups.map((g) => (
                <div key={g.key} className="card card-hover fade-up">
                  <div className="flex items-center justify-between gap-2"><h3 className="font-bold text-forest-900">{g.label}</h3><Pill status={g.status} /></div>
                  <p className="mt-2 text-sm">{g.advice}</p>
                </div>
              ))}
            </div>
            <div className="grid gap-5 lg:grid-cols-2">
              <div className="card">
                <h2 className="mb-2 font-bold text-forest-900">Outdoor activity guide</h2>
                <p className="mb-2 text-xs text-slate-500">{groups.some((g) => g !== 'general') ? 'Made stricter for your sensitive-group selection.' : 'For the general public.'}</p>
                <ul className="divide-y divide-slate-100">{data.activities.map((a) => <li key={a.key} className="flex justify-between gap-2 py-3 text-sm"><span>{a.label}</span><Pill status={a.status} /></li>)}</ul>
              </div>
              <div className="card">
                <h2 className="mb-2 font-bold text-forest-900">Protective measures</h2>
                <ul className="space-y-3">{data.measures.map((m) => <li key={m} className="flex gap-2 text-sm"><ShieldCheck size={18} className="shrink-0 text-forest-700" />{m}</li>)}</ul>
              </div>
            </div>
            <p className="text-xs text-slate-600">{data.disclaimer}</p>
          </>
        )}
      </Async>
    </div>
  )
}
