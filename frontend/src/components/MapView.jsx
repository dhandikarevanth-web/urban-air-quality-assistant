import { useEffect, useRef } from 'react'
import L from 'leaflet'
import { textOn } from '../lib/format.js'

// Popups and markers are built as DOM nodes with textContent, so report text
// and place names can never inject HTML.
function popupNode(lines) {
  const box = document.createElement('div')
  lines.forEach((text, i) => {
    const row = document.createElement(i === 0 ? 'strong' : 'div')
    row.textContent = text
    row.style.display = 'block'
    box.appendChild(row)
  })
  return box
}

function markerIcon(text, color, selected) {
  const dot = document.createElement('div')
  dot.textContent = text
  Object.assign(dot.style, {
    width: '40px', height: '40px', borderRadius: '50%', background: color, color: textOn(color),
    display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: '800', fontSize: '13px',
    border: selected ? '4px solid #022c22' : '3px solid white',
    boxShadow: `0 0 0 6px ${color}40, 0 3px 8px #0005`,
  })
  return L.divIcon({ html: dot, className: 'aqi-marker', iconSize: [40, 40], iconAnchor: [20, 20] })
}

export default function MapView({ center, zoom = 11, markers = [], lines = [], onClick, fitKey, className = 'h-[420px]' }) {
  const element = useRef(null)
  const map = useRef(null)
  const layer = useRef(null)
  const click = useRef(onClick)
  click.current = onClick

  useEffect(() => {
    const instance = L.map(element.current, { scrollWheelZoom: false }).setView(center, zoom)
    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 19,
      referrerPolicy: 'strict-origin-when-cross-origin',
      attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
    }).addTo(instance)
    layer.current = L.layerGroup().addTo(instance)
    instance.on('click', (e) => click.current?.({ lat: e.latlng.lat, lon: e.latlng.wrap().lng }))
    const observer = new ResizeObserver(() => instance.invalidateSize())
    observer.observe(element.current)
    map.current = instance
    return () => { observer.disconnect(); instance.remove(); map.current = null }
  }, []) // eslint-disable-line

  useEffect(() => { map.current.setView(center, zoom) }, [center[0], center[1], zoom]) // eslint-disable-line

  useEffect(() => {
    const group = layer.current
    group.clearLayers()
    lines.forEach((l) => {
      const line = L.polyline(l.coords, { color: l.color, weight: l.weight || 5, opacity: l.opacity ?? 0.85, dashArray: l.dash }).addTo(group)
      if (l.onClick) line.on('click', l.onClick)
    })
    markers.forEach((m) => {
      const marker = L.marker([m.lat, m.lon], { icon: markerIcon(m.text ?? '', m.color, m.selected), title: m.popup?.[0] }).addTo(group)
      if (m.popup) marker.bindPopup(popupNode(m.popup))
      if (m.onClick) marker.on('click', m.onClick)
    })
  }, [markers, lines])

  useEffect(() => {
    if (!fitKey) return
    const points = [...lines.flatMap((l) => l.coords), ...markers.map((m) => [m.lat, m.lon])]
    if (points.length > 1) map.current.fitBounds(points, { padding: [30, 30] })
  }, [fitKey]) // eslint-disable-line

  return <div ref={element} className={`isolate z-0 w-full overflow-hidden rounded-2xl border border-emerald-200 ${className}`} />
}
