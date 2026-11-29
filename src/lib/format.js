// Times arrive as ISO strings in the location's own time zone; read them as written.
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']

export const hourLabel = (iso) => (iso ? iso.slice(11, 16) : '')
export const dayHour = (iso) =>
  iso ? `${Number(iso.slice(8, 10))} ${MONTHS[Number(iso.slice(5, 7)) - 1]}, ${iso.slice(11, 16)}` : ''
export const dateTime = (iso) => (iso ? new Date(iso).toLocaleString() : '')
export const show = (value, digits = 1) =>
  value === null || value === undefined ? '—' : Number(value.toFixed(digits)).toString()

// Dark text on the light category colours keeps badges readable.
export const textOn = (color) => (['#eab308', '#f97316', '#65a30d'].includes(color) ? '#111827' : '#ffffff')

export function getPosition() {
  return new Promise((resolve, reject) => {
    if (!navigator.geolocation) return reject(new Error('Location is not supported by this browser.'))
    navigator.geolocation.getCurrentPosition(
      (p) => resolve({ lat: p.coords.latitude, lon: p.coords.longitude, name: 'My location' }),
      () => reject(new Error('Could not get your location. Allow access (needs HTTPS or localhost) or search instead.')),
      { timeout: 10000 },
    )
  })
}
