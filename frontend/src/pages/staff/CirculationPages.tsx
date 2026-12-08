import { BookMarked, CalendarPlus, CircleCheck, FileText, PackageX, Undo2 } from 'lucide-react'
import { useCallback, useEffect, useRef, useState } from 'react'
import { Link, useNavigate, useParams, useSearchParams } from 'react-router'
import { BookCover } from '../../components/BookCover'
import { CodeInput } from '../../components/Scanner'
import { Button, ButtonLink } from '../../components/ui/Button'
import { Combobox } from '../../components/ui/Combobox'
import { Card, PageHeader } from '../../components/ui/Card'
import { Alert, Badge, ErrorState, PageSkeleton } from '../../components/ui/Feedback'
import { Checkbox, FilterSelect, SearchInput, Select } from '../../components/ui/Form'
import { useConfirm } from '../../components/ui/Modal'
import { DataTable, Pagination } from '../../components/ui/Table'
import { ApiError, api, query } from '../../lib/api'
import { authorsOf, conditionLabel, copyStatus, formatDate, formatMoney, loanStatus } from '../../lib/format'
import { useApi, useDebounce, useDocumentTitle } from '../../lib/hooks'
import { useSettings } from '../../lib/settings'
import { resolveScannedCode } from '../../lib/scan'
import { useToast } from '../../lib/toast'
import type { Book, BookCopy, Loan, Member, Paginated, Reservation } from '../../lib/types'
import { Receipt, ReceiptLine, useBase } from './common'

interface Eligibility { member: Member & { open_loans_count: number }; problems: string[]; unpaid_total: number; ready_reservations: Reservation[] }

// ----------------- Nouvel emprunt (assistant en 3 étapes) -----------------
export function NewLoanPage() {
  useDocumentTitle('Nouvel emprunt')
  const base = useBase()
  const toast = useToast()
  const navigate = useNavigate()
  const { settings } = useSettings()
  const [params] = useSearchParams()
  const [member, setMember] = useState<Member | null>(null)
  const [eligibility, setEligibility] = useState<Eligibility | null>(null)
  const [book, setBook] = useState<Book | null>(null)
  const [copies, setCopies] = useState<BookCopy[]>([])
  const [copy, setCopy] = useState<BookCopy | null>(null)
  const [busy, setBusy] = useState(false)

  // 1. Adhérent choisi : on vérifie son adhésion, sa limite d'emprunts et ses pénalités
  useEffect(() => {
    setEligibility(null)
    if (member) api.get<Eligibility>(`/staff/members/${member.id}/eligibility`).then(setEligibility).catch(toast.error)
  }, [member, toast])

  // 2. Livre choisi : liste de ses exemplaires disponibles (ou réservés).
  // Si un exemplaire précis a été scanné (ou choisi via une réservation), c'est lui qui reste sélectionné.
  const wantedCopy = useRef<BookCopy | null>(null)
  const chooseCopy = (c: BookCopy) => { wantedCopy.current = c; setBook(c.book ?? null) }
  useEffect(() => {
    setCopies([])
    setCopy(null)
    if (book) api.get<BookCopy[]>(`/staff/books/${book.id}/available-copies`).then((list) => {
      const wanted = wantedCopy.current
      wantedCopy.current = null
      setCopies(list)
      setCopy(list.find((c) => c.id === wanted?.id) ?? list.find((c) => c.status === 'disponible') ?? null)
    }).catch(toast.error)
  }, [book, toast])

  // Code scanné : carte d'adhérent -> étape 1 ; exemplaire -> étape 2
  const lookup = useCallback(async (code: string) => {
    try {
      const res = await resolveScannedCode(code)
      if (res.kind === 'member') {
        setMember(res.member)
        toast.success(`Adhérent sélectionné : ${res.member.full_name}`)
        return
      }
      if (!['disponible', 'reserve'].includes(res.copy.status)) {
        toast.error(`Cet exemplaire est ${copyStatus[res.copy.status].label.toLowerCase()}.`)
        return
      }
      chooseCopy(res.copy)
    } catch (e) { toast.error(e) }
  }, [toast])

  // Code reçu dans l'adresse (depuis le tableau de bord) : traité une seule fois
  const handledCode = useRef<string | null>(null)
  useEffect(() => {
    const code = params.get('code')
    if (code && handledCode.current !== code) { handledCode.current = code; lookup(code) }
  }, [params, lookup])

  const dueDate = new Date(Date.now() + settings.loan_duration_days * 86400000).toISOString().slice(0, 10)
  const canSubmit = member && eligibility && eligibility.problems.length === 0 && copy

  const submit = async () => {
    if (!member || !copy) return
    setBusy(true)
    try {
      const res = await api.post<{ message: string; loan: Loan }>('/staff/loans', { member_id: member.id, book_copy_id: copy.id })
      toast.success(res.message)
      navigate(`${base}/emprunts/${res.loan.id}/recu`)
    } catch (e) {
      toast.error(e instanceof ApiError && Object.keys(e.errors).length ? Object.values(e.errors).flat().join(' ') : e)
    } finally { setBusy(false) }
  }

  return (
    <div className="max-w-5xl">
      <PageHeader title="Nouvel emprunt" breadcrumbs={[{ label: 'Emprunts', to: `${base}/emprunts` }, { label: 'Nouvel emprunt' }]}
        description={`Retour prévu dans ${settings.loan_duration_days} jours · ${settings.max_active_loans} emprunts maximum par adhérent.`} />
      <div className="grid gap-6 lg:grid-cols-[1fr_340px]">
        <div className="space-y-6">
          <Card title="1. Adhérent">
            <Combobox<Member>
              label="Rechercher un adhérent"
              required
              value={member}
              onChange={setMember}
              fetchUrl={useCallback((s: string) => `/staff/members${query({ q: s, per_page: 8 })}`, [])}
              getKey={(m) => m.id}
              getLabel={(m) => `${m.full_name} (${m.membership_number})`}
              renderOption={(m) => <span><span className="font-medium">{m.full_name}</span> <span className="text-ink-3">· {m.membership_number}</span></span>}
              placeholder="Nom, numéro d'adhérent, e-mail…"
              autoFocus
            />
            {eligibility && (
              <div className="mt-4 space-y-2">
                {eligibility.problems.length === 0 ? (
                  <Alert tone="success">Adhésion valide jusqu'au {formatDate(eligibility.member.expires_at)} · {eligibility.member.open_loans_count} emprunt(s) en cours · Pénalités : {formatMoney(eligibility.unpaid_total)}</Alert>
                ) : (
                  <Alert tone="danger" title="Emprunt impossible">
                    <ul className="list-disc pl-4">{eligibility.problems.map((p) => <li key={p}>{p}</li>)}</ul>
                  </Alert>
                )}
                {eligibility.ready_reservations.map((r) => (
                  <Alert key={r.id} tone="info" title="Réservation à retirer">
                    « {r.book?.title} » — exemplaire {r.copy?.inventory_number}.{' '}
                    <button className="font-medium underline" onClick={() => r.copy && chooseCopy({ ...r.copy, book: r.book })}>Sélectionner</button>
                  </Alert>
                ))}
              </div>
            )}
          </Card>

          <Card title="2. Exemplaire">
            <p className="mb-2 text-sm text-ink-2">Scannez le code-barres de l'exemplaire ou recherchez le livre.</p>
            <CodeInput onCode={lookup} />
            <div className="mt-4">
              <Combobox<Book>
                label="Ou rechercher un livre"
                value={book}
                onChange={setBook}
                fetchUrl={useCallback((s: string) => `/staff/books${query({ q: s, per_page: 8 })}`, [])}
                getKey={(b) => b.id}
                getLabel={(b) => b.title}
                renderOption={(b) => <span className="flex justify-between gap-2"><span><span className="font-medium">{b.title}</span> <span className="text-ink-3">· {authorsOf(b)}</span></span><span className={b.available_copies_count ? 'text-emerald-600' : 'text-ink-3'}>{b.available_copies_count} dispo.</span></span>}
                placeholder="Titre, auteur, ISBN…"
              />
            </div>
            {book && (
              <div className="mt-4">
                {copies.length === 0 ? <Alert tone="warning">Aucun exemplaire disponible pour ce livre. Proposez une réservation à l'adhérent.</Alert> : (
                  <div className="grid gap-2 sm:grid-cols-2">
                    {copies.map((c) => (
                      <label key={c.id} className={`flex cursor-pointer items-center gap-3 rounded-lg border p-3 text-sm ${copy?.id === c.id ? 'border-brand-500 bg-brand-50 dark:bg-brand-500/10' : 'border-line hover:bg-surface-2'}`}>
                        <input type="radio" name="copy" checked={copy?.id === c.id} onChange={() => setCopy(c)} className="accent-brand-600" />
                        <span className="flex-1"><span className="block font-mono">{c.inventory_number}</span><span className="text-xs text-ink-3">{conditionLabel[c.condition]} · {c.location ?? '—'}</span></span>
                        <Badge tone={copyStatus[c.status].tone}>{copyStatus[c.status].label}</Badge>
                      </label>
                    ))}
                  </div>
                )}
              </div>
            )}
          </Card>
        </div>

        <Card title="3. Récapitulatif" className="h-fit lg:sticky lg:top-20">
          {book ? <div className="mx-auto mb-4 w-28"><BookCover book={book} /></div> : null}
          <dl className="space-y-2 text-sm">
            <div className="flex justify-between gap-2"><dt className="text-ink-3">Adhérent</dt><dd className="text-right font-medium text-ink">{member?.full_name ?? '—'}</dd></div>
            <div className="flex justify-between gap-2"><dt className="text-ink-3">Livre</dt><dd className="text-right font-medium text-ink">{book?.title ?? '—'}</dd></div>
            <div className="flex justify-between gap-2"><dt className="text-ink-3">Exemplaire</dt><dd className="font-mono text-ink">{copy?.inventory_number ?? '—'}</dd></div>
            <div className="flex justify-between gap-2"><dt className="text-ink-3">Retour prévu</dt><dd className="font-medium text-ink">{formatDate(dueDate)}</dd></div>
            <div className="flex justify-between gap-2"><dt className="text-ink-3">Pénalité de retard</dt><dd className="text-ink">{formatMoney(settings.daily_penalty_rate)} / jour</dd></div>
          </dl>
          <Button className="mt-5 w-full" size="lg" disabled={!canSubmit} loading={busy} onClick={submit} icon={<BookMarked className="size-4" />}>Confirmer l'emprunt</Button>
        </Card>
      </div>
    </div>
  )
}

// ----------------- Retours -----------------
export function ReturnsPage() {
  useDocumentTitle('Retours')
  const base = useBase()
  const toast = useToast()
  const [params, setParams] = useSearchParams()
  const [loan, setLoan] = useState<Loan | null>(null)
  const [condition, setCondition] = useState('bon')
  const [maintenance, setMaintenance] = useState(false)
  const [busy, setBusy] = useState(false)
  const [done, setDone] = useState<Loan | null>(null)
  const [search, setSearch] = useState('')
  const debounced = useDebounce(search)
  const openLoans = useApi<Paginated<Loan>>(`/staff/loans${query({ status: 'ouverts', q: debounced, sort: 'due', per_page: 8 })}`)

  // Code scanné : exemplaire -> son emprunt en cours ; carte d'adhérent -> liste filtrée sur ses emprunts en cours
  const lookup = useCallback(async (code: string) => {
    setDone(null)
    try {
      const res = await resolveScannedCode(code)
      if (res.kind === 'member') {
        setLoan(null)
        setSearch(res.member.membership_number)
        toast.info(`Emprunts en cours de ${res.member.full_name} : choisissez le livre rendu dans la liste ci-dessous.`)
        return
      }
      if (!res.copy.active_loan) {
        toast.error("Cet exemplaire n'est pas emprunté actuellement.")
        return
      }
      const full = await api.get<Loan>(`/staff/loans/${res.copy.active_loan.id}`)
      setLoan(full)
      setCondition(full.copy?.condition ?? 'bon')
    } catch (e) { toast.error(e) }
  }, [toast])

  const handledCode = useRef<string | null>(null)
  useEffect(() => {
    const code = params.get('code')
    if (code && handledCode.current !== code) { handledCode.current = code; lookup(code); setParams({}, { replace: true }) }
  }, [params, setParams, lookup])

  const selectLoan = async (id: number) => {
    setDone(null)
    const full = await api.get<Loan>(`/staff/loans/${id}`).catch((e) => { toast.error(e); return null })
    if (full) { setLoan(full); setCondition(full.copy?.condition ?? 'bon') }
  }

  const submit = async () => {
    if (!loan) return
    setBusy(true)
    try {
      const res = await api.post<{ message: string; loan: Loan }>(`/staff/loans/${loan.id}/return`, { condition, maintenance })
      toast.success(res.message)
      setDone(res.loan)
      setLoan(null)
      setMaintenance(false)
      openLoans.reload()
    } catch (e) { toast.error(e) } finally { setBusy(false) }
  }

  return (
    <div className="max-w-5xl">
      <PageHeader title="Retour d'un livre" breadcrumbs={[{ label: 'Emprunts', to: `${base}/emprunts` }, { label: 'Retour' }]}
        description="Scannez l'exemplaire rendu : la pénalité éventuelle est calculée automatiquement." />
      <Card><CodeInput onCode={lookup} autoFocus /></Card>

      {done && (
        <div className="mt-6">
          <Alert tone={done.penalty ? 'warning' : 'success'} title="Retour enregistré">
            « {done.copy?.book?.title} » rendu par {done.member?.full_name}.{' '}
            {done.penalty ? `Retard de ${done.penalty.days_late} jour(s) : pénalité de ${formatMoney(done.penalty.amount)}.` : 'Aucun retard.'}{' '}
            <Link to={`${base}/emprunts/${done.id}/recu`} className="font-medium underline">Imprimer le reçu</Link>
          </Alert>
        </div>
      )}

      {loan && (
        <Card className="mt-6" title="Emprunt trouvé">
          <div className="grid gap-6 md:grid-cols-[110px_1fr]">
            <div className="w-24">{loan.copy?.book && <BookCover book={loan.copy.book} />}</div>
            <div className="space-y-4">
              <div>
                <p className="text-lg font-semibold text-ink">{loan.copy?.book?.title}</p>
                <p className="text-sm text-ink-2">Exemplaire {loan.copy?.inventory_number} · Emprunté par <span className="font-medium">{loan.member?.full_name}</span> ({loan.member?.membership_number})</p>
              </div>
              <div className="grid gap-3 sm:grid-cols-3">
                <div className="rounded-lg border border-line p-3"><p className="text-xs text-ink-3">Emprunté le</p><p className="font-medium text-ink">{formatDate(loan.borrowed_at)}</p></div>
                <div className="rounded-lg border border-line p-3"><p className="text-xs text-ink-3">Retour prévu</p><p className="font-medium text-ink">{formatDate(loan.due_at)}</p></div>
                <div className={`rounded-lg border p-3 ${loan.days_late > 0 ? 'border-red-300 bg-red-50 dark:border-red-500/40 dark:bg-red-500/10' : 'border-line'}`}>
                  <p className="text-xs text-ink-3">Pénalité</p>
                  <p className="font-medium text-ink">{loan.days_late > 0 ? `${loan.days_late} j × ${formatMoney(loan.daily_penalty_rate)} = ${formatMoney(loan.estimated_penalty)}` : 'Aucune'}</p>
                </div>
              </div>
              <div className="grid items-end gap-4 sm:grid-cols-2">
                <Select label="État de l'exemplaire au retour" value={condition} onChange={(e) => setCondition(e.target.value)}>
                  {Object.entries(conditionLabel).map(([v, l]) => <option key={v} value={v}>{l}</option>)}
                </Select>
                <Checkbox label="Envoyer en maintenance (réparation)" checked={maintenance} onChange={(e) => setMaintenance(e.target.checked)} />
              </div>
              <div className="flex flex-wrap gap-2">
                <Button onClick={submit} loading={busy} icon={<Undo2 className="size-4" />}>Enregistrer le retour</Button>
                <Button variant="ghost" onClick={() => setLoan(null)}>Annuler</Button>
              </div>
            </div>
          </div>
        </Card>
      )}

      <h2 className="mb-3 mt-8 font-semibold text-ink">Ou choisir parmi les emprunts en cours</h2>
      <SearchInput value={search} onChange={setSearch} placeholder="Rechercher un adhérent ou un titre" className="mb-3 max-w-md" />
      <DataTable
        rowKey={(l) => l.id}
        rows={openLoans.data?.data}
        loading={openLoans.loading}
        error={openLoans.error?.message}
        empty={{ title: 'Aucun emprunt en cours' }}
        columns={[
          { header: 'Livre', cell: (l) => <span className="font-medium">{l.copy?.book?.title}</span> },
          { header: 'Adhérent', cell: (l) => `${l.member?.first_name} ${l.member?.last_name}` },
          { header: 'Retour prévu', cell: (l) => <span className={l.status === 'en_retard' ? 'text-red-600' : ''}>{formatDate(l.due_at)}</span> },
          { header: '', className: 'text-right', cell: (l) => <Button size="sm" variant="secondary" onClick={() => selectLoan(l.id)}>Retour</Button> },
        ]}
      />
    </div>
  )
}

// ----------------- Liste des emprunts -----------------
export function LoansPage() {
  useDocumentTitle('Emprunts')
  const base = useBase()
  const toast = useToast()
  const confirm = useConfirm()
  const [params, setParams] = useSearchParams()
  const [search, setSearch] = useState('')
  const debounced = useDebounce(search)
  const status = params.get('status') ?? 'ouverts'
  const [page, setPage] = useState(1)
  const [from, setFrom] = useState('')
  const [to, setTo] = useState('')
  const { data, loading, error, reload } = useApi<Paginated<Loan>>(`/staff/loans${query({ status, q: debounced, page, from, to })}`)

  const act = async (loan: Loan, action: 'extend' | 'lost') => {
    const ok = await confirm(action === 'extend'
      ? { title: 'Prolonger cet emprunt ?', message: `« ${loan.copy?.book?.title} » pour ${loan.member?.first_name} ${loan.member?.last_name}.`, confirmLabel: 'Prolonger' }
      : { title: 'Déclarer cet exemplaire perdu ?', message: "L'emprunt sera clôturé et des frais de remplacement seront appliqués à l'adhérent.", confirmLabel: 'Déclarer perdu', danger: true })
    if (!ok) return
    try {
      const res = await api.post<{ message: string }>(`/staff/loans/${loan.id}/${action}`)
      toast.success(res.message)
      reload()
    } catch (e) { toast.error(e) }
  }

  return (
    <div>
      <PageHeader title="Emprunts" description="Prolongation, livre perdu et reçu depuis chaque ligne." actions={<>
        <ButtonLink to={`${base}/emprunts/nouveau`} icon={<BookMarked className="size-4" />}>Nouvel emprunt</ButtonLink>
        <ButtonLink to={`${base}/retours`} variant="secondary" icon={<Undo2 className="size-4" />}>Retour</ButtonLink>
      </>} />
      <div className="mb-4 flex flex-wrap gap-2">
        <SearchInput value={search} onChange={(v) => { setSearch(v); setPage(1) }} placeholder="Adhérent, titre, code-barres…" className="max-w-xs" />
        <FilterSelect label="Statut" value={status} onChange={(v) => { setParams({ status: v }); setPage(1) }}>
          <option value="ouverts">En cours + en retard</option>
          <option value="en_cours">En cours</option>
          <option value="en_retard">En retard</option>
          <option value="retourne">Retournés</option>
          <option value="perdu">Perdus</option>
          <option value="">Tous</option>
        </FilterSelect>
        <input type="date" aria-label="Empruntés à partir du" value={from} onChange={(e) => { setFrom(e.target.value); setPage(1) }} className="h-10 rounded-lg border border-line bg-surface px-3 text-sm text-ink" />
        <input type="date" aria-label="Empruntés jusqu'au" value={to} onChange={(e) => { setTo(e.target.value); setPage(1) }} className="h-10 rounded-lg border border-line bg-surface px-3 text-sm text-ink" />
      </div>
      <DataTable
        rowKey={(l) => l.id}
        rows={data?.data}
        loading={loading}
        error={error?.message}
        onRetry={reload}
        caption="Liste des emprunts"
        columns={[
          { header: 'Livre', cell: (l) => <div><p className="font-medium">{l.copy?.book?.title}</p><p className="font-mono text-xs text-ink-3">{l.copy?.inventory_number}</p></div> },
          { header: 'Adhérent', cell: (l) => <Link to={`${base}/adherents/${l.member_id}`} className="hover:underline">{l.member?.first_name} {l.member?.last_name}</Link> },
          { header: 'Emprunté', cell: (l) => formatDate(l.borrowed_at), hideOnMobile: true },
          { header: 'Retour prévu', cell: (l) => formatDate(l.due_at) },
          { header: 'Rendu', cell: (l) => formatDate(l.returned_at), hideOnMobile: true },
          { header: 'Statut', cell: (l) => <div><Badge tone={loanStatus[l.status].tone}>{loanStatus[l.status].label}</Badge>{l.days_late > 0 && <p className="mt-0.5 text-xs text-red-600">{l.days_late} j · {formatMoney(l.penalty?.amount ?? l.estimated_penalty)}</p>}</div> },
          { header: '', className: 'text-right', cell: (l) => (
            <div className="flex justify-end gap-1">
              {l.status === 'en_cours' && <Button size="sm" variant="ghost" icon={<CalendarPlus className="size-4" />} onClick={() => act(l, 'extend')} aria-label="Prolonger"><span className="hidden xl:inline">Prolonger</span></Button>}
              {['en_cours', 'en_retard'].includes(l.status) && <Button size="sm" variant="ghost" icon={<PackageX className="size-4" />} onClick={() => act(l, 'lost')} aria-label="Déclarer perdu"><span className="hidden xl:inline">Perdu</span></Button>}
              <ButtonLink to={`${base}/emprunts/${l.id}/recu`} size="sm" variant="ghost" icon={<FileText className="size-4" />}><span className="sr-only">Reçu</span></ButtonLink>
            </div>
          ) },
        ]}
      />
      <Pagination page={data} onChange={setPage} />
    </div>
  )
}

// ----------------- Reçu d'emprunt / de retour -----------------
export function LoanReceiptPage() {
  const { id } = useParams()
  const base = useBase()
  const { data: loan, loading, error, reload } = useApi<Loan>(`/staff/loans/${id}`)
  useDocumentTitle('Reçu')
  if (loading && !loan) return <PageSkeleton />
  if (error || !loan) return <ErrorState message={error?.message ?? 'Erreur'} onRetry={reload} />
  const returned = !!loan.returned_at

  return (
    <div>
      <PageHeader title={returned ? 'Reçu de retour' : "Reçu d'emprunt"} breadcrumbs={[{ label: 'Emprunts', to: `${base}/emprunts` }, { label: `Emprunt n° ${loan.id}` }]}
        actions={!returned ? <ButtonLink to={`${base}/emprunts/nouveau`} variant="secondary" icon={<CircleCheck className="size-4" />}>Nouvel emprunt</ButtonLink> : undefined} />
      <Receipt title={returned ? 'Reçu de retour' : "Reçu d'emprunt"} reference={`EMP-${String(loan.id).padStart(6, '0')}`}>
        <ReceiptLine label="Adhérent" value={`${loan.member?.full_name} (${loan.member?.membership_number})`} />
        <ReceiptLine label="Livre" value={loan.copy?.book?.title} />
        <ReceiptLine label="Exemplaire" value={loan.copy?.inventory_number} />
        <ReceiptLine label="Date d'emprunt" value={formatDate(loan.borrowed_at)} />
        <ReceiptLine label="Date de retour prévue" value={formatDate(loan.due_at)} />
        {returned && <ReceiptLine label="Date de retour" value={formatDate(loan.returned_at)} />}
        {returned && <ReceiptLine label="État au retour" value={loan.return_condition ? conditionLabel[loan.return_condition] : '—'} />}
        {loan.penalty && <ReceiptLine label="Pénalité" value={`${formatMoney(loan.penalty.amount)} (${loan.penalty.days_late} j)`} />}
        <ReceiptLine label="Agent" value={loan.librarian?.name ?? '—'} />
        {!returned && <p className="pt-2 text-xs text-gray-500">Tout retard entraîne une pénalité de {formatMoney(loan.daily_penalty_rate)} par jour.</p>}
      </Receipt>
    </div>
  )
}
