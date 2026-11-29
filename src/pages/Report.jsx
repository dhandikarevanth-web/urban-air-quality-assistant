import { useEffect, useMemo, useRef, useState } from 'react'
import { Camera, Car, Factory, Flame, HardHat, LoaderCircle } from 'lucide-react'
import { useApp } from '../lib/context.jsx'
import { api } from '../lib/api.js'
import { useApi } from '../lib/useApi.js'
import { dateTime } from '../lib/format.js'
import { Async, ErrorBox, PageHeader, PlaceSearch } from '../components/ui.jsx'
import MapView from '../components/MapView.jsx'

const TYPES = [['vehicle_emissions', 'Vehicle emissions', Car], ['garbage_burning', 'Garbage burning', Flame], ['industrial', 'Industrial pollution', Factory], ['construction_dust', 'Construction dust', HardHat]]

export default function Report() {
  const { location } = useApp()
  const [category, setCategory] = useState('')
  const [description, setDescription] = useState('')
  const [address, setAddress] = useState('')
  const [spot, setSpot] = useState(null)
  const [photo, setPhoto] = useState(null)
  const [preview, setPreview] = useState(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')
  const fileInput = useRef(null)
  const reports = useApi('/api/reports')

  useEffect(() => {
    if (!photo) { setPreview(null); return undefined }
    const url = URL.createObjectURL(photo)
    setPreview(url)
    return () => URL.revokeObjectURL(url)
  }, [photo])

  function choosePhoto(file) {
    setError('')
    if (file && (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type) || file.size > 5 * 1024 * 1024)) {
      setError('Choose a JPEG, PNG or WebP photo up to 5 MB.')
      fileInput.current.value = ''
      return setPhoto(null)
    }
    setPhoto(file || null)
  }

  async function submit(event) {
    event.preventDefault()
    setError(''); setSuccess('')
    if (!category) return setError('Choose a pollution type.')
    if (description.trim().length < 10) return setError('Describe the problem in at least 10 characters.')
    if (!spot) return setError('Set the location: click the map, search, or use your location.')
    const form = new FormData()
    Object.entries({ category, description, address, lat: spot.lat, lon: spot.lon }).forEach(([k, v]) => form.append(k, v))
    if (photo) form.append('photo', photo)
    setBusy(true)
    try {
      const saved = await api('/api/reports', { method: 'POST', body: form })
      setSuccess(`Report saved (reference ${saved.id.slice(0, 8)}). It is public in this app and marked unverified. It has not been sent to any government agency.`)
      setCategory(''); setDescription(''); setAddress(''); setSpot(null); setPhoto(null)
      if (fileInput.current) fileInput.current.value = ''
      reports.reload()
    } catch (e) { setError(e.message) } finally { setBusy(false) }
  }

  const markers = useMemo(() => (spot ? [{ id: 'spot', lat: spot.lat, lon: spot.lon, color: '#dc2626', text: '!', popup: ['Report location'] }] : []), [spot])

  return (
    <div className="space-y-5">
      <PageHeader title="Report Pollution" subtitle="Reports are public to everyone using this app. Avoid photos of faces, number plates or private information." />
      <form onSubmit={submit} className="grid gap-5 lg:grid-cols-2" noValidate>
        <div className="card space-y-4">
          <fieldset>
            <legend className="mb-2 text-sm font-bold text-forest-900">1. Pollution type</legend>
            <div className="grid grid-cols-2 gap-2">
              {TYPES.map(([key, label, Icon]) => <button type="button" key={key} aria-pressed={category === key} onClick={() => setCategory(key)} className={`btn !justify-start text-left ${category === key ? 'btn-primary' : 'btn-light'}`}><Icon size={20} className="shrink-0" />{label}</button>)}
            </div>
          </fieldset>
          <label className="block text-sm font-bold text-forest-900">2. What is happening?
            <textarea className="input mt-1 font-normal" rows="4" maxLength={1000} value={description} onChange={(e) => setDescription(e.target.value)} placeholder="For example: waste burning beside the road since this morning" />
          </label>
          <label className="block text-sm font-bold text-forest-900">3. Photo (optional, max 5 MB)
            <span className="mt-1 flex items-center gap-2"><Camera size={20} /><input ref={fileInput} type="file" accept="image/jpeg,image/png,image/webp" className="input font-normal" onChange={(e) => choosePhoto(e.target.files[0])} /></span>
          </label>
          {preview && <div><img src={preview} alt="Selected upload preview" className="max-h-52 rounded-xl" /><button type="button" className="mt-1 cursor-pointer text-sm underline" onClick={() => { setPhoto(null); fileInput.current.value = '' }}>Remove photo</button></div>}
          <label className="block text-sm font-bold text-forest-900">Landmark or address (optional)
            <input className="input mt-1 font-normal" maxLength={200} value={address} onChange={(e) => setAddress(e.target.value)} />
          </label>
        </div>
        <div className="card space-y-3">
          <p className="text-sm font-bold text-forest-900">4. Location</p>
          <p className="text-sm">{spot ? `Selected: ${spot.lat.toFixed(5)}, ${spot.lon.toFixed(5)}` : 'Click the map, search below, or use your location.'}</p>
          <MapView center={spot ? [spot.lat, spot.lon] : [location.lat, location.lon]} zoom={spot ? 15 : 12} markers={markers} onClick={setSpot} className="h-80" />
        </div>
        <div className="space-y-3 lg:col-span-2">
          {error && <ErrorBox message={error} />}
          {success && <p role="status" className="rounded-xl border border-green-300 bg-green-50 p-4 text-sm text-green-900">{success}</p>}
          <button className="btn btn-primary w-full sm:w-auto" disabled={busy}>{busy && <LoaderCircle size={16} className="animate-spin" />}{busy ? 'Submitting…' : 'Submit report'}</button>
        </div>
      </form>
      {/* Search is kept outside the report form because it has its own form. */}
      <div className="card"><p className="mb-2 text-sm font-bold text-forest-900">Search for the report location</p><PlaceSearch onSelect={setSpot} /></div>
      <section>
        <h2 className="mb-3 text-lg font-bold text-forest-900">Recent citizen reports</h2>
        <Async state={reports} label="Loading reports…">
          {(data) => (data.reports.length === 0 ? <p className="card text-sm">No reports yet.</p> : (
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {data.reports.slice(0, 12).map((r) => (
                <article key={r.id} className="card card-hover overflow-hidden">
                  {r.photo_url && <img src={r.photo_url} alt={`Photo for ${r.category_label} report`} loading="lazy" className="mb-3 h-40 w-full rounded-xl object-cover" />}
                  <span className="rounded-full bg-amber-100 px-2 py-0.5 text-xs font-bold text-amber-900">{r.status}</span>
                  <h3 className="mt-2 font-bold">{r.category_label}</h3>
                  <p className="break-words text-sm">{r.description}</p>
                  <p className="mt-2 break-words text-xs text-slate-500">{r.address || `${r.lat.toFixed(4)}, ${r.lon.toFixed(4)}`} · {dateTime(r.created_at)}</p>
                  <a className="text-xs font-semibold text-forest-700 underline" target="_blank" rel="noreferrer" href={`https://www.openstreetmap.org/?mlat=${r.lat}&mlon=${r.lon}#map=17/${r.lat}/${r.lon}`}>View location</a>
                </article>
              ))}
            </div>
          ))}
        </Async>
      </section>
    </div>
  )
}
