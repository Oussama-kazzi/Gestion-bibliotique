import { Pencil, Plus, Trash2, Upload } from 'lucide-react'
import { useEffect, useState, type FormEvent } from 'react'
import { Link, useSearchParams } from 'react-router'
import { Button, IconButton } from '../../components/ui/Button'
import { Card, PageHeader, StatCard } from '../../components/ui/Card'
import { Badge, ErrorState, PageSkeleton } from '../../components/ui/Feedback'
import { Checkbox, FilterSelect, Input, SearchInput, Select, Textarea } from '../../components/ui/Form'
import { Modal, useConfirm } from '../../components/ui/Modal'
import { DataTable, Pagination } from '../../components/ui/Table'
import { Tabs } from '../../components/ui/Tabs'
import { ApiError, api, query } from '../../lib/api'
import { useAuth } from '../../lib/auth'
import { formatDate, formatDateTime, formatMoney } from '../../lib/format'
import { useApi, useDebounce, useDocumentTitle } from '../../lib/hooks'
import { IMAGE_PRESETS, prepareImage } from '../../lib/images'
import { useSettings } from '../../lib/settings'
import { useToast } from '../../lib/toast'
import type { Paginated, User } from '../../lib/types'

// ----------------- Auteurs / Catégories / Éditeurs : une page, trois onglets -----------------
type RefType = 'authors' | 'categories' | 'publishers'
// Onglet dans l'adresse (?type=auteurs) -> type attendu par l'API
const REF_TABS = [
  { key: 'auteurs', type: 'authors', label: 'Auteurs' },
  { key: 'categories', type: 'categories', label: 'Catégories' },
  { key: 'editeurs', type: 'publishers', label: 'Éditeurs' },
] as const
interface RefItem { id: number; name: string; books_count: number; biography?: string | null; description?: string | null; country?: string | null }
const REF: Record<RefType, { title: string; singular: string; extra: { key: 'biography' | 'description' | 'country'; label: string; long?: boolean } }> = {
  authors: { title: 'Auteurs', singular: 'un auteur', extra: { key: 'biography', label: 'Biographie', long: true } },
  categories: { title: 'Catégories', singular: 'une catégorie', extra: { key: 'description', label: 'Description' } },
  publishers: { title: 'Éditeurs', singular: 'un éditeur', extra: { key: 'country', label: 'Pays' } },
}

export function ReferencesPage() {
  const [params] = useSearchParams()
  const tab = REF_TABS.find((t) => t.key === params.get('type')) ?? REF_TABS[0]
  const type: RefType = tab.type
  const cfg = REF[type]
  useDocumentTitle('Auteurs et catégories')
  const toast = useToast()
  const confirm = useConfirm()
  const [search, setSearch] = useState('')
  const debounced = useDebounce(search)
  const [page, setPage] = useState(1)
  const [editing, setEditing] = useState<RefItem | 'new' | null>(null)
  const { data, loading, error, reload } = useApi<Paginated<RefItem>>(`/admin/references/${type}${query({ q: debounced, page })}`)
  useEffect(() => { setPage(1); setSearch('') }, [type])

  const remove = async (item: RefItem) => {
    if (!(await confirm({ title: `Supprimer « ${item.name} » ?`, message: 'Impossible si des livres y sont rattachés.', danger: true, confirmLabel: 'Supprimer' }))) return
    try {
      await api.delete(`/admin/references/${type}/${item.id}`)
      toast.success('Supprimé.')
      reload()
    } catch (e) { toast.error(e) }
  }

  return (
    <div>
      <PageHeader title="Auteurs et catégories" description="Listes utilisées pour décrire les livres du catalogue." actions={<Button icon={<Plus className="size-4" />} onClick={() => setEditing('new')}>Ajouter {cfg.singular}</Button>} />
      <Tabs label="Type de liste" value={tab.key} items={REF_TABS.map((t) => ({ key: t.key, label: t.label, to: `/admin/referentiels?type=${t.key}` }))} />
      <SearchInput value={search} onChange={(v) => { setSearch(v); setPage(1) }} placeholder="Rechercher" className="mb-4 max-w-xs" />
      <DataTable rowKey={(i) => i.id} rows={data?.data} loading={loading} error={error?.message} onRetry={reload} columns={[
        { header: 'Nom', cell: (i) => <span className="font-medium">{i.name}</span> },
        { header: cfg.extra.label, cell: (i) => <span className="line-clamp-1 text-ink-2">{i[cfg.extra.key] ?? '—'}</span>, hideOnMobile: true },
        { header: 'Livres', cell: (i) => i.books_count, className: 'text-center' },
        { header: '', className: 'text-right', cell: (i) => (
          <div className="flex justify-end">
            <IconButton label="Modifier" onClick={() => setEditing(i)}><Pencil className="size-4" /></IconButton>
            <IconButton label="Supprimer" onClick={() => remove(i)} disabled={i.books_count > 0}><Trash2 className="size-4" /></IconButton>
          </div>
        ) },
      ]} />
      <Pagination page={data} onChange={setPage} />
      {editing && <RefModal type={type} item={editing === 'new' ? null : editing} onClose={() => setEditing(null)} onDone={() => { setEditing(null); reload() }} />}
    </div>
  )
}

function RefModal({ type, item, onClose, onDone }: { type: RefType; item: RefItem | null; onClose: () => void; onDone: () => void }) {
  const cfg = REF[type]
  const toast = useToast()
  const [name, setName] = useState(item?.name ?? '')
  const [extra, setExtra] = useState(item?.[cfg.extra.key] ?? '')
  const [error, setError] = useState<ApiError | null>(null)
  const [busy, setBusy] = useState(false)
  const submit = async () => {
    setBusy(true)
    try {
      const body = { name, [cfg.extra.key]: extra || null }
      const res = item ? await api.put<{ message: string }>(`/admin/references/${type}/${item.id}`, body) : await api.post<{ message: string }>(`/admin/references/${type}`, body)
      toast.success(res.message)
      onDone()
    } catch (e) { if (e instanceof ApiError) setError(e); toast.error(e) } finally { setBusy(false) }
  }
  return (
    <Modal open onClose={onClose} title={item ? `Modifier « ${item.name} »` : `Ajouter ${cfg.singular}`} size="sm" footer={<><Button variant="secondary" onClick={onClose}>Annuler</Button><Button onClick={submit} loading={busy}>Enregistrer</Button></>}>
      <div className="space-y-4">
        <Input label="Nom" required value={name} onChange={(e) => setName(e.target.value)} error={error?.field('name')} />
        {cfg.extra.long ? <Textarea label={cfg.extra.label} value={extra} onChange={(e) => setExtra(e.target.value)} /> : <Input label={cfg.extra.label} value={extra} onChange={(e) => setExtra(e.target.value)} />}
      </div>
    </Modal>
  )
}

// ----------------- Abonnements -----------------
interface SubRow { id: number; type: string; starts_at: string; ends_at: string; amount: string; created_at: string; member: { id: number; first_name: string; last_name: string; membership_number: string }; creator?: { name: string } | null }

// Affiché comme onglet « Abonnements » de la page Adhérents (administrateur)
export function SubscriptionsPanel() {
  const [search, setSearch] = useState('')
  const debounced = useDebounce(search)
  const [type, setType] = useState('')
  const [page, setPage] = useState(1)
  const { data, loading, error, reload } = useApi<{ page: Paginated<SubRow>; summary: { expiring_soon: number; expired: number; revenue_year: number } }>(`/admin/subscriptions${query({ q: debounced, type, page })}`)
  return (
    <div>
      <p className="mb-4 text-sm text-ink-2">Historique des inscriptions et renouvellements. Le renouvellement se fait depuis la fiche de l'adhérent.</p>
      {data && (
        <div className="mb-6 grid gap-4 sm:grid-cols-3">
          <StatCard label="Expirent dans 30 jours" value={data.summary.expiring_soon} tone="warning" icon={<span className="text-xs font-bold">30 j</span>} to="/admin/adherents?sort=expiration" />
          <StatCard label="Adhésions expirées" value={data.summary.expired} tone="danger" icon={<span className="text-xs font-bold">!</span>} />
          <StatCard label="Recettes de l'année" value={formatMoney(data.summary.revenue_year)} tone="success" icon={<span className="text-xs font-bold">MAD</span>} />
        </div>
      )}
      <div className="mb-4 flex flex-wrap gap-2">
        <SearchInput value={search} onChange={(v) => { setSearch(v); setPage(1) }} placeholder="Rechercher un adhérent" className="max-w-xs" />
        <FilterSelect label="Type" value={type} onChange={(v) => { setType(v); setPage(1) }}><option value="">Tous</option><option value="inscription">Inscriptions</option><option value="renouvellement">Renouvellements</option></FilterSelect>
      </div>
      <DataTable rowKey={(s) => s.id} rows={data?.page.data} loading={loading} error={error?.message} onRetry={reload} columns={[
        { header: 'Adhérent', cell: (s) => <Link to={`/admin/adherents/${s.member.id}`} className="font-medium hover:underline">{s.member.first_name} {s.member.last_name}</Link> },
        { header: 'Type', cell: (s) => <Badge tone={s.type === 'inscription' ? 'brand' : 'success'}>{s.type === 'inscription' ? 'Inscription' : 'Renouvellement'}</Badge> },
        { header: 'Période', cell: (s) => `${formatDate(s.starts_at)} → ${formatDate(s.ends_at)}` },
        { header: 'Montant', cell: (s) => formatMoney(s.amount) },
        { header: 'Enregistré par', cell: (s) => s.creator?.name ?? 'En ligne', hideOnMobile: true },
      ]} />
      <Pagination page={data?.page} onChange={setPage} />
    </div>
  )
}

// ----------------- Personnel -----------------
interface StaffUser extends Omit<User, 'role' | 'role_label'> { is_active: boolean; last_login_at: string | null; role: { name: string; label: string } }

export function StaffPage() {
  useDocumentTitle('Personnel')
  const [search, setSearch] = useState('')
  const debounced = useDebounce(search)
  const [editing, setEditing] = useState<StaffUser | 'new' | null>(null)
  const { data, loading, error, reload } = useApi<Paginated<StaffUser>>(`/admin/staff${query({ q: debounced })}`)
  return (
    <div>
      <PageHeader title="Personnel" description="Comptes des bibliothécaires et administrateurs." actions={<Button icon={<Plus className="size-4" />} onClick={() => setEditing('new')}>Nouveau compte</Button>} />
      <SearchInput value={search} onChange={setSearch} placeholder="Nom ou e-mail" className="mb-4 max-w-xs" />
      <DataTable rowKey={(u) => u.id} rows={data?.data} loading={loading} error={error?.message} onRetry={reload} columns={[
        { header: 'Nom', cell: (u) => <span className="font-medium">{u.name}</span> },
        { header: 'E-mail', cell: (u) => u.email },
        { header: 'Rôle', cell: (u) => <Badge tone={u.role.name === 'admin' ? 'brand' : 'info'}>{u.role.label}</Badge> },
        { header: 'Dernière connexion', cell: (u) => formatDateTime(u.last_login_at), hideOnMobile: true },
        { header: 'Statut', cell: (u) => u.is_active ? <Badge tone="success">Actif</Badge> : <Badge>Désactivé</Badge> },
        { header: '', className: 'text-right', cell: (u) => <IconButton label="Modifier" onClick={() => setEditing(u)}><Pencil className="size-4" /></IconButton> },
      ]} />
      {editing && <StaffModal user={editing === 'new' ? null : editing} onClose={() => setEditing(null)} onDone={() => { setEditing(null); reload() }} />}
    </div>
  )
}

function StaffModal({ user, onClose, onDone }: { user: StaffUser | null; onClose: () => void; onDone: () => void }) {
  const toast = useToast()
  const [form, setForm] = useState({ name: user?.name ?? '', email: user?.email ?? '', phone: user?.phone ?? '', role: user?.role.name ?? 'bibliothecaire', is_active: user?.is_active ?? true, password: '', password_confirmation: '' })
  const [error, setError] = useState<ApiError | null>(null)
  const [busy, setBusy] = useState(false)
  const submit = async () => {
    setBusy(true)
    try {
      const res = user ? await api.put<{ message: string }>(`/admin/staff/${user.id}`, form) : await api.post<{ message: string }>('/admin/staff', form)
      toast.success(res.message)
      onDone()
    } catch (e) { if (e instanceof ApiError) setError(e); toast.error(e) } finally { setBusy(false) }
  }
  return (
    <Modal open onClose={onClose} title={user ? 'Modifier le compte' : 'Nouveau compte du personnel'} footer={<><Button variant="secondary" onClick={onClose}>Annuler</Button><Button onClick={submit} loading={busy}>Enregistrer</Button></>}>
      <div className="space-y-4">
        <Input label="Nom complet" required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} error={error?.field('name')} />
        <div className="grid gap-4 sm:grid-cols-2">
          <Input label="E-mail" type="email" required value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} error={error?.field('email')} />
          <Input label="Téléphone" value={form.phone ?? ''} onChange={(e) => setForm({ ...form, phone: e.target.value })} />
        </div>
        <Select label="Rôle" value={form.role} onChange={(e) => setForm({ ...form, role: e.target.value })}>
          <option value="bibliothecaire">Bibliothécaire</option><option value="admin">Administrateur</option>
        </Select>
        {user && <Checkbox label="Compte actif" checked={form.is_active} onChange={(e) => setForm({ ...form, is_active: e.target.checked })} />}
        <div className="grid gap-4 sm:grid-cols-2">
          <Input label={user ? 'Nouveau mot de passe (facultatif)' : 'Mot de passe'} type="password" required={!user} autoComplete="new-password" value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} error={error?.field('password')} />
          <Input label="Confirmation" type="password" autoComplete="new-password" value={form.password_confirmation} onChange={(e) => setForm({ ...form, password_confirmation: e.target.value })} />
        </div>
        {error && !Object.keys(error.errors).length && <p className="text-sm text-red-600">{error.message}</p>}
      </div>
    </Modal>
  )
}

// ----------------- Paramètres de la bibliothèque -----------------
type SettingsForm = Record<string, string | number | boolean | null>

export function LibrarySettingsPage() {
  useDocumentTitle('Paramètres de la bibliothèque')
  const toast = useToast()
  const { reload: reloadPublic } = useSettings()
  const { data, loading, error, reload } = useApi<SettingsForm>('/admin/settings')
  const [form, setForm] = useState<SettingsForm>({})
  const [errors, setErrors] = useState<ApiError | null>(null)
  const [busy, setBusy] = useState(false)
  useEffect(() => { if (data) setForm(data) }, [data])
  if (loading && !data) return <PageSkeleton />
  if (error || !data) return <ErrorState message={error?.message ?? 'Erreur'} onRetry={reload} />

  const text = (key: string, label: string, props: Record<string, unknown> = {}) => (
    <Input label={label} value={String(form[key] ?? '')} onChange={(e) => setForm({ ...form, [key]: e.target.value })} error={errors?.field(key)} {...props} />
  )
  const num = (key: string, label: string, hint?: string, step = '1') => text(key, label, { type: 'number', min: 0, step, hint })

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    setBusy(true)
    setErrors(null)
    try {
      const { logo_path: _logo, logo_url: _url, ...values } = form
      void _logo; void _url
      await api.put('/admin/settings', values)
      toast.success('Paramètres enregistrés : ils s\'appliquent immédiatement.')
      reloadPublic()
    } catch (err) { if (err instanceof ApiError) setErrors(err); toast.error(err) } finally { setBusy(false) }
  }
  const uploadLogo = async (file: File) => {
    const fd = new FormData()
    fd.append('logo', await prepareImage(file, IMAGE_PRESETS.logo))
    try {
      await api.post('/admin/settings/logo', fd)
      toast.success('Logo mis à jour.')
      reload()
      reloadPublic()
    } catch (e) { toast.error(e) }
  }

  return (
    <form onSubmit={submit} className="max-w-4xl space-y-6" noValidate>
      <PageHeader title="Paramètres de la bibliothèque" description="Ces valeurs sont enregistrées en base et utilisées par toute l'application." actions={<Button type="submit" loading={busy}>Enregistrer</Button>} />
      <Card title="Identité">
        <div className="grid gap-4 sm:grid-cols-2">
          {text('library_name', "Nom de l'application", { required: true })}
          <div>
            <span className="mb-1.5 block text-sm font-medium text-ink">Logo</span>
            <div className="flex items-center gap-3">
              {form.logo_url ? <img src={String(form.logo_url)} alt="Logo actuel" className="size-10 rounded-lg object-contain" /> : <span className="text-sm text-ink-3">Logo par défaut</span>}
              <label className="inline-flex cursor-pointer items-center gap-2 rounded-lg border border-line px-3 py-2 text-sm text-ink hover:bg-surface-3">
                <Upload className="size-4" /> Changer
                <input type="file" accept="image/png,image/jpeg,image/webp" className="sr-only" onChange={(e) => e.target.files?.[0] && uploadLogo(e.target.files[0])} />
              </label>
            </div>
          </div>
          {text('contact_email', 'E-mail de contact', { type: 'email', required: true })}
          {text('contact_phone', 'Téléphone')}
          {text('contact_address', 'Adresse', { className: 'sm:col-span-2' })}
          <Textarea label="Horaires d'ouverture" value={String(form.opening_hours ?? '')} onChange={(e) => setForm({ ...form, opening_hours: e.target.value })} />
          <Textarea label="Présentation (page « À propos »)" value={String(form.about_text ?? '')} onChange={(e) => setForm({ ...form, about_text: e.target.value })} />
        </div>
      </Card>
      <Card title="Règles de prêt">
        <div className="grid gap-4 sm:grid-cols-3">
          {num('loan_duration_days', "Durée d'emprunt (jours)")}
          {num('max_active_loans', 'Emprunts simultanés max.')}
          {num('max_extensions', 'Prolongations max. par emprunt')}
          {num('extension_days', 'Durée d\'une prolongation (jours)')}
          {num('reservation_pickup_days', 'Délai de retrait d\'une réservation (jours)')}
          {num('membership_duration_months', "Durée d'adhésion (mois)")}
        </div>
      </Card>
      <Card title="Tarifs et pénalités">
        <div className="grid gap-4 sm:grid-cols-3">
          {num('daily_penalty_rate', 'Pénalité par jour de retard', 'Appliquée aux nouveaux emprunts uniquement.', '0.5')}
          {num('max_unpaid_penalties', 'Pénalités impayées max.', 'Au-delà, les emprunts sont bloqués.', '1')}
          {num('lost_book_fee', 'Frais de livre perdu', undefined, '1')}
          {text('bank_details', 'Coordonnées bancaires pour les virements')}
          {num('membership_fee', "Prix de l'adhésion", undefined, '1')}
          {text('currency', 'Devise')}
        </div>
      </Card>
      <Card title="Notifications">
        <div className="grid items-end gap-4 sm:grid-cols-2">
          <Checkbox label="Envoyer aussi les notifications par e-mail" checked={!!form.email_notifications_enabled} onChange={(e) => setForm({ ...form, email_notifications_enabled: e.target.checked })} />
          {num('reminder_days_before_due', 'Rappel avant échéance (jours)', '0 = pas de rappel')}
        </div>
      </Card>
    </form>
  )
}

// ----------------- Journal d'activité -----------------
interface LogRow { id: number; action: string; description: string; created_at: string; ip_address: string | null; subject_type: string | null; subject_id: number | null; properties: Record<string, unknown> | null; user: { name: string; email: string } | null }

export function ActivityLogPage() {
  useDocumentTitle("Journal d'activité")
  const { user } = useAuth()
  const [search, setSearch] = useState('')
  const debounced = useDebounce(search)
  const [action, setAction] = useState('')
  const [page, setPage] = useState(1)
  const [from, setFrom] = useState('')
  const [to, setTo] = useState('')
  const { data, loading, error, reload } = useApi<Paginated<LogRow>>(`/admin/activity-logs${query({ q: debounced, action, from, to, page })}`)
  if (!user) return null
  return (
    <div>
      <PageHeader title="Journal d'activité" description="Traçabilité des opérations sensibles : connexions, emprunts, paiements, annulations, paramètres…" />
      <div className="mb-4 flex flex-wrap gap-2">
        <SearchInput value={search} onChange={(v) => { setSearch(v); setPage(1) }} placeholder="Rechercher dans les descriptions" className="max-w-xs" />
        <FilterSelect label="Catégorie" value={action} onChange={(v) => { setAction(v); setPage(1) }}>
          <option value="">Toutes</option><option value="connexion">Connexions</option><option value="emprunt">Emprunts</option><option value="reservation">Réservations</option>
          <option value="penalite">Pénalités (financier)</option><option value="adherent">Adhérents</option><option value="livre">Livres</option><option value="exemplaire">Exemplaires</option>
          <option value="parametres">Paramètres</option><option value="personnel">Personnel</option><option value="rapport">Rapports</option>
        </FilterSelect>
        <input type="date" aria-label="Du" value={from} onChange={(e) => { setFrom(e.target.value); setPage(1) }} className="h-10 rounded-lg border border-line bg-surface px-3 text-sm text-ink" />
        <input type="date" aria-label="Au" value={to} onChange={(e) => { setTo(e.target.value); setPage(1) }} className="h-10 rounded-lg border border-line bg-surface px-3 text-sm text-ink" />
      </div>
      <DataTable rowKey={(l) => l.id} rows={data?.data} loading={loading} error={error?.message} onRetry={reload} columns={[
        { header: 'Date', cell: (l) => <span className="whitespace-nowrap text-xs">{formatDateTime(l.created_at)}</span> },
        { header: 'Utilisateur', cell: (l) => l.user ? <span className="text-sm">{l.user.name}</span> : <span className="text-ink-3">Système</span> },
        { header: 'Action', cell: (l) => <code className="rounded bg-surface-3 px-1.5 py-0.5 text-xs">{l.action}</code>, hideOnMobile: true },
        { header: 'Description', cell: (l) => <span title={l.properties ? JSON.stringify(l.properties) : undefined}>{l.description}</span> },
        { header: 'IP', cell: (l) => <span className="font-mono text-xs text-ink-3">{l.ip_address ?? '—'}</span>, hideOnMobile: true },
      ]} />
      <Pagination page={data} onChange={setPage} />
    </div>
  )
}
