const BASE = import.meta.env?.VITE_API_BASE || ''

export async function api(path, options = {}) {
  let response
  try {
    response = await fetch(BASE + path, options)
  } catch (error) {
    if (error.name === 'AbortError') throw error
    throw new Error('Cannot reach the server. Check your connection and that the backend is running.')
  }
  const body = await response.json().catch(() => null)
  if (!response.ok) {
    const detail = typeof body?.detail === 'string' ? body.detail : null
    throw new Error(detail || `Request failed (${response.status}). Is the backend running?`)
  }
  if (body === null) throw new Error('The server sent an unreadable response.')
  return body
}

export const at = (location) => `lat=${location.lat.toFixed(4)}&lon=${location.lon.toFixed(4)}`
