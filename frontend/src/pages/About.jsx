import { Link } from 'react-router-dom'
import { Database, Eye, Leaf, ShieldCheck } from 'lucide-react'
import { PageHeader } from '../components/ui.jsx'

const VALUES = [
  [Eye, 'Transparency', 'Modelled, cached, rule-based and unverified information is labelled. If data is unavailable, we show an error instead of a number.'],
  [Leaf, 'Everyday action', 'Turn pollution numbers into practical choices about exercise, travel and protection.'],
  [ShieldCheck, 'Privacy and security', 'No accounts. API keys stay on the server. Metadata, including GPS, is removed from stored photos.'],
  [Database, 'Open data', 'Built on CAMS data, Open-Meteo, OpenStreetMap and OSRM.'],
]

export default function About() {
  return (
    <div className="space-y-6">
      <PageHeader title="About Us" subtitle="We want everyone in a city to understand the air they breathe and know what to do about it." />
      <div className="grid gap-4 sm:grid-cols-2">{VALUES.map(([Icon, title, text]) => (
        <div key={title} className="card card-hover"><Icon className="text-forest-700" /><h2 className="mt-2 font-bold text-forest-900">{title}</h2><p className="text-sm">{text}</p></div>
      ))}</div>
      <section className="card space-y-3 text-sm">
        <h2 className="text-lg font-bold text-forest-900">How it works</h2>
        <p><strong>Air data and forecast:</strong> hourly output of the Copernicus Atmosphere Monitoring Service (CAMS), delivered by Open-Meteo. These are model estimates, not monitoring-station readings.</p>
        <p><strong>AQI:</strong> calculated by this app using India’s CPCB breakpoints. It needs at least three pollutants, including PM2.5 or PM10. It can differ from official CPCB bulletins and from US or European indices. The scaling inside the open-ended Severe band is our assumption.</p>
        <p><strong>AI:</strong> the assistant uses Anthropic’s Claude through our server when configured. Health Advisory, alerts and spike detection use fixed, inspectable rules.</p>
        <p><strong>Routes:</strong> estimated inhaled PM2.5 combines modelled concentration, typical breathing rates and travel time.</p>
        <h2 className="pt-2 text-lg font-bold text-forest-900">Known limitations</h2>
        <ul className="list-disc space-y-1 pl-5">
          <li>The model grid is coarse (the global forecast is about 45 km), so it cannot resolve individual streets and nearby areas may match.</li>
          <li>Route times ignore live traffic.</li>
          <li>Citizen reports are unverified and are not forwarded to authorities.</li>
        </ul>
      </section>
      <section className="card">
        <h2 className="font-bold text-forest-900">Our team</h2>
        <p className="mt-1 text-sm text-slate-600">[Add your team name, members and roles here in <code>src/pages/About.jsx</code>.]</p>
        <Link to="/" className="btn btn-primary mt-3">Explore the dashboard</Link>
      </section>
    </div>
  )
}
