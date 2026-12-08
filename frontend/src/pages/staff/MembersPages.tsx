import { BookMarked, Pencil, Printer, RefreshCw, ShieldOff, Trash2, UserCheck, UserPlus } from 'lucide-react'
import { useState, type FormEvent } from 'react'
import { Link, useNavigate, useParams, useSearchParams } from 'react-router'
import { MemberCard } from '../../components/MemberCard'
import { Button, ButtonLink } from '../../components/ui/Button'
import { Card, DescriptionList, PageHeader } from '../../components/ui/Card'
import { Alert, Badge, ErrorState, PageSkeleton } from '../../components/ui/Feedback'
import { FilterSelect, Input, SearchInput } from '../../components/ui/Form'
import { Modal, useConfirm } from '../../components/ui/Modal'
import { DataTable, Pagination } from '../../components/ui/Table'
import { ApiError, api, query } from '../../lib/api'
import { formatDate, formatDateTime, formatMoney, loanStatus, memberStatus, penaltyStatus, penaltyType, reservationStatus } from '../../lib/format'
import { useApi, useDebounce, useDocumentTitle } from '../../lib/hooks'
import { useToast } from '../../lib/toast'
import type { Loan, Member, Paginated, Penalty, Reservation } from '../../lib/types'
import { useBase, useIsAdmin } from './common'
import { PaymentModal } from './ReservationPenaltyPages'
import { SubscriptionsPanel } from '../admin/AdminPages'
import { useSettings } from '../../lib/settings'
import { RegistrationPanel } from './RegistrationPanel'
import { Tabs } from '../../components/ui/Tabs'

export function MembersPage() {
  useDocumentTitle('Adhérents')
  const base = useBase()
  const isAdmin = useIsAdmin()
  const navigate = useNavigate()
  const [params, setParams] = useSearchParams()
  // Administrateur : un onglet « Abonnements » (historique et recettes) dans la même page
  const view = params.get('vue') === 'demandes' ? 'demandes' : isAdmin && params.get('vue') === 'abonnements' ? 'abonnements' : 'liste'
  const [search, setSearch] = useState('')
  const debounced = useDebounce(search)
  const [status, setStatus] = useState('')
  const [sort, setSort] = useState(() => params.get('sort') ?? 'recent')
  const [page, setPage] = useState(1)
  const { data, loading, error, reload } = useApi<Paginated<Member>>(`/staff/members${query({ q: debounced, status, sort, page })}`)
  const creating = params.get('nouveau') === '1'

  return (
    <div>
      <PageHeader title="Adhérents" description={data ? `${data.total} adhérent(s)` : undefined} actions={<Button icon={<UserPlus className="size-4" />} onClick={() => setParams({ nouveau: '1' })}>Inscrire un adhérent</Button>} />
      {<Tabs label="Vue" value={view} items={[{ key: 'liste', label: 'Liste des adhérents', to: `${base}/adherents` }, { key: 'demandes', label: "Demandes d’inscription", to: `${base}/adherents?vue=demandes` }, ...(isAdmin ? [{ key: 'abonnements', label: 'Abonnements', to: `${base}/adherents?vue=abonnements` }] : [])]} />}
      {view === 'demandes' ? <RegistrationPanel /> : view === 'abonnements' ? <SubscriptionsPanel /> : <>
      <div className="mb-4 flex flex-wrap gap-2">
        <SearchInput value={search} onChange={(v) => { setSearch(v); setPage(1) }} placeholder="Nom, numéro, e-mail, téléphone" className="max-w-xs" />
        <FilterSelect label="Statut" value={status} onChange={(v) => { setStatus(v); setPage(1) }}>
          <option value="">Tous les statuts</option><option value="actif">Actifs</option><option value="expire">Expirés</option><option value="suspendu">Suspendus</option>
        </FilterSelect>
        <FilterSelect label="Trier" value={sort} onChange={setSort}>
          <option value="recent">Plus récents</option><option value="name">Nom</option><option value="expiration">Date d'expiration</option>
        </FilterSelect>
      </div>
      <DataTable
        rowKey={(m) => m.id}
        rows={data?.data}
        loading={loading}
        error={error?.message}
        onRetry={reload}
        caption="Liste des adhérents"
        empty={{ title: 'Aucun adhérent trouvé' }}
        columns={[
          { header: 'Adhérent', cell: (m) => <Link to={`${base}/adherents/${m.id}`} className="font-medium hover:underline">{m.full_name}</Link> },
          { header: 'N° adhérent', cell: (m) => <span className="font-mono text-xs">{m.membership_number}</span> },
          { header: 'Contact', cell: (m) => <div className="text-xs"><p>{m.user?.email}</p><p className="text-ink-3">{m.phone}</p></div>, hideOnMobile: true },
          { header: 'Expire le', cell: (m) => formatDate(m.expires_at) },
          { header: 'Emprunts', cell: (m) => m.open_loans_count ?? 0, className: 'text-center' },
          { header: 'Statut', cell: (m) => <Badge tone={memberStatus(m).tone}>{memberStatus(m).label}</Badge> },
        ]}
      />
      <Pagination page={data} onChange={setPage} />
      </>}
      <MemberFormModal open={creating} onClose={() => setParams({})} onSaved={(m) => { setParams({}); navigate(`${base}/adherents/${m.id}`) }} />
    </div>
  )
}

function MemberFormModal({ open, member, onClose, onSaved }: { open: boolean; member?: Member; onClose: () => void; onSaved: (m: Member) => void }) {
  const toast = useToast()
  const { settings } = useSettings()
  const [paid, setPaid] = useState(false)
  const [form, setForm] = useState({
    first_name: member?.first_name ?? '', last_name: member?.last_name ?? '', email: member?.user?.email ?? '',
    phone: member?.phone ?? '', address: member?.address ?? '',
    registered_at: member?.registered_at ?? '', expires_at: member?.expires_at ?? '',
  })
  const [error, setError] = useState<ApiError | null>(null)
  const [busy, setBusy] = useState(false)
  const set = (k: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement>) => setForm({ ...form, [k]: e.target.value })

  const submit = async (e?: FormEvent) => {
    e?.preventDefault()
    setBusy(true)
    setError(null)
    try {
      const res = member
        ? await api.put<{ message: string; member: Member }>(`/staff/members/${member.id}`, form)
        : await api.post<{ message: string; member: Member }>('/staff/members', { ...form, payment_received: paid })
      toast.success(res.message)
      onSaved(res.member)
    } catch (err) {
      if (err instanceof ApiError) setError(err)
      toast.error(err)
    } finally { setBusy(false) }
  }

  return (
    <Modal open={open} onClose={onClose} title={member ? "Modifier l'adhérent" : 'Inscrire un adhérent'} size="lg"
      footer={<><Button variant="secondary" onClick={onClose}>Annuler</Button><Button onClick={() => submit()} disabled={!member && !paid} loading={busy}>{member ? 'Enregistrer' : 'Inscrire'}</Button></>}>
      <form onSubmit={submit} className="space-y-4" noValidate>
        <div className="grid gap-4 sm:grid-cols-2">
          <Input label="Prénom" required value={form.first_name} onChange={set('first_name')} error={error?.field('first_name')} />
          <Input label="Nom" required value={form.last_name} onChange={set('last_name')} error={error?.field('last_name')} />
          <Input label="Adresse e-mail" type="email" required value={form.email} onChange={set('email')} error={error?.field('email')} />
          <Input label="Téléphone" type="tel" value={form.phone} onChange={set('phone')} error={error?.field('phone')} />
        </div>
        <Input label="Adresse" value={form.address} onChange={set('address')} error={error?.field('address')} />
        {member ? (
          <div className="grid gap-4 sm:grid-cols-2">
            <Input label="Date d'inscription" type="date" required value={form.registered_at} onChange={set('registered_at')} error={error?.field('registered_at')} />
            <Input label="Date d'expiration" type="date" required value={form.expires_at} onChange={set('expires_at')} error={error?.field('expires_at')} />
          </div>
        ) : (
          <Alert tone="info">L'adhésion commence aujourd'hui pour la durée configurée. Un e-mail est envoyé à l'adhérent pour qu'il choisisse son mot de passe.</Alert>
        )}
        {!member && <label className="block"><input type="checkbox" checked={paid} onChange={e => setPaid(e.target.checked)} /> Je confirme la réception de {formatMoney(settings.membership_fee)} en espèces et approuve l’inscription.</label>}
        <button type="submit" className="hidden" aria-hidden tabIndex={-1} />
      </form>
    </Modal>
  )
}

interface MemberDetail { member: Member & { subscriptions?: { id: number; starts_at: string; ends_at: string; amount: string; type: string; creator?: { name: string } }[] }; loans: Loan[]; reservations: Reservation[]; penalties: Penalty[]; unpaid_total: number; eligibility: string[] }

export function MemberDetailPage() {
  const { id } = useParams()
  const base = useBase()
  const isAdmin = useIsAdmin()
  const toast = useToast()
  const confirm = useConfirm()
  const navigate = useNavigate()
  const { data, loading, error, reload } = useApi<MemberDetail>(`/staff/members/${id}`)
  const [tab, setTab] = useState<'loans' | 'reservations' | 'penalties' | 'subscriptions'>('loans')
  const [editing, setEditing] = useState(false)
  const [printing, setPrinting] = useState(false)
  const [paying, setPaying] = useState<Penalty | null>(null)
  useDocumentTitle(data?.member.full_name ?? 'Adhérent')

  if (loading && !data) return <PageSkeleton />
  if (error || !data) return <ErrorState message={error?.message ?? 'Erreur'} onRetry={reload} />
  const m = data.member

  const run = async (url: string, confirmOpts: Parameters<typeof confirm>[0]) => {
    if (!(await confirm(confirmOpts))) return
    try {
      const res = await api.post<{ message: string }>(url)
      toast.success(res.message)
      reload()
    } catch (e) { toast.error(e) }
  }
  const remove = async () => {
    if (!(await confirm({ title: 'Supprimer cet adhérent ?', message: 'Possible uniquement sans historique d\'emprunts ni de pénalités.', danger: true, confirmLabel: 'Supprimer' }))) return
    try {
      await api.delete(`/admin/members/${m.id}`)
      toast.success('Adhérent supprimé.')
      navigate(`${base}/adherents`)
    } catch (e) { toast.error(e) }
  }

  const tabs = [
    { key: 'loans', label: `Emprunts (${data.loans.length})` },
    { key: 'reservations', label: `Réservations (${data.reservations.length})` },
    { key: 'penalties', label: `Pénalités (${data.penalties.length})` },
    { key: 'subscriptions', label: 'Abonnements' },
  ] as const

  return (
    <div>
      <PageHeader title={m.full_name} breadcrumbs={[{ label: 'Adhérents', to: `${base}/adherents` }, { label: m.full_name }]}
        description={<span className="flex items-center gap-2"><span className="font-mono">{m.membership_number}</span><Badge tone={memberStatus(m).tone}>{memberStatus(m).label}</Badge></span>}
        actions={<>
          {/* L'adhérent est déjà choisi dans le formulaire d'emprunt (même chemin qu'un scan de sa carte) */}
          <ButtonLink to={`${base}/emprunts/nouveau?code=${encodeURIComponent(m.membership_number)}`} icon={<BookMarked className="size-4" />}>Nouvel emprunt</ButtonLink>
          <Button variant="secondary" icon={<RefreshCw className="size-4" />} onClick={() => run(`/staff/members/${m.id}/renew`, { title: "Renouveler l'adhésion ?", message: 'Un nouvel abonnement sera enregistré à partir de la date de fin actuelle (ou d\'aujourd\'hui si elle est dépassée).', confirmLabel: 'Renouveler' })}>Renouveler</Button>
          <Button variant="secondary" icon={<Pencil className="size-4" />} onClick={() => setEditing(true)}>Modifier</Button>
          <Button variant="secondary" icon={<Printer className="size-4" />} onClick={() => setPrinting(true)}>Carte</Button>
          <Button variant="ghost" icon={m.status === 'actif' ? <ShieldOff className="size-4" /> : <UserCheck className="size-4" />}
            onClick={() => run(`/staff/members/${m.id}/toggle-status`, { title: m.status === 'actif' ? 'Suspendre le compte ?' : 'Réactiver le compte ?', message: m.status === 'actif' ? "L'adhérent ne pourra plus se connecter ni emprunter." : "L'adhérent pourra de nouveau se connecter et emprunter.", danger: m.status === 'actif' })}>
            {m.status === 'actif' ? 'Suspendre' : 'Activer'}
          </Button>
          {isAdmin && <Button variant="ghost" icon={<Trash2 className="size-4" />} onClick={remove} aria-label="Supprimer"><span className="sr-only">Supprimer</span></Button>}
        </>} />

      {data.eligibility.length > 0 && <div className="mb-6"><Alert tone="warning" title="Emprunts bloqués"><ul className="list-disc pl-4">{data.eligibility.map((p) => <li key={p}>{p}</li>)}</ul></Alert></div>}

      <div className="grid gap-6 lg:grid-cols-3">
        <Card title="Informations" className="lg:col-span-2">
          <DescriptionList items={[
            { label: 'E-mail', value: m.user?.email }, { label: 'Téléphone', value: m.phone ?? '—' },
            { label: 'Adresse', value: m.address ?? '—' }, { label: 'Inscrit le', value: formatDate(m.registered_at) },
            { label: 'Expire le', value: formatDate(m.expires_at) }, { label: 'Dernière connexion', value: formatDateTime(m.user?.last_login_at) },
          ]} />
        </Card>
        <Card title="Pénalités">
          <p className="text-3xl font-semibold tabular-nums text-ink">{formatMoney(data.unpaid_total)}</p>
          <p className="text-sm text-ink-3">reste à payer</p>
        </Card>
      </div>

      <div className="mt-6">
        <Tabs label="Dossier de l'adhérent" items={tabs} value={tab} onChange={setTab} />
        {tab === 'loans' && <DataTable rowKey={(l) => l.id} rows={data.loans} empty={{ title: 'Aucun emprunt' }} columns={[
          { header: 'Livre', cell: (l) => <span className="font-medium">{l.copy?.book?.title}</span> },
          { header: 'Emprunté', cell: (l) => formatDate(l.borrowed_at) },
          { header: 'Prévu', cell: (l) => formatDate(l.due_at) },
          { header: 'Rendu', cell: (l) => formatDate(l.returned_at) },
          { header: 'Statut', cell: (l) => <Badge tone={loanStatus[l.status].tone}>{loanStatus[l.status].label}</Badge> },
        ]} />}
        {tab === 'reservations' && <DataTable rowKey={(r) => r.id} rows={data.reservations} empty={{ title: 'Aucune réservation' }} columns={[
          { header: 'Livre', cell: (r) => r.book?.title },
          { header: 'Réservé le', cell: (r) => formatDate(r.reserved_at) },
          { header: 'Statut', cell: (r) => <Badge tone={reservationStatus[r.status].tone}>{reservationStatus[r.status].label}</Badge> },
        ]} />}
        {tab === 'penalties' && <DataTable rowKey={(p) => p.id} rows={data.penalties} empty={{ title: 'Aucune pénalité' }} columns={[
          { header: 'Motif', cell: (p) => `${penaltyType[p.type]}${p.loan?.copy?.book ? ` — ${p.loan.copy.book.title}` : ''}` },
          { header: 'Date', cell: (p) => formatDate(p.created_at) },
          { header: 'Montant', cell: (p) => formatMoney(p.amount) },
          { header: 'Reste', cell: (p) => formatMoney(p.remaining_amount) },
          { header: 'Statut', cell: (p) => <Badge tone={penaltyStatus[p.status].tone}>{penaltyStatus[p.status].label}</Badge> },
          { header: '', className: 'text-right', cell: (p) => ['impayee', 'partielle'].includes(p.status) ? <Button size="sm" onClick={() => setPaying(p)}>Encaisser</Button> : null },
        ]} />}
        {tab === 'subscriptions' && <DataTable rowKey={(s) => s.id} rows={m.subscriptions ?? []} empty={{ title: 'Aucun abonnement' }} columns={[
          { header: 'Type', cell: (s) => s.type === 'inscription' ? 'Inscription' : 'Renouvellement' },
          { header: 'Période', cell: (s) => `${formatDate(s.starts_at)} → ${formatDate(s.ends_at)}` },
          { header: 'Montant', cell: (s) => formatMoney(s.amount) },
          { header: 'Par', cell: (s) => s.creator?.name ?? 'En ligne' },
        ]} />}
      </div>

      {editing && <MemberFormModal open member={m} onClose={() => setEditing(false)} onSaved={() => { setEditing(false); reload() }} />}
      <Modal open={printing} onClose={() => setPrinting(false)} title="Carte d'adhérent" size="lg" footer={<Button icon={<Printer className="size-4" />} onClick={() => window.print()}>Imprimer</Button>}>
        <MemberCard member={m} />
      </Modal>
      {paying && <PaymentModal penalty={paying} onClose={() => setPaying(null)} onDone={() => { setPaying(null); reload() }} />}
    </div>
  )
}
