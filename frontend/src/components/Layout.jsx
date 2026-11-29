import { useEffect, useState } from 'react'
import { Link, NavLink, Outlet, useLocation } from 'react-router-dom'
import { Bell, MapPin, Menu, Wind, X } from 'lucide-react'
import { useApp } from '../lib/context.jsx'
import { PlaceSearch } from './ui.jsx'

export const NAV = [
  ['/', 'Home'], ['/live', 'Live AQI'], ['/map', 'Pollution Map'], ['/assistant', 'AI Assistant'],
  ['/health', 'Health Advisory'], ['/forecast', 'AQI Forecast'], ['/routes', 'Smart Routes'],
  ['/report', 'Report Pollution'], ['/analytics', 'Analytics'], ['/about', 'About Us'],
]

const linkClass = ({ isActive }) =>
  `rounded-lg px-2.5 py-1.5 text-sm font-medium transition ${isActive ? 'bg-leaf-300 text-forest-950' : 'text-emerald-50 hover:bg-white/10'}`

export default function Layout() {
  const [open, setOpen] = useState(false)
  const { pathname, hash } = useLocation()
  const { location, setLocation, meta, alerts } = useApp()
  const count = alerts.data?.alerts.length || 0
  const cities = meta.data?.cities || []
  const selectedCity = cities.find((c) => c.name === location.name)?.id || ''

  useEffect(() => {
    setOpen(false)
    document.title = `${NAV.find(([to]) => to === pathname)?.[1] || 'Page'} · Urban Air Quality Assistant`
    if (hash) document.getElementById(hash.slice(1))?.scrollIntoView()
    else window.scrollTo(0, 0)
  }, [pathname, hash])

  return (
    <div className="flex min-h-screen flex-col">
      <a href="#main" className="sr-only focus:not-sr-only focus:absolute focus:z-[2000] focus:bg-white focus:p-2">Skip to content</a>
      <header className="sticky top-0 z-[1000] bg-forest-900 text-white shadow-lg">
        <div className="mx-auto flex max-w-7xl items-center gap-3 px-4 py-3">
          <Link to="/" className="flex items-center gap-2 font-extrabold">
            <span className="rounded-xl bg-leaf-300 p-1.5 text-forest-950"><Wind size={22} /></span>
            <span className="leading-tight">Urban Air Quality<span className="block text-xs font-medium text-leaf-300">Assistant</span></span>
          </Link>
          <div className="ml-auto flex items-center gap-2">
            <Link to="/#alerts" className="relative rounded-lg p-2 hover:bg-white/10" aria-label={`${count} active alerts`}>
              <Bell size={20} />
              {count > 0 && <span className="absolute -top-0.5 -right-0.5 grid h-4 w-4 place-items-center rounded-full bg-red-500 text-[10px] font-bold">{count}</span>}
            </Link>
            <button className="cursor-pointer rounded-lg p-2 hover:bg-white/10 xl:hidden" onClick={() => setOpen(!open)} aria-expanded={open} aria-label="Menu">
              {open ? <X /> : <Menu />}
            </button>
          </div>
        </div>
        <nav aria-label="Main" className="mx-auto hidden max-w-7xl flex-wrap gap-1 px-4 pb-2 xl:flex">
          {NAV.map(([to, label]) => <NavLink key={to} to={to} end={to === '/'} className={linkClass}>{label}</NavLink>)}
        </nav>
        {open && (
          <nav aria-label="Mobile" className="grid max-h-[70vh] grid-cols-2 gap-1 overflow-auto border-t border-white/10 p-3 xl:hidden">
            {NAV.map(([to, label]) => <NavLink key={to} to={to} end={to === '/'} className={linkClass} onClick={() => setOpen(false)}>{label}</NavLink>)}
          </nav>
        )}
      </header>

      <div className="border-b border-emerald-200 bg-white">
        <div className="mx-auto grid max-w-7xl items-center gap-2 px-4 py-3 md:grid-cols-[1fr_auto_minmax(280px,420px)]">
          <p className="flex min-w-0 items-center gap-1.5 text-sm font-semibold text-forest-900"><MapPin size={18} className="shrink-0" /><span className="truncate">{location.name}</span></p>
          <select className="input md:!w-44" aria-label="Choose a city" value={selectedCity}
            onChange={(e) => { const c = cities.find((x) => x.id === e.target.value); if (c) setLocation({ name: c.name, lat: c.lat, lon: c.lon }) }}>
            <option value="" disabled>{cities.length ? 'Choose city' : 'Cities unavailable'}</option>
            {cities.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
          </select>
          <PlaceSearch onSelect={({ name, lat, lon }) => setLocation({ name, lat, lon })} />
        </div>
      </div>

      <main id="main" className="mx-auto w-full max-w-7xl flex-1 px-4 py-6">
        <div key={pathname} className="fade-up"><Outlet /></div>
      </main>

      <footer className="mt-10 bg-forest-950 text-emerald-100">
        <div className="mx-auto grid max-w-7xl gap-8 px-4 py-10 md:grid-cols-3">
          <div>
            <p className="font-extrabold text-white">Urban Air Quality Assistant</p>
            <p className="mt-2 text-sm">Understand city air, protect your health and make better daily decisions.</p>
          </div>
          <div className="grid grid-cols-2 gap-1 text-sm">
            {NAV.map(([to, label]) => <Link key={to} to={to} className="hover:text-leaf-300">{label}</Link>)}
          </div>
          <div className="space-y-2 text-sm">
            <p>Air data: CAMS (Copernicus) via <a className="underline" href="https://open-meteo.com/" target="_blank" rel="noreferrer">Open-Meteo.com</a></p>
            <p>Maps and search: <a className="underline" href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">© OpenStreetMap contributors</a></p>
            <p>Routing: <a className="underline" href="https://project-osrm.org/" target="_blank" rel="noreferrer">OSRM</a>, hosted by FOSSGIS</p>
            <p className="text-emerald-300">Information only, not medical advice. Emergency in India: 112.</p>
          </div>
        </div>
        <p className="border-t border-white/10 py-4 text-center text-xs">© {new Date().getFullYear()} Urban Air Quality Assistant</p>
      </footer>
    </div>
  )
}
