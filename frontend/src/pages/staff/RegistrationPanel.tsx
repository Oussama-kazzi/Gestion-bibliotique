import { useState } from 'react'
import { Button } from '../../components/ui/Button'
import { ErrorState, PageSkeleton } from '../../components/ui/Feedback'
import { Pagination } from '../../components/ui/Table'
import { api } from '../../lib/api'
import { formatDateTime, formatMoney } from '../../lib/format'
import { useApi } from '../../lib/hooks'
import { paymentLabels } from '../../lib/registration'
import { useToast } from '../../lib/toast'
import type { Paginated } from '../../lib/types'

interface Registration {
  id: number; first_name: string; last_name: string; email: string; phone?: string; address?: string
  method: string; amount: string; payment_status: string; status: string; reason?: string
  proof_type?: string; created_at: string
}

function RequestCard({ row, reload }: { row: Registration; reload: () => void }) {
  const [reason, setReason] = useState('')
  const [refusing, setRefusing] = useState(false)
  const [busy, setBusy] = useState(false)
  const toast = useToast()
  async function review(action: string) {
    setBusy(true)
    try {
      await api.post(`/staff/registrations/${row.id}`, { action, reason })
      reload()
    } catch (error) { toast.error(error) }
    finally { setBusy(false) }
  }
  return <article className="space-y-2 rounded-2xl border border-line bg-surface p-4">
    <h3 className="font-semibold">{row.first_name} {row.last_name}</h3>
    <p>{[row.email, row.phone, row.address].filter(Boolean).join(' · ')}</p>
    <p>{formatDateTime(row.created_at)} · {formatMoney(row.amount)} · {row.method === 'cash' ? 'Espèces' : 'Virement'}</p>
    <p>Paiement · {paymentLabels[row.payment_status]}</p>
    <p>Inscription · {row.status === 'pending' ? 'En attente de validation' : row.status === 'approved' ? 'Approuvée' : 'Refusée'} {row.reason}</p>
    {row.proof_type && <a className="underline" href={`/api/staff/registrations/${row.id}/proof`}>Télécharger le justificatif</a>}
    {row.status === 'pending' && <div className="flex flex-wrap items-center gap-2">
      {row.payment_status === 'confirmed'
        ? <Button disabled={busy} onClick={() => review('approve')}>Approuver</Button>
        : <Button disabled={busy} onClick={() => review('confirm')}>Confirmer le paiement</Button>}
      <Button variant="secondary" disabled={busy} onClick={() => setRefusing(!refusing)}>{refusing ? 'Annuler' : 'Refuser'}</Button>
      {refusing && <><label>Motif du refus <input className="rounded border p-2" maxLength={500} value={reason} onChange={e => setReason(e.target.value)} /></label>
        <Button variant="danger" disabled={busy || !reason.trim()} onClick={() => review('reject')}>Confirmer le refus</Button></>}
    </div>}
  </article>
}

export function RegistrationPanel() {
  const [page, setPage] = useState(1)
  const { data, error, loading, reload } = useApi<Paginated<Registration>>(`/staff/registrations?page=${page}`)
  if (error) return <ErrorState message={error.message} onRetry={reload} />
  if (loading || !data) return <PageSkeleton />
  return <div className="space-y-3">
    {!data.total && <p>Aucune demande d’inscription.</p>}
    {data.data.map(row => <RequestCard key={row.id} row={row} reload={reload} />)}
    <Pagination page={data} onChange={setPage} />
  </div>
}
