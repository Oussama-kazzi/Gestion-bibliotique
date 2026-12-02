import { BookOpen, CornerDownLeft, Search, User } from 'lucide-react'
import { useEffect, useMemo, useRef, useState, type ComponentType } from 'react'
import { useNavigate } from 'react-router'
import { api, query } from '../lib/api'
import { useDebounce } from '../lib/hooks'
import { gsap, MQ, useGSAP } from '../lib/motion'
import type { Book, Member, Paginated } from '../lib/types'

export interface PaletteLink { to: string; label: string; group: string; icon: ComponentType<{ className?: string }> }
interface Item { key: string; label: string; hint?: string; group: string; to: string; icon: ComponentType<{ className?: string }> }

// Palette de commandes (Ctrl + K) : aller à une page, ou chercher un livre / un adhérent (données réelles de l'API).
export function CommandPalette({ open, onClose, links, scope }: {
  open: boolean; onClose: () => void; links: PaletteLink[]; scope: 'staff' | 'member'
}) {
  const navigate = useNavigate()
  const [q, setQ] = useState('')
  const debounced = useDebounce(q, 200)
  const [books, setBooks] = useState<Book[]>([])
  const [members, setMembers] = useState<Member[]>([])
  const [active, setActive] = useState(0)
  const panel = useRef<HTMLDivElement>(null)
  const input = useRef<HTMLInputElement>(null)
  const base = scope === 'staff' ? (links.find((l) => l.to.startsWith('/admin')) ? '/admin' : '/gestion') : '/espace/catalogue'

  useEffect(() => { if (open) { setQ(''); setActive(0); setTimeout(() => input.current?.focus(), 10) } }, [open])

  useEffect(() => {
    if (!open || debounced.trim().length < 2) { setBooks([]); setMembers([]); return }
    let cancelled = false
    const term = debounced.trim()
    if (scope === 'staff') {
      api.get<Paginated<Book>>(`/staff/books${query({ q: term, per_page: 5, archived: 'tous' })}`).then((r) => !cancelled && setBooks(r.data)).catch(() => undefined)
      api.get<Paginated<Member>>(`/staff/members${query({ q: term, per_page: 5 })}`).then((r) => !cancelled && setMembers(r.data)).catch(() => undefined)
    } else {
      api.get<Paginated<Book>>(`/catalog${query({ q: term, per_page: 6 })}`).then((r) => !cancelled && setBooks(r.data)).catch(() => undefined)
    }
    return () => { cancelled = true }
  }, [debounced, open, scope])

  const items = useMemo<Item[]>(() => {
    const needle = q.trim().toLowerCase()
    const pages = links.filter((l) => !needle || l.label.toLowerCase().includes(needle)).slice(0, needle ? 6 : 10)
      .map((l) => ({ key: 'p' + l.to, label: l.label, group: 'Aller à', to: l.to, icon: l.icon }))
    const bookItems = books.map((b) => ({
      key: 'b' + b.id, label: b.title, hint: b.authors?.map((a) => a.name).join(', '), group: 'Livres',
      to: scope === 'staff' ? `${base}/livres/${b.id}` : `${base}/${b.id}`, icon: BookOpen,
    }))
    const memberItems = members.map((m) => ({ key: 'm' + m.id, label: m.full_name, hint: m.membership_number, group: 'Adhérents', to: `${base}/adherents/${m.id}`, icon: User }))
    return [...pages, ...bookItems, ...memberItems]
  }, [q, links, books, members, scope, base])

  useEffect(() => setActive(0), [items.length])

  useGSAP(() => {
    if (!open) return
    const mm = gsap.matchMedia()
    mm.add(MQ.motion, () => { gsap.from(panel.current, { y: -12, opacity: 0, scale: 0.98, duration: 0.25, ease: 'power2.out' }) })
    return () => mm.revert()
  }, { dependencies: [open] })

  if (!open) return null
  const go = (item?: Item) => { if (!item) return; onClose(); navigate(item.to) }

  const onKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'ArrowDown') { e.preventDefault(); setActive((a) => Math.min(a + 1, items.length - 1)) }
    else if (e.key === 'ArrowUp') { e.preventDefault(); setActive((a) => Math.max(a - 1, 0)) }
    else if (e.key === 'Enter') { e.preventDefault(); go(items[active]) }
    else if (e.key === 'Escape') onClose()
  }

  let lastGroup = ''
  return (
    <div className="fixed inset-0 z-[60] flex items-start justify-center px-4 pt-[12vh]" onKeyDown={onKeyDown}>
      <div className="absolute inset-0 bg-ink-black/50" onClick={onClose} aria-hidden />
      <div ref={panel} role="dialog" aria-modal="true" aria-label="Recherche rapide" className="relative w-full max-w-xl overflow-hidden rounded-xl border border-line bg-surface shadow-xl">
        <div className="flex items-center gap-3 border-b border-line px-4">
          <Search className="size-5 text-ink-3" aria-hidden />
          <input
            ref={input}
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder={scope === 'staff' ? 'Page, livre, adhérent…' : 'Page ou livre…'}
            aria-label="Rechercher"
            role="combobox"
            aria-expanded
            aria-controls="palette-list"
            aria-activedescendant={items[active] ? `palette-${items[active].key}` : undefined}
            className="h-14 flex-1 bg-transparent text-ink placeholder:text-ink-3 focus:outline-none focus-visible:outline-none"
          />
          <kbd className="rounded border border-line px-1.5 py-0.5 text-[10px] font-semibold text-ink-3">Échap</kbd>
        </div>
        <ul id="palette-list" role="listbox" className="max-h-[60vh] overflow-y-auto p-2">
          {items.length === 0 && <li className="px-3 py-8 text-center text-sm text-ink-3">Aucun résultat pour « {q} »</li>}
          {items.map((item, i) => {
            const header = item.group !== lastGroup ? item.group : null
            lastGroup = item.group
            return (
              <li key={item.key} role="presentation">
                {header && <p className="chapter-label px-3 pb-1 pt-3 text-[0.6rem] text-ink-3">{header}</p>}
                <div
                  id={`palette-${item.key}`}
                  role="option"
                  aria-selected={i === active}
                  onMouseEnter={() => setActive(i)}
                  onClick={() => go(item)}
                  className={`flex cursor-pointer items-center gap-3 rounded-lg px-3 py-2.5 text-sm ${i === active ? 'bg-brand-700 text-ivory' : 'text-ink'}`}
                >
                  <item.icon className="size-4 shrink-0 opacity-80" />
                  <span className="min-w-0 flex-1 truncate">{item.label}{item.hint && <span className={`ml-2 text-xs ${i === active ? 'text-ivory/70' : 'text-ink-3'}`}>{item.hint}</span>}</span>
                  {i === active && <CornerDownLeft className="size-4 shrink-0 opacity-70" aria-hidden />}
                </div>
              </li>
            )
          })}
        </ul>
        <p className="border-t border-line px-4 py-2 text-[11px] text-ink-3">↑ ↓ pour naviguer · Entrée pour ouvrir · Ctrl + K pour rouvrir</p>
      </div>
    </div>
  )
}
