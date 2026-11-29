import { createContext, useContext, useEffect, useState } from 'react'
import { useApi } from './useApi.js'
import { useStored } from './storage.js'
import { at } from './api.js'

const AppContext = createContext(null)
export const useApp = () => useContext(AppContext)

const DEFAULT_LOCATION = { name: 'Delhi', lat: 28.6139, lon: 77.209 }
const canNotify = () => typeof window !== 'undefined' && 'Notification' in window

function notify(title, body, tag) {
  try { new Notification(title, { body, tag, icon: '/favicon.svg' }) } catch { /* unsupported on some mobiles */ }
}

export function AppProvider({ children }) {
  const [location, setLocation] = useStored('uaqa.location', DEFAULT_LOCATION)
  const [groups, setGroups] = useStored('uaqa.groups', [])
  const [wantsNotify, setWantsNotify] = useStored('uaqa.notify', false)
  const [sent, setSent] = useStored('uaqa.sent', [])
  const [notifyMessage, setNotifyMessage] = useState('')
  const meta = useApi('/api/meta')
  const alerts = useApi(`/api/alerts?${at(location)}`, { refreshMs: 10 * 60 * 1000 })

  const notifications = wantsNotify && canNotify() && Notification.permission === 'granted'

  async function toggleNotifications() {
    setNotifyMessage('')
    if (notifications) return setWantsNotify(false)
    if (!canNotify()) return setNotifyMessage('This browser does not support notifications.')
    const permission = await Notification.requestPermission()
    if (permission === 'granted') setWantsNotify(true)
    else setNotifyMessage('Notifications are blocked. Allow them in your browser settings.')
  }

  useEffect(() => {
    if (!notifications || !alerts.data || alerts.data.stale) return
    const place = at(location)
    const fresh = []
    const { daily } = alerts.data
    for (const alert of alerts.data.alerts) {
      const key = `${place}|${alert.id}|${alert.time.slice(0, 10)}`
      if (!sent.includes(key)) {
        notify(`${alert.title} · ${location.name}`, alert.message, key)
        fresh.push(key)
      }
    }
    const dailyKey = daily && `${place}|daily|${daily.date}`
    if (dailyKey && !sent.includes(dailyKey)) {
      notify(`Daily air update · ${location.name}`,
        `AQI ${daily.current_aqi} (${daily.current_category}), modelled.`, dailyKey)
      fresh.push(dailyKey)
    }
    if (fresh.length) setSent([...sent, ...fresh].slice(-60))
  }, [alerts.data, notifications, location, sent, setSent])

  return (
    <AppContext.Provider value={{ location, setLocation, groups, setGroups, meta, alerts,
      notifications, toggleNotifications, notifyMessage }}>
      {children}
    </AppContext.Provider>
  )
}
