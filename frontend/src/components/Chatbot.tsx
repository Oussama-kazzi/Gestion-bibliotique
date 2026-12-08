import { ArrowUp, BookCheck, CalendarCheck, Code2, MapPin, RotateCcw, Sparkles, X } from 'lucide-react'
import { useEffect, useId, useRef, useState, type FormEvent, type ReactNode } from 'react'
import { Link } from 'react-router'
import { api, ApiError } from '../lib/api'
import { useSettings } from '../lib/settings'
import { BookCover } from './BookCover'

// Assistant virtuel (site public + espace adhérent) : bouton flottant en bas à droite.
// Les réponses viennent de POST /api/chatbot, qui consulte le vrai catalogue (voir docs/CHATBOT.md).
// L'historique est gardé le temps de la session de l'onglet (sessionStorage), jamais sur le serveur.

type ChatBook = {
  id: number
  title: string
  isbn: string
  authors: string[]
  category: string | null
  available_copies: number
  total_copies: number
  shelf_location: string | null
  cover_url: string | null
}

type Message = { role: 'user' | 'assistant'; content: string; books?: ChatBook[]; mode?: 'ia' | 'hors_ligne'; error?: boolean }

type ChatResponse = { reply: string; books: ChatBook[]; mode: 'ia' | 'hors_ligne' }

const STORAGE_KEY = 'chatbot-conversation'

const SUGGESTIONS = [
  { text: "L'Étranger est-il disponible ?", icon: BookCheck },
  { text: 'Livres de programmation disponibles', icon: Code2 },
  { text: 'Comment réserver un livre ?', icon: CalendarCheck },
]

function loadConversation(): Message[] {
  try {
    const saved = JSON.parse(sessionStorage.getItem(STORAGE_KEY) ?? '[]')
    return Array.isArray(saved) ? saved : []
  } catch {
    return []
  }
}

export function Chatbot({ bookPath = '/catalogue' }: { bookPath?: string }) {
  const { settings } = useSettings()
  const [open, setOpen] = useState(false)
  const [messages, setMessages] = useState<Message[]>(loadConversation)
  const [input, setInput] = useState('')
  const [loading, setLoading] = useState(false)
  const panelId = useId()
  const inputRef = useRef<HTMLTextAreaElement>(null)
  const scrollRef = useRef<HTMLDivElement>(null)
  const buttonRef = useRef<HTMLButtonElement>(null)

  useEffect(() => {
    try { sessionStorage.setItem(STORAGE_KEY, JSON.stringify(messages.slice(-30))) } catch { /* stockage indisponible */ }
  }, [messages])

  // Défilement vers le dernier message
  // (écran d'accueil : reste en haut pour voir la présentation)
  useEffect(() => {
    const el = scrollRef.current
    if (el) el.scrollTo({ top: messages.length ? el.scrollHeight : 0, behavior: 'smooth' })
  }, [messages, loading, open])

  // Zone de saisie qui grandit avec le texte (jusqu'à 4 lignes environ)
  useEffect(() => {
    const el = inputRef.current
    if (!el) return
    el.style.height = 'auto'
    el.style.height = `${Math.min(el.scrollHeight, 112)}px`
  }, [input, open])

  useEffect(() => {
    if (!open) return
    inputRef.current?.focus()
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') { setOpen(false); buttonRef.current?.focus() }
    }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [open])

  async function ask(text: string) {
    const message = text.trim()
    if (!message || loading) return
    setInput('')
    const history = messages.filter((m) => !m.error).slice(-10).map(({ role, content }) => ({ role, content }))
    // « ce livre » : dernier livre affiché par l'assistant
    const lastBook = [...messages].reverse().find((m) => m.books?.length)?.books?.[0]
    setMessages((list) => [...list, { role: 'user', content: message }])
    setLoading(true)
    try {
      const data = await api.post<ChatResponse>('/chatbot', { message, history, book_id: lastBook?.id ?? null })
      setMessages((list) => [...list, { role: 'assistant', content: data.reply, books: data.books, mode: data.mode }])
    } catch (e) {
      const content = e instanceof ApiError && e.status !== 0 && e.status < 500
        ? e.message
        : "Je n'arrive pas à joindre le serveur pour le moment. Réessayez dans un instant."
      setMessages((list) => [...list, { role: 'assistant', content, error: true }])
    } finally {
      setLoading(false)
      inputRef.current?.focus()
    }
  }

  function submit(e: FormEvent) {
    e.preventDefault()
    void ask(input)
  }


  return (
    <div className="no-print">
      {open && (
        <section
          id={panelId}
          role="dialog"
          aria-label="Assistant virtuel de la bibliothèque"
          className="chatbot-panel fixed inset-x-0 bottom-0 z-50 flex h-[88dvh] flex-col overflow-hidden rounded-t-[1.75rem] border border-white/70 bg-surface/80 shadow-[0_30px_80px_-20px_rgb(18_48_42/0.55)] ring-1 ring-black/5 backdrop-blur-xl dark:border-white/10 sm:inset-auto sm:bottom-20 sm:right-6 sm:h-[min(490px,calc(100dvh-9rem))] sm:w-[410px] sm:rounded-[1.75rem]"
        >
          {/* En-tête : dégradé vert profond, lueur dorée */}
          <header className="relative overflow-hidden bg-brand-900/90 px-4 py-2 text-ivory">
            <div className="relative flex items-center gap-3">
              <Sparkles aria-hidden className="size-4 shrink-0" />
              <div className="min-w-0 flex-1">
                <h2 className="truncate font-display text-[1.15rem] leading-tight">Assistant {settings.library_name}</h2>
              </div>
              {messages.length > 0 && (
                <HeaderButton label="Nouvelle conversation" onClick={() => setMessages([])}><RotateCcw className="size-4" /></HeaderButton>
              )}
              <HeaderButton label="Fermer l'assistant" onClick={() => setOpen(false)}><X className="size-[1.15rem]" /></HeaderButton>
            </div>
          </header>

          <div ref={scrollRef} className="chat-scroll min-h-0 flex-1 overflow-y-auto overscroll-contain  px-4 py-5" aria-live="polite">
            {messages.length === 0 ? (
              <Welcome name={settings.library_name} onPick={(s) => void ask(s)} />
            ) : (
              <div className="space-y-5">
                {messages.map((m, i) => (
                  <div key={i} className="chat-message-in space-y-2.5">
                    <Bubble role={m.role} error={m.error}>{m.content}</Bubble>
                    {m.books && m.books.length > 0 && (
                      <BookCards books={m.books} bookPath={bookPath} onOpen={() => setOpen(window.innerWidth >= 640)} />
                    )}
                  </div>
                ))}
                {loading && (
                  <div className="chat-message-in flex items-end gap-2" role="status" aria-label="L'assistant écrit…">
                    <Avatar />
                    <div className="flex items-center gap-1 rounded-2xl rounded-bl-md bg-surface px-4 py-3.5 shadow-sm ring-1 ring-line/50">
                      {[0, 1, 2].map((d) => (
                        <span key={d} className="chatbot-dot size-1.5 rounded-full bg-brand-600" style={{ animationDelay: `${d * 0.15}s` }} />
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Zone de saisie */}
          <form onSubmit={submit} className="border-t border-line/50 bg-surface/90 px-3 pb-3 pt-3 backdrop-blur">
            <div className="flex items-end gap-2 rounded-2xl border border-line/80 bg-paper py-1.5 pl-4 pr-1.5 shadow-inner shadow-black/[0.02] transition-all focus-within:border-brand-600/60 focus-within:ring-4 focus-within:ring-brand-600/10 dark:bg-surface-2">
              <label htmlFor={`${panelId}-input`} className="sr-only">Votre question</label>
              <textarea
                id={`${panelId}-input`}
                ref={inputRef}
                rows={1}
                value={input}
                maxLength={500}
                onChange={(e) => setInput(e.target.value)}
                onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); void ask(input) } }}
                placeholder="Posez votre question…"
                className="chat-scroll max-h-28 flex-1 resize-none self-center bg-transparent py-1.5 text-[0.95rem] text-ink placeholder:text-ink-3 focus:outline-none focus-visible:!outline-none"
              />
              <button type="submit" disabled={loading || !input.trim()} aria-label="Envoyer"
                className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-brand-600 to-brand-800 text-ivory shadow-md shadow-brand-900/20 transition-all hover:scale-105 active:scale-95 disabled:scale-100 disabled:from-ink-3/40 disabled:to-ink-3/40 disabled:shadow-none">
                <ArrowUp className="size-[1.15rem]" strokeWidth={2.4} />
              </button>
            </div>
          </form>
        </section>
      )}

      {/* Bouton flottant */}
      <div className={`fixed bottom-5 right-5 z-50 items-center gap-3 sm:bottom-7 sm:right-7 ${open ? 'hidden sm:flex' : 'flex'}`}>
        <button
          ref={buttonRef}
          type="button"
          onClick={() => setOpen(!open)}
          aria-expanded={open}
          aria-controls={panelId}
          aria-label={open ? "Fermer l'assistant" : "Ouvrir l'assistant virtuel"}
          className="chat-fab group relative flex size-12 items-center justify-center rounded-full bg-gradient-to-br from-brand-600 via-brand-700 to-brand-900 text-ivory shadow-[0_14px_30px_-8px_rgb(18_48_42/0.6)] ring-1 ring-white/20 transition-transform duration-300 ease-[var(--ease-editorial)] hover:scale-[1.06] active:scale-95"
        >
          <span className={`transition-transform duration-300 ${open ? 'rotate-90' : 'group-hover:-rotate-6'}`}>
            {open ? <X className="size-5" /> : <Sparkles className="size-5" />}
          </span>
        </button>
      </div>
    </div>
  )
}

function Avatar({ size = 'sm' }: { size?: 'sm' | 'lg' }) {
  return (
    <span
      aria-hidden
      className={`flex shrink-0 items-center justify-center bg-gradient-to-br from-accent-300 via-accent-400 to-accent-600 text-brand-900 shadow-sm ${size === 'lg' ? 'size-11 rounded-2xl ring-2 ring-white/20' : 'size-7 rounded-full'}`}
    >
      <Sparkles className={size === 'lg' ? 'size-5' : 'size-3.5'} />
    </span>
  )
}

function HeaderButton({ label, onClick, children }: { label: string; onClick: () => void; children: ReactNode }) {
  return (
    <button type="button" onClick={onClick} title={label} aria-label={label}
      className="flex size-9 items-center justify-center rounded-xl text-ivory/75 transition-colors hover:bg-white/10 hover:text-ivory">
      {children}
    </button>
  )
}

// Écran d'accueil (conversation vide) : présentation + suggestions
function Welcome({ name, onPick }: { name: string; onPick: (s: string) => void }) {
  return (
    <div className="chat-message-in">
      <div className="flex flex-col items-center px-2 pt-2 text-center">
        <p className="py-4 font-display text-lg text-ink">Je suis l'assistant de {name}.</p>
      </div>
      <p className="mb-2.5 mt-6 px-1 text-[0.7rem] font-semibold uppercase tracking-[0.14em] text-ink-3">Suggestions</p>
      <div className="grid grid-cols-2 gap-2" aria-label="Suggestions de questions">
        {SUGGESTIONS.map(({ text, icon: Icon }) => (
          <button key={text} type="button" onClick={() => onPick(text)}
            className="group flex items-start gap-2 rounded-xl bg-surface p-3 text-left text-[0.8rem] leading-snug text-ink shadow-sm ring-1 ring-line/60 transition-all hover:-translate-y-0.5 hover:shadow-md hover:ring-brand-600/40">
            <Icon className="mt-px size-4 shrink-0 text-accent-600 transition-colors group-hover:text-brand-600" aria-hidden />
            {text}
          </button>
        ))}
      </div>
    </div>
  )
}

function Bubble({ role, error, children }: { role: Message['role']; error?: boolean; children: ReactNode }) {
  if (role === 'user') {
    return (
      <p className="ml-auto w-fit max-w-[82%] whitespace-pre-line break-words rounded-2xl rounded-br-md bg-gradient-to-br from-brand-600 to-brand-800 px-4 py-2.5 text-[0.92rem] leading-relaxed text-ivory shadow-md shadow-brand-900/15">
        {children}
      </p>
    )
  }
  return (
    <div className="flex items-end gap-2">
      <Avatar />
      <div className={`w-fit max-w-[85%] whitespace-pre-line break-words rounded-2xl rounded-bl-md px-4 py-2.5 text-[0.92rem] leading-relaxed shadow-sm ring-1 ${error ? 'bg-red-50 text-red-800 ring-red-200 dark:bg-red-500/10 dark:text-red-200 dark:ring-red-500/30' : 'bg-surface text-ink ring-line/50'}`}>
        {children}
      </div>
    </div>
  )
}

function BookCards({ books, bookPath, onOpen }: { books: ChatBook[]; bookPath: string; onOpen: () => void }) {
  return (
    <ul className="grid min-w-0 gap-2 py-1" aria-label="Livres trouvés">
      {books.map((b) => (
        <li key={b.id} className="min-w-0">
          <Link
            to={`${bookPath}/${b.id}`}
            onClick={onOpen}
            className="group flex w-full items-start gap-3 rounded-2xl bg-surface p-2.5 shadow-sm ring-1 ring-line/60 transition-all hover:-translate-y-0.5 hover:shadow-lg hover:ring-brand-600/40"
          >
            <div className="h-20 w-14 shrink-0 overflow-hidden rounded-lg shadow-sm">
              <BookCover book={{ title: b.title, isbn: b.isbn, cover_url: b.cover_url }} className="h-full" />
            </div>
            <div className="flex min-w-0 flex-1 flex-col">
              <p className="line-clamp-2 text-[0.85rem] font-semibold leading-snug text-ink group-hover:text-brand-700 dark:group-hover:text-brand-200">{b.title}</p>
              <p className="mt-0.5 truncate text-xs text-ink-2">{b.authors.join(', ')}</p>
              <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1">
                <span className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[0.68rem] font-semibold ${b.available_copies > 0 ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-500/15 dark:text-emerald-300' : 'bg-amber-100 text-amber-800 dark:bg-amber-500/15 dark:text-amber-300'}`}>
                  <span className={`size-1.5 rounded-full ${b.available_copies > 0 ? 'bg-emerald-500' : 'bg-amber-500'}`} aria-hidden />
                  {b.available_copies > 0 ? `Disponible · ${b.available_copies}/${b.total_copies}` : 'Indisponible'}
                </span>
                {b.shelf_location && (
                  <p className="flex items-center gap-1 text-[0.68rem] text-ink-3"><MapPin className="size-3" aria-hidden />Rayon {b.shelf_location}</p>
                )}
              </div>
            </div>
          </Link>
        </li>
      ))}
    </ul>
  )
}
