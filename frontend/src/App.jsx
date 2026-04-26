import { useEffect, useMemo, useRef, useState } from 'react'

const API_BASE = import.meta.env.VITE_API_URL || 'http://localhost:8000'

const METRICS = [
  { label: 'Modele', value: 'llama-3.3-70b-versatile', icon: '🤖' },
  { label: 'Langue', value: 'Francais', icon: '🌐' },
  { label: 'Session', value: 'Active', icon: '⚡' },
]

const SIDEBAR_ITEMS = ['Tableau de bord', 'Historique', 'Parametres']

function formatTime() {
  return new Date().toLocaleTimeString('fr-FR', {
    hour: '2-digit',
    minute: '2-digit',
  })
}

function App() {
  const [messages, setMessages] = useState([
    {
      role: 'assistant',
      content: "Bonjour ! Je suis votre expert atmospherique. Comment puis-je vous aider avec la meteo aujourd'hui ?",
      time: formatTime(),
    },
  ])
  const [input, setInput] = useState('')
  const [isLoading, setIsLoading] = useState(false)
  const [error, setError] = useState('')
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false)
  const scrollContainerRef = useRef(null)

  const canSend = useMemo(() => input.trim().length > 0 && !isLoading, [input, isLoading])

  useEffect(() => {
    if (!scrollContainerRef.current) {
      return
    }
    scrollContainerRef.current.scrollTo({
      top: scrollContainerRef.current.scrollHeight,
      behavior: 'smooth',
    })
  }, [messages, isLoading])

  async function sendMessage(event) {
    event.preventDefault()
    if (!canSend) {
      return
    }

    setError('')
    const userMessage = { role: 'user', content: input.trim(), time: formatTime() }
    const nextMessages = [...messages, userMessage]

    setMessages(nextMessages)
    setInput('')
    setIsLoading(true)

    try {
      const payload = {
        messages: nextMessages.map((message) => ({
          role: message.role,
          content: message.content,
        })),
      }

      const response = await fetch(`${API_BASE}/api/chat`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(payload),
      })

      if (!response.ok) {
        throw new Error('La requete a echoue.')
      }

      const data = await response.json()
      setMessages((current) => [
        ...current,
        { role: 'assistant', content: data.reply || 'Je n\'ai pas de reponse pour le moment.', time: formatTime() },
      ])
    } catch (_err) {
      setError('Impossible de joindre le serveur. Verifiez que le backend FastAPI tourne.')
    } finally {
      setIsLoading(false)
    }
  }

  function resetConversation() {
    setMessages([
      {
        role: 'assistant',
        content: "Bonjour ! Je suis votre expert atmospherique. Comment puis-je vous aider avec la meteo aujourd'hui ?",
        time: formatTime(),
      },
    ])
    setInput('')
    setError('')
    setIsMobileMenuOpen(false)
  }

  return (
    <main className="min-h-screen bg-[#f9f9ff] text-[#181c23]">
      {isMobileMenuOpen && (
        <button
          type="button"
          aria-label="Fermer le menu"
          onClick={() => setIsMobileMenuOpen(false)}
          className="fixed inset-0 z-40 bg-slate-900/35 md:hidden"
        />
      )}

      <aside
        className={`fixed left-0 top-0 z-50 flex h-screen w-64 flex-col border-r border-slate-200 bg-slate-50/70 p-4 backdrop-blur-xl transition-transform duration-200 ${
          isMobileMenuOpen ? 'translate-x-0' : '-translate-x-full'
        } md:translate-x-0`}
      >
        <div className="mb-8 flex items-center gap-3 px-2">
          <div className="grid h-10 w-10 place-items-center rounded-xl bg-[#0070eb] text-white shadow-soft">
            <span className="material-symbols-outlined text-[20px]">cloudy</span>
          </div>
          <div>
            <h2 className="m-0 font-['Plus_Jakarta_Sans'] text-lg font-bold">Meteo Expert</h2>
            <p className="m-0 text-xs text-[#65676B]">Configuration</p>
          </div>
        </div>

        <nav className="flex-1 space-y-1">
          {SIDEBAR_ITEMS.map((item, index) => (
            <a
              key={item}
              href="#"
              className={`flex items-center gap-3 rounded-lg px-4 py-3 text-sm transition-all duration-200 active:scale-95 ${
                index === 0
                  ? 'bg-blue-50 font-semibold text-blue-700'
                  : 'text-slate-600 hover:bg-slate-100'
              }`}
            >
              <span className="material-symbols-outlined text-[20px]">
                {index === 0 ? 'dashboard' : index === 1 ? 'history' : 'settings'}
              </span>
              <span>{item}</span>
            </a>
          ))}
        </nav>

        <div className="space-y-4 border-t border-slate-200 pt-4">
          <button
            type="button"
            onClick={resetConversation}
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#0058bc] px-4 py-3 font-semibold text-white transition-all duration-200 hover:opacity-90 active:scale-95"
          >
            <span className="material-symbols-outlined text-[20px]">refresh</span>
            <span>Reinitialiser</span>
          </button>

          <div className="space-y-1">
            <a href="#" className="flex items-center gap-3 px-4 py-2 text-xs text-slate-500 transition-colors hover:text-slate-700">
              <span className="material-symbols-outlined text-[18px]">help</span>
              Aide
            </a>
            <a href="#" className="flex items-center gap-3 px-4 py-2 text-xs text-slate-500 transition-colors hover:text-red-600">
              <span className="material-symbols-outlined text-[18px]">logout</span>
              Deconnexion
            </a>
          </div>
        </div>
      </aside>

      <div className="relative flex h-screen flex-col overflow-hidden md:ml-64">
        <header className="fixed left-0 right-0 top-0 z-30 border-b border-white/30 bg-white/80 shadow-sm backdrop-blur-md md:left-64">
          <div className="flex h-16 items-center justify-between px-4 md:px-6">
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => setIsMobileMenuOpen(true)}
                className="grid h-9 w-9 place-items-center rounded-lg border border-slate-200 bg-white md:hidden"
              >
                <span className="material-symbols-outlined text-[20px]">menu</span>
              </button>
              <span className="font-['Plus_Jakarta_Sans'] text-xl font-bold">Meteo AI</span>
            </div>

            <div className="flex items-center gap-4">
              <div className="hidden items-center gap-6 pr-4 md:flex">
                <a href="#" className="text-sm font-semibold text-blue-600">Conversation</a>
                <a href="#" className="text-sm text-slate-500 transition-colors hover:text-blue-500">Previsions</a>
                <a href="#" className="text-sm text-slate-500 transition-colors hover:text-blue-500">Alertes</a>
              </div>
              <div className="flex items-center gap-2 text-slate-500">
                <span className="material-symbols-outlined cursor-pointer rounded-full p-1 transition-colors hover:text-blue-500">settings</span>
                <span className="material-symbols-outlined cursor-pointer rounded-full p-1 transition-colors hover:text-blue-500">account_circle</span>
              </div>
            </div>
          </div>
        </header>

        <main ref={scrollContainerRef} className="flex-1 overflow-y-auto px-4 pb-32 pt-24 md:px-6">
          <section className="mx-auto mb-12 w-full max-w-[800px] text-center">
            <div className="mx-auto mb-6 grid h-16 w-16 place-items-center rounded-2xl bg-gradient-to-br from-[#0070eb] to-blue-400 text-white shadow-lg">
              <span className="material-symbols-outlined text-[34px]">wb_sunny</span>
            </div>
            <h1 className="m-0 font-['Plus_Jakarta_Sans'] text-[2rem] font-bold leading-[1.2] text-[#1A1C1E]">
              Meteo IA: Votre Expert Atmospherique
            </h1>
            <p className="mt-2 text-[1.5rem] leading-[1.3] text-[#65676B] max-md:text-lg">
              Precision meteorologique augmentee par l'intelligence.
            </p>
          </section>

          <section className="mx-auto mb-12 grid w-full max-w-[800px] grid-cols-1 gap-4 md:grid-cols-3">
            {METRICS.map((metric, index) => (
              <div key={metric.label} className="flex items-center gap-3 rounded-xl border border-white/60 bg-[#f1f3fe] p-4 shadow-sm">
                <div className="rounded-lg bg-blue-100 p-2 text-[#0058bc]">
                  <span className="material-symbols-outlined text-[20px]">
                    {index === 0 ? 'smart_toy' : index === 1 ? 'language' : 'bolt'}
                  </span>
                </div>
                <div>
                  <p className="m-0 text-xs text-[#65676B]">{metric.label}</p>
                  <p className="m-0 text-xl font-semibold max-md:text-lg">{metric.value}</p>
                </div>
              </div>
            ))}
          </section>

          <section className="mx-auto flex w-full max-w-[800px] flex-col gap-6">
            {messages.map((message, index) => {
              const isUser = message.role === 'user'
              return (
                <div
                  key={`${message.time}-${index}`}
                  className={`flex max-w-[85%] items-start gap-4 ${
                    isUser ? 'self-end flex-row-reverse' : 'self-start'
                  }`}
                >
                  <div className={`grid h-10 w-10 shrink-0 place-items-center rounded-full border border-slate-100 shadow-sm ${isUser ? 'bg-blue-100' : 'bg-white'}`}>
                    <span className="text-sm">{isUser ? '🧑' : '🌦️'}</span>
                  </div>

                  <div
                    className={`rounded-2xl p-4 shadow-sm ${
                      isUser
                        ? 'rounded-br-none bg-[#0058bc] text-white'
                        : 'rounded-bl-none border border-slate-100 bg-white text-[#1A1C1E]'
                    }`}
                  >
                    <p className="m-0 whitespace-pre-wrap text-base leading-[1.5]">{message.content}</p>
                    <span className={`mt-2 block text-[11px] ${isUser ? 'text-blue-100' : 'text-[#65676B]'}`}>
                      Aujourd'hui, {message.time}
                    </span>
                  </div>
                </div>
              )
            })}

            {isLoading && (
              <div className="flex max-w-[85%] items-start gap-4 self-start">
                <div className="grid h-10 w-10 shrink-0 place-items-center rounded-full border border-slate-100 bg-white shadow-sm">
                  <span className="text-sm">🌦️</span>
                </div>
                <div className="rounded-2xl rounded-bl-none border border-slate-100 bg-white p-4 shadow-sm">
                  <p className="m-0 text-base text-[#65676B]">L'assistant analyse les previsions...</p>
                </div>
              </div>
            )}

            {error && (
              <div className="rounded-xl border border-amber-300 bg-amber-50 px-4 py-3 text-sm text-amber-800">
                {error}
              </div>
            )}
          </section>

          <div className="mx-auto mt-10 w-full max-w-[800px] pb-8 text-center text-xs text-slate-400">
            <p className="m-0">© 2024 Meteo AI - Precision Atmospherique</p>
          </div>
        </main>

        <footer className="pointer-events-none fixed bottom-0 left-0 right-0 z-30 p-4 md:left-64 md:p-6">
          <form
            onSubmit={sendMessage}
            className="pointer-events-auto mx-auto flex w-full max-w-[800px] items-center gap-3 rounded-2xl border border-white/70 bg-white/70 p-2 shadow-lg backdrop-blur-xl"
          >
            <button type="button" className="p-2 text-[#65676B] transition-colors hover:text-[#0058bc]">
              <span className="material-symbols-outlined">add_circle</span>
            </button>
            <input
              value={input}
              onChange={(event) => setInput(event.target.value)}
              placeholder="Posez une question sur le temps qu'il fait..."
              className="h-11 flex-1 rounded-xl border-0 bg-slate-100/60 px-4 text-base outline-none ring-2 ring-transparent placeholder:text-[#65676B]/70 focus:ring-[#0058bc]/20"
            />
            <button
              type="submit"
              disabled={!canSend}
              className="grid h-11 w-11 place-items-center rounded-xl bg-[#0058bc] text-white shadow-sm transition-all hover:opacity-90 active:scale-95 disabled:cursor-not-allowed disabled:opacity-50"
            >
              <span className="material-symbols-outlined text-[20px]">send</span>
            </button>
          </form>
        </footer>
      </div>
    </main>
  )
}

export default App
