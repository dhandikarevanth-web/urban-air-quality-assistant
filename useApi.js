import { useCallback, useEffect, useState } from 'react'
import { api } from './api.js'

const MAX_KEEP_MS = 60 * 60 * 1000

/** Fetches `path`. Data belonging to a previous path is never returned, so one
 *  location's readings can't appear under another location's name. */
export function useApi(path, { refreshMs } = {}) {
  const [state, setState] = useState({ path: null, data: null, error: null, loading: false, at: 0 })
  const [tick, setTick] = useState(0)
  const reload = useCallback(() => setTick((t) => t + 1), [])

  useEffect(() => {
    if (!path) return undefined
    const controller = new AbortController()
    setState((s) => (s.path === path
      ? { ...s, loading: true }
      : { path, data: null, error: null, loading: true, at: 0 }))
    api(path, { signal: controller.signal })
      .then((data) => setState({ path, data, error: null, loading: false, at: Date.now() }))
      .catch((error) => {
        if (error.name === 'AbortError') return
        setState((s) => {
          const keep = s.path === path && s.data && Date.now() - s.at < MAX_KEEP_MS
          return { path, data: keep ? s.data : null, error: error.message, loading: false, at: s.at }
        })
      })
    return () => controller.abort()
  }, [path, tick])

  useEffect(() => {
    if (!refreshMs) return undefined
    const id = setInterval(reload, refreshMs)
    return () => clearInterval(id)
  }, [refreshMs, reload])

  const current = state.path === path
  return {
    data: current ? state.data : null,
    error: current ? state.error : null,
    loading: path ? !current || state.loading : false,
    reload,
  }
}
