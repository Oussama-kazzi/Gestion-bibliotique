import { Ban, Check, FileText, HandCoins, Plus } from 'lucide-react'
import { useCallback, useState } from 'react'
import { Link, useParams, useSearchParams } from 'react-router'
import { Button, ButtonLink } from '../../components/ui/Button'
import { Combobox } from '../../components/ui/Combobox'
import { PageHeader, StatCard } from '../../components/ui/Card'
import { Badge, ErrorState, PageSkeleton } from '../../components/ui/Feedback'
import { FilterSelect, Input, SearchInput, Select } from '../../components/ui/Form'
import { Modal, useConfirm } from '../../components/ui/Modal'
import { DataTable, Pagination } from '../../components/ui/Table'
import { ApiError, api, query } from '../../lib/api'
import { formatDate, formatDateTime, formatMoney, paymentMethod, penaltyStatus, penaltyType, reservationStatus } from '../../lib/format'
import { useApi, useDebounce, useDocumentTitle } from '../../lib/hooks'
import { useToast } from '../../lib/toast'
import type { Book, Member, Paginated, Payment, Penalty, Reservation } from '../../lib/types'
import { Receipt, ReceiptLine, useBase, useIsAdmin } from './common'

// ----------------- Réservations -----------------
export function ReservationsPage() {
  useDocumentTitle('Réservations')
  const base = useBase()
  const toast = useToast()
  const confirm = useConfirm()
  const [params, setParams] = useSearchParams()
  const status = params.get('status') ?? 'actives'
  const [search, setSearch] = useState('')
  const debounced = useDebounce(search)
  const [page, setPage] = useState(1)
  const [creating, setCreating] = useState(false)
  const { data, loading, error, reload } = useApi<Paginated<Reservation>>(`/staff/reservations${query({ status, q: debounced, page })}`)

  const validate = async (r: Reservation) => {
    try {
      const res = await api.post<{ message: string }>(`/staff/reservations/${r.id}/confirm`)
      toast.success(res.message)
      reload()
    } catch (e) { toast.error(e) }
  }
  const cancel = async (r: Reservation) => {
    const result = await confirm({ title: 'Annuler la réservation', message: `Réservation de « ${r.book?.title} » par ${r.member?.first_name} ${r.member?.last_name}. L'adhérent sera notifié.`, confirmLabel: 'Annuler la réservation', danger: true, requireReason: "Motif de l'annulation" })
    if (!result) return
    try {
      await api.post(`/staff/reservations/${r.id}/cancel`, { reason: result.reason })
      toast.success('Réservation annulée.')
      reload()
    } catch (e) { toast.error(e) }
  }

  return (
    <div>
      <PageHeader title="Réservations" description="File d'attente chronologique. Les exemplaires sont mis de côté automatiquement au retour." actions={<Button icon={<Plus className="size-4" />} onClick={() => setCreating(true)}>Réserver pour un adhérent</Button>} />
      <div className="mb-4 flex flex-wrap gap-2">
        <SearchInput value={search} onChange={(v) => { setSearch(v); setPage(1) }} placeholder="Adhérent ou titre" className="max-w-xs" />
        <FilterSelect label="Statut" value={status} onChange={(v) => { setParams({ status: v }); setPage(1) }}>
          <option value="actives">Actives</option>
          {Object.entries(reservationStatus).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}
          <option value="">Toutes</option>
        </FilterSelect>
      </div>
      <DataTable
        rowKey={(r) => r.id}
        rows={data?.data}
        loading={loading}
        error={error?.message}
        onRetry={reload}
        empty={{ title: 'Aucune réservation' }}
        columns={[
          { header: 'Livre', cell: (r) => <Link to={`${base}/livres/${r.book_id}`} className="font-medium hover:underline">{r.book?.title}</Link> },
          { header: 'Adhérent', cell: (r) => <Link to={`${base}/adherents/${r.member_id}`} className="hover:underline">{r.member?.first_name} {r.member?.last_name}</Link> },
          { header: 'Réservé le', cell: (r) => formatDateTime(r.reserved_at), hideOnMobile: true },
          { header: 'Statut', cell: (r) => <div><Badge tone={reservationStatus[r.status].tone}>{reservationStatus[r.status].label}</Badge>
            {r.queue_position && <p className="mt-0.5 text-xs text-ink-3">Position {r.queue_position}</p>}
            {r.status === 'disponible' && <p className="mt-0.5 text-xs text-ink-3">Ex. {r.copy?.inventory_number} · avant le {formatDate(r.pickup_deadline)}</p>}</div> },
          { header: '', className: 'text-right', cell: (r) => (
            <div className="flex justify-end gap-1">
              {r.status === 'en_attente' && <Button size="sm" icon={<Check className="size-4" />} onClick={() => validate(r)}>Valider</Button>}
              {r.status === 'disponible' && <ButtonLink size="sm" variant="secondary" to={`${base}/emprunts/nouveau?code=${r.copy?.barcode ?? ''}`}>Prêter</ButtonLink>}
              {['en_attente', 'confirmee', 'disponible'].includes(r.status) && <Button size="sm" variant="ghost" icon={<Ban className="size-4" />} onClick={() => cancel(r)}>Annuler</Button>}
            </div>
          ) },
        ]}
      />
      <Pagination page={data} onChange={setPage} />
      <NewReservationModal open={creating} onClose={() => setCreating(false)} onDone={() => { setCreating(false); reload() }} />
    </div>
  )
}

function NewReservationModal({ open, onClose, onDone }: { open: boolean; onClose: () => void; onDone: () => void }) {
  const toast = useToast()
  const [member, setMember] = useState<Member | null>(null)
  const [book, setBook] = useState<Book | null>(null)
  const [busy, setBusy] = useState(false)
  const memberUrl = useCallback((s: string) => `/staff/members${query({ q: s, per_page: 8 })}`, [])
  const bookUrl = useCallback((s: string) => `/staff/books${query({ q: s, per_page: 8 })}`, [])

  const submit = async () => {
    if (!member || !book) return
    setBusy(true)
    try {
      const res = await api.post<{ message: string }>('/staff/reservations', { member_id: member.id, book_id: book.id })
      toast.success(res.message)
      setMember(null)
      setBook(null)
      onDone()
    } catch (e) { toast.error(e) } finally { setBusy(false) }
  }

  return (
    <Modal open={open} onClose={onClose} title="Nouvelle réservation" footer={<><Button variant="secondary" onClick={onClose}>Annuler</Button><Button onClick={submit} loading={busy} disabled={!member || !book}>Réserver</Button></>}>
      <div className="space-y-4">
        <Combobox<Member> label="Adhérent" required value={member} onChange={setMember} fetchUrl={memberUrl} getKey={(m) => m.id} getLabel={(m) => `${m.full_name} (${m.membership_number})`} />
        <Combobox<Book> label="Livre" required value={book} onChange={setBook} fetchUrl={bookUrl} getKey={(b) => b.id} getLabel={(b) => b.title}
          renderOption={(b) => <span className="flex justify-between gap-2"><span>{b.title}</span><span className="text-ink-3">{b.available_copies_count} dispo.</span></span>} />
        <p className="text-xs text-ink-3">Une réservation faite au guichet est validée directement.</p>
      </div>
    </Modal>
  )
}

// ----------------- Pénalités -----------------
export function PenaltiesPage() {
  useDocumentTitle('Pénalités')
  const base = useBase()
  const isAdmin = useIsAdmin()
  const toast = useToast()
  const confirm = useConfirm()
  const [status, setStatus] = useState('a_regler')
  const [search, setSearch] = useState('')
  const debounced = useDebounce(search)
  const [page, setPage] = useState(1)
  const [paying, setPaying] = useState<Penalty | null>(null)
  const { data, loading, error, reload } = useApi<{ page: Paginated<Penalty>; totals: { unpaid: number; collected: number } }>(`/staff/penalties${query({ status, q: debounced, page })}`)

  const cancel = async (p: Penalty) => {
    const result = await confirm({ title: 'Annuler la pénalité', message: `Pénalité de ${formatMoney(p.amount)} pour ${p.member?.first_name} ${p.member?.last_name}. Cette opération est enregistrée dans le journal d'audit.`, confirmLabel: 'Annuler la pénalité', danger: true, requireReason: "Motif de l'annulation (obligatoire)" })
    if (!result) return
    try {
      await api.post(`/staff/penalties/${p.id}/cancel`, { reason: result.reason })
      toast.success('Pénalité annulée.')
      reload()
    } catch (e) { toast.error(e) }
  }

  return (
    <div>
      <PageHeader title="Pénalités" description="Paiements complets ou partiels. Chaque paiement génère un reçu." />
      {data && (
        <div className="mb-6 grid gap-4 sm:grid-cols-2">
          <StatCard label="Pénalités impayées" value={formatMoney(data.totals.unpaid)} tone="danger" icon={<HandCoins className="size-5" />} />
          <StatCard label="Total encaissé" value={formatMoney(data.totals.collected)} tone="success" icon={<HandCoins className="size-5" />} />
        </div>
      )}
      <div className="mb-4 flex flex-wrap gap-2">
        <SearchInput value={search} onChange={(v) => { setSearch(v); setPage(1) }} placeholder="Rechercher un adhérent" className="max-w-xs" />
        <FilterSelect label="Statut" value={status} onChange={(v) => { setStatus(v); setPage(1) }}>
          <option value="a_regler">À régler</option>
          {Object.entries(penaltyStatus).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}
          <option value="">Toutes</option>
        </FilterSelect>
      </div>
      <DataTable
        rowKey={(p) => p.id}
        rows={data?.page.data}
        loading={loading}
        error={error?.message}
        onRetry={reload}
        empty={{ title: 'Aucune pénalité' }}
        columns={[
          { header: 'Adhérent', cell: (p) => <Link to={`${base}/adherents/${p.member_id}`} className="font-medium hover:underline">{p.member?.first_name} {p.member?.last_name}</Link> },
          { header: 'Motif', cell: (p) => <div><p>{penaltyType[p.type]}{p.days_late > 0 && ` (${p.days_late} j)`}</p><p className="text-xs text-ink-3">{p.loan?.copy?.book?.title}</p></div> },
          { header: 'Date', cell: (p) => formatDate(p.created_at), hideOnMobile: true },
          { header: 'Montant', cell: (p) => <div className="tabular-nums"><p className="font-medium">{formatMoney(p.amount)}</p>{Number(p.paid_amount) > 0 && <p className="text-xs text-ink-3">payé : {formatMoney(p.paid_amount)}</p>}</div> },
          { header: 'Statut', cell: (p) => <Badge tone={penaltyStatus[p.status].tone}>{penaltyStatus[p.status].label}</Badge> },
          { header: '', className: 'text-right', cell: (p) => (
            <div className="flex justify-end gap-1">
              {['impayee', 'partielle'].includes(p.status) && <Button size="sm" onClick={() => setPaying(p)}>Encaisser</Button>}
              {isAdmin && ['impayee', 'partielle'].includes(p.status) && <Button size="sm" variant="ghost" onClick={() => cancel(p)}>Annuler</Button>}
              {p.payments?.map((pay) => <ButtonLink key={pay.id} size="sm" variant="ghost" to={`${base}/paiements/${pay.id}`} icon={<FileText className="size-4" />}><span className="sr-only">Reçu {pay.reference}</span></ButtonLink>)}
            </div>
          ) },
        ]}
      />
      <Pagination page={data?.page} onChange={setPage} />
      {paying && <PaymentModal penalty={paying} onClose={() => setPaying(null)} onDone={() => { setPaying(null); reload() }} />}
    </div>
  )
}

export function PaymentModal({ penalty, onClose, onDone }: { penalty: Penalty; onClose: () => void; onDone: () => void }) {
  const toast = useToast()
  const base = useBase()
  const [amount, setAmount] = useState(penalty.remaining_amount)
  const [method, setMethod] = useState('especes')
  const [error, setError] = useState<ApiError | null>(null)
  const [busy, setBusy] = useState(false)
  const [payment, setPayment] = useState<Payment | null>(null)

  const submit = async () => {
    setBusy(true)
    setError(null)
    try {
      const res = await api.post<{ message: string; payment: Payment }>(`/staff/penalties/${penalty.id}/pay`, { amount, method })
      toast.success(res.message)
      setPayment(res.payment)
    } catch (e) { if (e instanceof ApiError) setError(e); toast.error(e) } finally { setBusy(false) }
  }

  return (
    <Modal open onClose={payment ? onDone : onClose} title="Encaisser une pénalité" size="sm"
      footer={payment ? <><ButtonLink variant="secondary" to={`${base}/paiements/${payment.id}`} icon={<FileText className="size-4" />}>Voir le reçu</ButtonLink><Button onClick={onDone}>Terminer</Button></>
        : <><Button variant="secondary" onClick={onClose}>Annuler</Button><Button onClick={submit} loading={busy}>Enregistrer le paiement</Button></>}>
      {payment ? <p className="text-sm text-ink-2">Paiement de {formatMoney(payment.amount)} enregistré (réf. {payment.reference}).</p> : (
        <div className="space-y-4">
          <p className="text-sm text-ink-2">Reste à payer : <span className="font-semibold text-ink">{formatMoney(penalty.remaining_amount)}</span></p>
          <Input label="Montant (MAD)" type="number" min="0.01" step="0.01" max={penalty.remaining_amount} required value={amount} onChange={(e) => setAmount(e.target.value)} error={error?.field('amount')} hint="Un paiement partiel est possible." />
          <Select label="Mode de paiement" value={method} onChange={(e) => setMethod(e.target.value)}>
            {Object.entries(paymentMethod).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
          </Select>
        </div>
      )}
    </Modal>
  )
}

export function PaymentReceiptPage() {
  const { id } = useParams()
  const base = useBase()
  const { data: p, loading, error, reload } = useApi<Payment>(`/staff/payments/${id}`)
  useDocumentTitle('Reçu de paiement')
  if (loading && !p) return <PageSkeleton />
  if (error || !p) return <ErrorState message={error?.message ?? 'Erreur'} onRetry={reload} />
  return (
    <div>
      <PageHeader title="Reçu de paiement" breadcrumbs={[{ label: 'Pénalités', to: `${base}/penalites` }, { label: p.reference }]} />
      <Receipt title="Reçu de paiement" reference={p.reference}>
        <ReceiptLine label="Adhérent" value={`${p.penalty?.member?.full_name} (${p.penalty?.member?.membership_number})`} />
        <ReceiptLine label="Motif" value={`${p.penalty ? penaltyType[p.penalty.type] : ''}${p.penalty?.loan?.copy?.book ? ` — ${p.penalty.loan.copy.book.title}` : ''}`} />
        <ReceiptLine label="Date" value={formatDateTime(p.paid_at)} />
        <ReceiptLine label="Mode de paiement" value={paymentMethod[p.method]} />
        <ReceiptLine label="Montant payé" value={<span className="text-base">{formatMoney(p.amount)}</span>} />
        <ReceiptLine label="Reste dû" value={formatMoney(p.penalty?.remaining_amount)} />
        <ReceiptLine label="Encaissé par" value={p.receiver?.name ?? '—'} />
      </Receipt>
    </div>
  )
}
