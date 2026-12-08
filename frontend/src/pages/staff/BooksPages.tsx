import { Archive, ArchiveRestore, Download, Pencil, Plus, QrCode, Trash2, Upload, X } from 'lucide-react'
import { QRCodeSVG } from 'qrcode.react'
import { useCallback, useEffect, useState, type FormEvent } from 'react'
import { Link, useNavigate, useParams } from 'react-router'
import { BookCover } from '../../components/BookCover'
import { Button, ButtonLink, IconButton } from '../../components/ui/Button'
import { Combobox } from '../../components/ui/Combobox'
import { Card, DescriptionList, PageHeader } from '../../components/ui/Card'
import { Alert, Badge, ErrorState, PageSkeleton } from '../../components/ui/Feedback'
import { FilterSelect, Input, SearchInput, Select, Textarea } from '../../components/ui/Form'
import { Modal, useConfirm } from '../../components/ui/Modal'
import { DataTable, Pagination } from '../../components/ui/Table'
import { ApiError, api, download, query } from '../../lib/api'
import { authorsOf, conditionLabel, copyStatus, formatDate, loanStatus, reservationStatus } from '../../lib/format'
import { useApi, useDebounce, useDocumentTitle } from '../../lib/hooks'
import { IMAGE_PRESETS, prepareImage } from '../../lib/images'
import { useToast } from '../../lib/toast'
import type { Author, Book, BookCopy, Category, Loan, Paginated, Publisher, Reservation } from '../../lib/types'
import { useBase, useIsAdmin } from './common'

export function BooksPage() {
  useDocumentTitle('Livres')
  const base = useBase()
  const isAdmin = useIsAdmin()
  const toast = useToast()
  const [search, setSearch] = useState('')
  const debounced = useDebounce(search)
  const [category, setCategory] = useState('')
  const [archived, setArchived] = useState('')
  const [sort, setSort] = useState('title')
  const [page, setPage] = useState(1)
  const [importing, setImporting] = useState(false)
  const filters = { q: debounced, category, archived, sort }
  const { data, loading, error, reload } = useApi<Paginated<Book>>(`/staff/books${query({ ...filters, page })}`)
  const categories = useApi<Category[]>('/categories').data

  const exportCsv = () => download(`/staff/books/export${query(filters)}`, 'catalogue.csv').catch(toast.error)

  return (
    <div>
      <PageHeader title="Livres" description={data ? `${data.total} livre(s)` : undefined} actions={<>
        <Button variant="secondary" icon={<Download className="size-4" />} onClick={exportCsv}>Exporter CSV</Button>
        {isAdmin && <Button variant="secondary" icon={<Upload className="size-4" />} onClick={() => setImporting(true)}>Importer CSV</Button>}
        {isAdmin && <ButtonLink to="/admin/livres/nouveau" icon={<Plus className="size-4" />}>Ajouter un livre</ButtonLink>}
      </>} />
      <div className="mb-4 flex flex-wrap gap-2">
        <SearchInput value={search} onChange={(v) => { setSearch(v); setPage(1) }} placeholder="Titre, auteur, ISBN" className="max-w-xs" />
        <FilterSelect label="Catégorie" value={category} onChange={(v) => { setCategory(v); setPage(1) }}>
          <option value="">Toutes les catégories</option>
          {categories?.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
        </FilterSelect>
        <FilterSelect label="Archivage" value={archived} onChange={(v) => { setArchived(v); setPage(1) }}>
          <option value="">Livres actifs</option><option value="oui">Archivés</option><option value="tous">Tous</option>
        </FilterSelect>
        <FilterSelect label="Trier" value={sort} onChange={setSort}>
          <option value="title">Titre</option><option value="recent">Ajout récent</option><option value="popular">Popularité</option><option value="year">Publication</option>
        </FilterSelect>
      </div>
      <DataTable
        rowKey={(b) => b.id}
        rows={data?.data}
        loading={loading}
        error={error?.message}
        onRetry={reload}
        caption="Liste des livres"
        empty={{ title: 'Aucun livre trouvé' }}
        columns={[
          { header: 'Livre', cell: (b) => (
            <Link to={`${base}/livres/${b.id}`} className="flex items-center gap-3">
              <div className="w-9 shrink-0"><BookCover book={b} /></div>
              <div className="min-w-0"><p className="font-medium hover:underline">{b.title}</p><p className="text-xs text-ink-3">{authorsOf(b)}</p></div>
            </Link>
          ) },
          { header: 'ISBN', cell: (b) => <span className="font-mono text-xs">{b.isbn}</span>, hideOnMobile: true },
          { header: 'Catégorie', cell: (b) => b.category?.name, hideOnMobile: true },
          { header: 'Exemplaires', cell: (b) => <span><span className={b.available_copies_count ? 'font-medium text-emerald-700 dark:text-emerald-400' : 'text-ink-3'}>{b.available_copies_count}</span> / {b.copies_count} dispo.</span> },
          { header: 'Statut', cell: (b) => b.is_archived ? <Badge>Archivé</Badge> : <Badge tone="success">Actif</Badge> },
        ]}
      />
      <Pagination page={data} onChange={setPage} />
      {importing && <ImportModal onClose={() => setImporting(false)} onDone={() => { setImporting(false); reload() }} />}
    </div>
  )
}

function ImportModal({ onClose, onDone }: { onClose: () => void; onDone: () => void }) {
  const toast = useToast()
  const [file, setFile] = useState<File | null>(null)
  const [result, setResult] = useState<{ message: string; skipped: string[] } | null>(null)
  const [busy, setBusy] = useState(false)

  const submit = async () => {
    if (!file) return
    setBusy(true)
    const data = new FormData()
    data.append('file', file)
    try {
      const res = await api.post<{ message: string; skipped: string[] }>('/admin/books/import', data)
      setResult(res)
      toast.success(res.message)
    } catch (e) { toast.error(e) } finally { setBusy(false) }
  }

  return (
    <Modal open onClose={result ? onDone : onClose} title="Importer des livres (CSV)" footer={result ? <Button onClick={onDone}>Fermer</Button> : <><Button variant="secondary" onClick={onClose}>Annuler</Button><Button onClick={submit} loading={busy} disabled={!file}>Importer</Button></>}>
      {result ? (
        <div className="space-y-3">
          <Alert tone="success">{result.message}</Alert>
          {result.skipped.length > 0 && <ul className="max-h-48 list-disc overflow-y-auto pl-5 text-sm text-ink-2">{result.skipped.map((s) => <li key={s}>{s}</li>)}</ul>}
        </div>
      ) : (
        <div className="space-y-3 text-sm text-ink-2">
          <p>Même format que l'export : séparateur « ; », colonnes <code className="rounded bg-surface-3 px-1">isbn;titre;auteurs;categorie</code> obligatoires (plusieurs auteurs séparés par « | »), et facultativement <code className="rounded bg-surface-3 px-1">editeur;date_publication;langue;pages;emplacement;description</code>.</p>
          <p>Les ISBN déjà présents sont ignorés. Les auteurs, catégories et éditeurs inconnus sont créés.</p>
          <input type="file" accept=".csv,text/csv" onChange={(e) => setFile(e.target.files?.[0] ?? null)} className="block w-full text-sm file:mr-3 file:rounded-lg file:border-0 file:bg-brand-600 file:px-4 file:py-2 file:text-white" aria-label="Fichier CSV" />
        </div>
      )}
    </Modal>
  )
}

interface BookDetail { book: Book; copies: BookCopy[]; loans: Loan[]; reservations: Reservation[] }

export function BookDetailPage() {
  const { id } = useParams()
  const base = useBase()
  const isAdmin = useIsAdmin()
  const toast = useToast()
  const confirm = useConfirm()
  const navigate = useNavigate()
  const { data, loading, error, reload } = useApi<BookDetail>(`/staff/books/${id}`)
  const [adding, setAdding] = useState(false)
  const [editingCopy, setEditingCopy] = useState<BookCopy | null>(null)
  const [labelCopy, setLabelCopy] = useState<BookCopy | null>(null)
  useDocumentTitle(data?.book.title ?? 'Livre')

  if (loading && !data) return <PageSkeleton />
  if (error || !data) return <ErrorState message={error?.message ?? 'Erreur'} onRetry={reload} />
  const { book } = data

  const toggleArchive = async () => {
    if (!(await confirm({ title: book.is_archived ? 'Réactiver ce livre ?' : 'Archiver ce livre ?', message: book.is_archived ? 'Il réapparaîtra dans le catalogue public.' : "Il sera retiré du catalogue public ; l'historique est conservé et les réservations en attente seront annulées." }))) return
    try {
      const res = await api.post<{ message: string }>(`/admin/books/${book.id}/toggle-archive`)
      toast.success(res.message)
      reload()
    } catch (e) { toast.error(e) }
  }
  const remove = async () => {
    if (!(await confirm({ title: 'Supprimer ce livre ?', message: 'Possible seulement si le livre n\'a aucun exemplaire. Sinon, archivez-le.', danger: true, confirmLabel: 'Supprimer' }))) return
    try {
      await api.delete(`/admin/books/${book.id}`)
      toast.success('Livre supprimé.')
      navigate(`${base}/livres`)
    } catch (e) { toast.error(e) }
  }
  const removeCopy = async (c: BookCopy) => {
    if (!(await confirm({ title: 'Supprimer cet exemplaire ?', message: `${c.inventory_number} — possible seulement s'il n'a jamais été emprunté.`, danger: true, confirmLabel: 'Supprimer' }))) return
    try {
      await api.delete(`/admin/copies/${c.id}`)
      toast.success('Exemplaire supprimé.')
      reload()
    } catch (e) { toast.error(e) }
  }

  return (
    <div>
      <PageHeader title={book.title} breadcrumbs={[{ label: 'Livres', to: `${base}/livres` }, { label: book.title }]} description={authorsOf(book)}
        actions={isAdmin ? <>
          <ButtonLink to={`/admin/livres/${book.id}/modifier`} variant="secondary" icon={<Pencil className="size-4" />}>Modifier</ButtonLink>
          <Button variant="secondary" icon={book.is_archived ? <ArchiveRestore className="size-4" /> : <Archive className="size-4" />} onClick={toggleArchive}>{book.is_archived ? 'Réactiver' : 'Archiver'}</Button>
          <Button variant="ghost" icon={<Trash2 className="size-4" />} onClick={remove}>Supprimer</Button>
        </> : undefined} />
      <div className="grid gap-6 lg:grid-cols-[180px_1fr]">
        <div className="mx-auto w-40 lg:w-full"><BookCover book={book} /></div>
        <Card>
          {book.is_archived && <div className="mb-4"><Alert tone="warning">Ce livre est archivé : il n'apparaît plus dans le catalogue public.</Alert></div>}
          <DescriptionList items={[
            { label: 'ISBN', value: <span className="font-mono">{book.isbn}</span> }, { label: 'Catégorie', value: book.category?.name },
            { label: 'Éditeur', value: book.publisher?.name ?? '—' }, { label: 'Publication', value: formatDate(book.published_at) },
            { label: 'Langue', value: book.language }, { label: 'Pages', value: book.pages ?? '—' },
            { label: 'Emplacement', value: book.shelf_location ?? '—' }, { label: 'Disponibles', value: `${book.available_copies_count} / ${data.copies.length}` },
          ]} />
          {book.description && <p className="mt-4 text-sm text-ink-2">{book.description}</p>}
        </Card>
      </div>

      <Card className="mt-6" title={`Exemplaires physiques (${data.copies.length})`} padded={false} action={isAdmin && <Button size="sm" icon={<Plus className="size-4" />} onClick={() => setAdding(true)}>Ajouter</Button>}>
        <div className="p-4">
          <DataTable rowKey={(c) => c.id} rows={data.copies} empty={{ title: 'Aucun exemplaire' }} columns={[
            { header: 'Inventaire', cell: (c) => <span className="font-mono text-xs">{c.inventory_number}</span> },
            { header: 'Code-barres', cell: (c) => <span className="font-mono text-xs">{c.barcode}</span>, hideOnMobile: true },
            { header: 'État', cell: (c) => conditionLabel[c.condition] },
            { header: 'Emplacement', cell: (c) => c.location ?? '—', hideOnMobile: true },
            { header: 'Acquis le', cell: (c) => formatDate(c.acquired_at), hideOnMobile: true },
            { header: 'Statut', cell: (c) => <div><Badge tone={copyStatus[c.status].tone}>{copyStatus[c.status].label}</Badge>{c.active_loan?.member && <p className="mt-0.5 text-xs text-ink-3">{c.active_loan.member.first_name} {c.active_loan.member.last_name}</p>}</div> },
            { header: '', className: 'text-right', cell: (c) => (
              <div className="flex justify-end">
                <IconButton label="Étiquette QR code" onClick={() => setLabelCopy(c)}><QrCode className="size-4" /></IconButton>
                {isAdmin && <IconButton label="Modifier l'exemplaire" onClick={() => setEditingCopy(c)}><Pencil className="size-4" /></IconButton>}
                {isAdmin && <IconButton label="Supprimer l'exemplaire" onClick={() => removeCopy(c)}><Trash2 className="size-4" /></IconButton>}
              </div>
            ) },
          ]} />
        </div>
      </Card>

      <div className="mt-6 grid gap-6 xl:grid-cols-2">
        <Card title="File d'attente des réservations" padded={false}>
          <div className="p-4">
            <DataTable rowKey={(r) => r.id} rows={data.reservations} empty={{ title: 'Aucune réservation en cours' }} columns={[
              { header: 'Adhérent', cell: (r) => `${r.member?.first_name} ${r.member?.last_name}` },
              { header: 'Réservé le', cell: (r) => formatDate(r.reserved_at) },
              { header: 'Statut', cell: (r) => <Badge tone={reservationStatus[r.status].tone}>{reservationStatus[r.status].label}</Badge> },
            ]} />
          </div>
        </Card>
        <Card title="Historique des emprunts" padded={false}>
          <div className="p-4">
            <DataTable rowKey={(l) => l.id} rows={data.loans} empty={{ title: 'Jamais emprunté' }} columns={[
              { header: 'Adhérent', cell: (l) => <Link to={`${base}/adherents/${l.member_id}`} className="hover:underline">{l.member?.first_name} {l.member?.last_name}</Link> },
              { header: 'Exemplaire', cell: (l) => <span className="font-mono text-xs">{l.copy?.inventory_number}</span>, hideOnMobile: true },
              { header: 'Emprunté', cell: (l) => formatDate(l.borrowed_at) },
              { header: 'Statut', cell: (l) => <Badge tone={loanStatus[l.status].tone}>{loanStatus[l.status].label}</Badge> },
            ]} />
          </div>
        </Card>
      </div>

      {adding && <AddCopiesModal book={book} onClose={() => setAdding(false)} onDone={() => { setAdding(false); reload() }} />}
      {editingCopy && <EditCopyModal copy={editingCopy} onClose={() => setEditingCopy(null)} onDone={() => { setEditingCopy(null); reload() }} />}
      <Modal open={!!labelCopy} onClose={() => setLabelCopy(null)} title="Étiquette de l'exemplaire" size="sm" footer={<Button onClick={() => window.print()}>Imprimer</Button>}>
        {labelCopy && (
          <div className="print-area mx-auto w-64 rounded-lg border border-gray-300 bg-white p-4 text-center text-gray-900">
            <QRCodeSVG value={labelCopy.barcode} size={140} className="mx-auto" />
            <p className="mt-2 font-mono text-sm font-semibold">{labelCopy.barcode}</p>
            <p className="text-xs">{labelCopy.inventory_number}</p>
            <p className="mt-1 line-clamp-2 text-xs">{book.title}</p>
          </div>
        )}
      </Modal>
    </div>
  )
}

function AddCopiesModal({ book, onClose, onDone }: { book: Book; onClose: () => void; onDone: () => void }) {
  const toast = useToast()
  const [form, setForm] = useState({ quantity: '1', condition: 'neuf', acquired_at: new Date().toISOString().slice(0, 10), location: book.shelf_location ?? '' })
  const [error, setError] = useState<ApiError | null>(null)
  const [busy, setBusy] = useState(false)
  const submit = async () => {
    setBusy(true)
    try {
      const res = await api.post<{ message: string }>(`/admin/books/${book.id}/copies`, form)
      toast.success(res.message)
      onDone()
    } catch (e) { if (e instanceof ApiError) setError(e); toast.error(e) } finally { setBusy(false) }
  }
  return (
    <Modal open onClose={onClose} title="Ajouter des exemplaires" size="sm" footer={<><Button variant="secondary" onClick={onClose}>Annuler</Button><Button onClick={submit} loading={busy}>Ajouter</Button></>}>
      <div className="space-y-4">
        <Input label="Nombre d'exemplaires" type="number" min="1" max="50" value={form.quantity} onChange={(e) => setForm({ ...form, quantity: e.target.value })} error={error?.field('quantity')} hint="Un numéro d'inventaire et un code-barres uniques sont générés pour chacun." />
        <Select label="État" value={form.condition} onChange={(e) => setForm({ ...form, condition: e.target.value })}>{Object.entries(conditionLabel).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</Select>
        <Input label="Date d'acquisition" type="date" value={form.acquired_at} onChange={(e) => setForm({ ...form, acquired_at: e.target.value })} error={error?.field('acquired_at')} />
        <Input label="Emplacement" value={form.location} onChange={(e) => setForm({ ...form, location: e.target.value })} />
      </div>
    </Modal>
  )
}

function EditCopyModal({ copy, onClose, onDone }: { copy: BookCopy; onClose: () => void; onDone: () => void }) {
  const toast = useToast()
  const locked = copy.status === 'emprunte' || copy.status === 'reserve'
  const [form, setForm] = useState({ condition: copy.condition, location: copy.location ?? '', status: copy.status })
  const [busy, setBusy] = useState(false)
  const submit = async () => {
    setBusy(true)
    try {
      const res = await api.put<{ message: string }>(`/admin/copies/${copy.id}`, form)
      toast.success(res.message)
      onDone()
    } catch (e) { toast.error(e) } finally { setBusy(false) }
  }
  return (
    <Modal open onClose={onClose} title={`Exemplaire ${copy.inventory_number}`} size="sm" footer={<><Button variant="secondary" onClick={onClose}>Annuler</Button><Button onClick={submit} loading={busy}>Enregistrer</Button></>}>
      <div className="space-y-4">
        <Select label="État" value={form.condition} onChange={(e) => setForm({ ...form, condition: e.target.value as BookCopy['condition'] })}>{Object.entries(conditionLabel).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</Select>
        <Input label="Emplacement" value={form.location} onChange={(e) => setForm({ ...form, location: e.target.value })} />
        <Select label="Statut" value={form.status} disabled={locked} onChange={(e) => setForm({ ...form, status: e.target.value as BookCopy['status'] })}
          hint={locked ? 'Statut géré automatiquement par l\'emprunt / la réservation en cours.' : undefined}>
          {locked && <option value={copy.status}>{copyStatus[copy.status].label}</option>}
          {(['disponible', 'maintenance', 'perdu', 'archive'] as const).map((s) => <option key={s} value={s}>{copyStatus[s].label}</option>)}
        </Select>
      </div>
    </Modal>
  )
}

// ----------------- Formulaire d'ajout / modification (administrateur) -----------------
export function BookFormPage() {
  const { id } = useParams()
  const editing = !!id
  useDocumentTitle(editing ? 'Modifier le livre' : 'Ajouter un livre')
  const navigate = useNavigate()
  const toast = useToast()
  const categories = useApi<Category[]>('/categories').data
  const publishers = useApi<Publisher[]>('/publishers').data
  const existing = useApi<{ book: Book }>(editing ? `/staff/books/${id}` : null)
  const [form, setForm] = useState({ title: '', isbn: '', category_id: '', publisher_id: '', published_at: '', language: 'Français', description: '', pages: '', shelf_location: '' })
  const [authors, setAuthors] = useState<Author[]>([])
  const [cover, setCover] = useState<File | null>(null)
  const [removeCover, setRemoveCover] = useState(false)
  const [duplicate, setDuplicate] = useState<{ id: number; title: string } | null>(null)
  const [error, setError] = useState<ApiError | null>(null)
  const [busy, setBusy] = useState(false)
  const authorUrl = useCallback(() => '/authors', [])

  useEffect(() => {
    const b = existing.data?.book
    if (!b) return
    setForm({
      title: b.title, isbn: b.isbn, category_id: String(b.category_id), publisher_id: b.publisher_id ? String(b.publisher_id) : '',
      published_at: b.published_at ?? '', language: b.language, description: b.description ?? '', pages: b.pages ? String(b.pages) : '', shelf_location: b.shelf_location ?? '',
    })
    setAuthors(b.authors ?? [])
  }, [existing.data])

  const set = (k: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => setForm({ ...form, [k]: e.target.value })

  // Détection des doublons dès que l'ISBN est saisi
  const checkIsbn = async () => {
    if (form.isbn.replace(/[^0-9X]/gi, '').length < 10) return setDuplicate(null)
    const res = await api.get<{ exists: boolean; book: { id: number; title: string } | null }>(`/staff/books/check-isbn${query({ isbn: form.isbn, ignore: id })}`).catch(() => null)
    setDuplicate(res?.exists ? res.book : null)
  }

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    setBusy(true)
    setError(null)
    const data = new FormData()
    Object.entries(form).forEach(([k, v]) => v !== '' && data.append(k, v))
    data.append('author_ids', authors.map((a) => a.id).join(','))
    if (cover) data.append('cover', await prepareImage(cover, IMAGE_PRESETS.cover))
    if (removeCover) data.append('remove_cover', '1')
    try {
      const res = await api.post<{ message: string; book: Book }>(editing ? `/admin/books/${id}` : '/admin/books', data)
      toast.success(res.message)
      navigate(`/admin/livres/${res.book.id}`)
    } catch (err) {
      if (err instanceof ApiError) setError(err)
      toast.error(err)
    } finally { setBusy(false) }
  }

  if (editing && existing.loading && !existing.data) return <PageSkeleton />

  return (
    <div className="max-w-4xl">
      <PageHeader title={editing ? 'Modifier le livre' : 'Ajouter un livre'} breadcrumbs={[{ label: 'Livres', to: '/admin/livres' }, { label: editing ? form.title : 'Nouveau' }]} />
      <form onSubmit={submit} noValidate>
        <Card>
          <div className="grid gap-4 sm:grid-cols-2">
            <Input label="Titre" required className="sm:col-span-2" value={form.title} onChange={set('title')} error={error?.field('title')} />
            <Input label="ISBN" required value={form.isbn} onChange={set('isbn')} onBlur={checkIsbn} error={error?.field('isbn')} hint="10 ou 13 chiffres (tirets acceptés)." />
            <Input label="Langue" required value={form.language} onChange={set('language')} error={error?.field('language')} />
            {duplicate && <div className="sm:col-span-2"><Alert tone="warning" title="ISBN déjà présent">Ce livre existe déjà : <Link to={`/admin/livres/${duplicate.id}`} className="font-medium underline">{duplicate.title}</Link>. Ajoutez plutôt des exemplaires.</Alert></div>}

            <div className="sm:col-span-2">
              <Combobox<Author> label="Auteur(s)" required value={null} onChange={(a) => a && !authors.some((x) => x.id === a.id) && setAuthors([...authors, a])}
                fetchUrl={authorUrl} getKey={(a) => a.id} getLabel={(a) => a.name} error={error?.field('author_ids')} placeholder="Rechercher un auteur à ajouter…" />
              <div className="mt-2 flex flex-wrap gap-2">
                {authors.map((a) => (
                  <span key={a.id} className="inline-flex items-center gap-1 rounded-full bg-brand-50 px-3 py-1 text-sm text-brand-800 dark:bg-brand-500/15 dark:text-brand-200">
                    {a.name}
                    <button type="button" onClick={() => setAuthors(authors.filter((x) => x.id !== a.id))} aria-label={`Retirer ${a.name}`}><X className="size-3.5" /></button>
                  </span>
                ))}
                <Link to="/admin/referentiels?type=auteurs" className="text-sm text-brand-600 hover:underline">Gérer les auteurs</Link>
              </div>
            </div>

            <Select label="Catégorie" required value={form.category_id} onChange={set('category_id')} error={error?.field('category_id')}>
              <option value="">Choisir…</option>
              {categories?.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
            </Select>
            <Select label="Éditeur" value={form.publisher_id} onChange={set('publisher_id')} error={error?.field('publisher_id')}>
              <option value="">Aucun</option>
              {publishers?.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
            </Select>
            <Input label="Date de publication" type="date" value={form.published_at} onChange={set('published_at')} error={error?.field('published_at')} />
            <Input label="Nombre de pages" type="number" min="1" value={form.pages} onChange={set('pages')} error={error?.field('pages')} />
            <Input label="Emplacement en rayon" value={form.shelf_location} onChange={set('shelf_location')} error={error?.field('shelf_location')} hint="Ex : ROM-03" />
            <div>
              <span className="mb-1.5 block text-sm font-medium text-ink">Couverture</span>
              <input type="file" accept="image/jpeg,image/png,image/webp" onChange={(e) => setCover(e.target.files?.[0] ?? null)} aria-label="Image de couverture"
                className="block w-full text-sm text-ink-2 file:mr-3 file:rounded-lg file:border-0 file:bg-surface-3 file:px-3 file:py-2 file:text-ink" />
              <p className="mt-1 text-xs text-ink-3">JPG, PNG ou WEBP · 3 Mo max.</p>
              {error?.field('cover') && <p className="mt-1 text-xs text-red-600">{error.field('cover')}</p>}
              {editing && existing.data?.book.cover_url && <label className="mt-1 flex items-center gap-2 text-xs text-ink-2"><input type="checkbox" checked={removeCover} onChange={(e) => setRemoveCover(e.target.checked)} /> Supprimer la couverture actuelle</label>}
            </div>
            <Textarea label="Description" className="sm:col-span-2" rows={5} value={form.description} onChange={set('description')} error={error?.field('description')} />
          </div>
        </Card>
        <div className="mt-4 flex justify-end gap-2">
          <Button variant="secondary" onClick={() => navigate(-1)}>Annuler</Button>
          <Button type="submit" loading={busy}>{editing ? 'Enregistrer' : 'Ajouter le livre'}</Button>
        </div>
      </form>
    </div>
  )
}
