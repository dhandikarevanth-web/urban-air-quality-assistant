import { useEffect, useRef, useState } from 'react'
import { Bot, Send, Sparkles, Trash2 } from 'lucide-react'
import { useApp } from '../lib/context.jsx'
import { api } from '../lib/api.js'
import { ErrorBox, PageHeader } from '../components/ui.jsx'

const SUGGESTIONS = ['Is it safe to go for a run now?', 'Explain AQI in simple words', 'What is PM2.5?', 'What precautions should children take today?', 'Which mask should I use?']

export default function Assistant() {
  const { location, groups, meta } = useApp()
  const [messages, setMessages] = useState([])
  const [input, setInput] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const box = useRef(null)
  const request = useRef(null)

  useEffect(() => { if (box.current) box.current.scrollTop = box.current.scrollHeight }, [messages, busy])
  // A new location starts a new conversation so old readings are not reused.
  useEffect(() => { request.current?.abort(); setMessages([]); setError(''); setBusy(false) }, [location.lat, location.lon])
  useEffect(() => () => request.current?.abort(), [])

  async function send(history) {
    const controller = new AbortController()
    request.current = controller
    setBusy(true); setError('')
    try {
      const data = await api('/api/chat', {
        method: 'POST', headers: { 'Content-Type': 'application/json' }, signal: controller.signal,
        body: JSON.stringify({
          messages: history.slice(-10).map(({ role, content }) => ({ role, content: content.slice(0, 4000) })),
          lat: location.lat, lon: location.lon, place: location.name.slice(0, 200), groups,
        }),
      })
      setMessages([...history, { role: 'assistant', content: data.reply, mode: data.mode, notice: data.notice, live: data.used_live_data }])
      setBusy(false)
    } catch (e) {
      if (e.name !== 'AbortError') { setError(e.message); setBusy(false) }
    }
  }

  function ask(text) {
    const question = text.trim()
    if (!question || busy) return
    // drop an earlier unanswered question so roles keep alternating
    const base = messages.at(-1)?.role === 'user' ? messages.slice(0, -1) : messages
    const history = [...base, { role: 'user', content: question }]
    setMessages(history); setInput(''); send(history)
  }

  return (
    <div className="mx-auto max-w-4xl">
      <PageHeader title="AI Air Quality Assistant" subtitle={`Answers use the current modelled data for ${location.name} and the health groups you choose on the Health Advisory page.`}>
        {messages.length > 0 && <button className="btn btn-light" disabled={busy} onClick={() => { setMessages([]); setError('') }}><Trash2 size={16} />Clear</button>}
      </PageHeader>
      {meta.data && !meta.data.ai_configured && (
        <p className="mb-3 rounded-xl border border-amber-300 bg-amber-50 p-3 text-sm text-amber-900"><strong>AI is off.</strong> No API key is set on the server, so replies come from a basic rule-based helper.</p>
      )}
      <div className="card flex h-[62vh] min-h-[420px] flex-col !p-0">
        <div ref={box} className="flex-1 space-y-3 overflow-y-auto p-4" aria-live="polite">
          {messages.length === 0 && (
            <div className="grid h-full place-content-center text-center">
              <Bot size={44} className="mx-auto text-forest-700" />
              <p className="mt-2 font-bold text-forest-900">Ask me about the air around you</p>
              <p className="text-sm text-slate-500">General information only, not medical advice.</p>
            </div>
          )}
          {messages.map((m, i) => (
            <div key={i} className={`fade-up flex ${m.role === 'user' ? 'justify-end' : 'justify-start'}`}>
              <div className={`max-w-[85%] rounded-2xl px-4 py-2.5 text-sm ${m.role === 'user' ? 'bg-forest-900 text-white' : 'bg-leaf-100'}`}>
                <p className="whitespace-pre-wrap break-words">{m.content}</p>
                {m.mode && (
                  <p className="mt-2 flex items-center gap-1 text-[11px] text-slate-600">
                    <Sparkles size={12} />{m.mode === 'ai' ? 'AI-generated, may contain errors' : `Rule-based reply, not AI. ${m.notice}`}{!m.live && ' · No live data used'}
                  </p>
                )}
              </div>
            </div>
          ))}
          {busy && <p role="status" className="inline-block animate-pulse rounded-2xl bg-leaf-100 px-4 py-2.5 text-sm">Thinking…</p>}
          {error && <ErrorBox message={error} onRetry={() => send(messages)} />}
        </div>
        <div className="border-t border-emerald-100 p-3">
          <div className="mb-2 flex gap-2 overflow-x-auto pb-1">
            {SUGGESTIONS.map((s) => <button key={s} className="chip shrink-0" disabled={busy} onClick={() => ask(s)}>{s}</button>)}
          </div>
          <form onSubmit={(e) => { e.preventDefault(); ask(input) }} className="flex gap-2">
            <input className="input" value={input} maxLength={1000} onChange={(e) => setInput(e.target.value)} placeholder="Type your question…" aria-label="Your question" />
            <button className="btn btn-primary" disabled={busy || !input.trim()} aria-label="Send"><Send size={18} /></button>
          </form>
          <p className="mt-1.5 text-[11px] text-slate-500">When AI is on, your messages are sent to the AI provider. Don’t include private information.</p>
        </div>
      </div>
    </div>
  )
}
