// Code scanné ou saisi dans le champ « Scanner » : exemplaire (code-barres / n° d'inventaire)
// ou carte d'adhérent (son QR code contient le numéro d'adhérent).
import { ApiError, api, query } from './api'
import type { BookCopy, Loan, Member, Paginated, Reservation } from './types'

export type ScannedCode =
  | { kind: 'copy'; copy: BookCopy & { active_loan?: Loan | null }; reservation: Reservation | null }
  | { kind: 'member'; member: Member }

export async function resolveScannedCode(code: string): Promise<ScannedCode> {
  try {
    const res = await api.get<{ copy: BookCopy & { active_loan?: Loan | null }; reservation: Reservation | null }>(`/staff/copies/lookup${query({ code })}`)
    return { kind: 'copy', ...res }
  } catch (e) {
    if (!(e instanceof ApiError) || e.status !== 404) throw e
  }
  // Pas d'exemplaire : est-ce le numéro d'une carte d'adhérent ? (correspondance exacte)
  const members = await api.get<Paginated<Member>>(`/staff/members${query({ q: code, per_page: 10 })}`)
  const member = members.data.find((m) => m.membership_number.toLowerCase() === code.toLowerCase())
  if (member) return { kind: 'member', member }
  throw new ApiError(404, `Aucun exemplaire ni adhérent ne correspond au code « ${code} ».`)
}
