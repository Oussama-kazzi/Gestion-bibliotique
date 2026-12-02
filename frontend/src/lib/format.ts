// Mise en forme française : dates, montants en MAD, libellés et couleurs des statuts.
import type { CopyStatus, LoanStatus, Penalty, ReservationStatus } from './types'

export function formatDate(value: string | null | undefined): string {
  if (!value) return '—'
  const date = new Date(value.length === 10 ? value + 'T00:00:00' : value)
  return date.toLocaleDateString('fr-FR', { day: '2-digit', month: '2-digit', year: 'numeric' })
}

export function formatDateLong(value: string | null | undefined): string {
  if (!value) return '—'
  const date = new Date(value.length === 10 ? value + 'T00:00:00' : value)
  return date.toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' })
}

export function formatDateTime(value: string | null | undefined): string {
  if (!value) return '—'
  return new Date(value).toLocaleString('fr-FR', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' })
}

export function timeAgo(value: string): string {
  const seconds = Math.round((Date.now() - new Date(value).getTime()) / 1000)
  const rtf = new Intl.RelativeTimeFormat('fr', { numeric: 'auto' })
  if (seconds < 60) return "à l'instant"
  if (seconds < 3600) return rtf.format(-Math.round(seconds / 60), 'minute')
  if (seconds < 86400) return rtf.format(-Math.round(seconds / 3600), 'hour')
  if (seconds < 2592000) return rtf.format(-Math.round(seconds / 86400), 'day')
  return formatDate(value)
}

// Montant en dirhams : 1234.5 -> "1 234,50 MAD"
export function formatMoney(value: string | number | null | undefined, currency = 'MAD'): string {
  const n = Number(value ?? 0)
  return n.toLocaleString('fr-FR', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + ' ' + currency
}

export function formatNumber(value: number): string {
  return value.toLocaleString('fr-FR')
}

// Nombre de jours entre aujourd'hui et une date (négatif = passé)
export function daysUntil(value: string): number {
  const target = new Date(value + 'T00:00:00')
  const today = new Date()
  today.setHours(0, 0, 0, 0)
  return Math.round((target.getTime() - today.getTime()) / 86400000)
}

export type Tone = 'neutral' | 'brand' | 'success' | 'warning' | 'danger' | 'info'

export const loanStatus: Record<LoanStatus, { label: string; tone: Tone }> = {
  en_cours: { label: 'En cours', tone: 'brand' },
  en_retard: { label: 'En retard', tone: 'danger' },
  retourne: { label: 'Retourné', tone: 'success' },
  perdu: { label: 'Perdu', tone: 'neutral' },
}

export const copyStatus: Record<CopyStatus, { label: string; tone: Tone }> = {
  disponible: { label: 'Disponible', tone: 'success' },
  emprunte: { label: 'Emprunté', tone: 'brand' },
  reserve: { label: 'Réservé', tone: 'warning' },
  maintenance: { label: 'En maintenance', tone: 'info' },
  perdu: { label: 'Perdu', tone: 'danger' },
  archive: { label: 'Archivé', tone: 'neutral' },
}

export const reservationStatus: Record<ReservationStatus, { label: string; tone: Tone }> = {
  en_attente: { label: 'En attente', tone: 'warning' },
  confirmee: { label: 'Confirmée', tone: 'brand' },
  disponible: { label: 'Disponible pour retrait', tone: 'success' },
  annulee: { label: 'Annulée', tone: 'neutral' },
  expiree: { label: 'Expirée', tone: 'danger' },
  terminee: { label: 'Terminée', tone: 'info' },
}

export const penaltyStatus: Record<Penalty['status'], { label: string; tone: Tone }> = {
  impayee: { label: 'Impayée', tone: 'danger' },
  partielle: { label: 'Partiellement payée', tone: 'warning' },
  payee: { label: 'Payée', tone: 'success' },
  annulee: { label: 'Annulée', tone: 'neutral' },
}

export const penaltyType: Record<Penalty['type'], string> = {
  retard: 'Retard',
  perte: 'Perte',
  degradation: 'Dégradation',
}

export const conditionLabel: Record<string, string> = { neuf: 'Neuf', bon: 'Bon', moyen: 'Moyen', abime: 'Abîmé' }

export const paymentMethod: Record<string, string> = { especes: 'Espèces', carte: 'Carte bancaire', virement: 'Virement' }

export function memberStatus(m: { status: string; is_valid: boolean }): { label: string; tone: Tone } {
  if (m.status === 'suspendu') return { label: 'Suspendu', tone: 'neutral' }
  return m.is_valid ? { label: 'Actif', tone: 'success' } : { label: 'Expiré', tone: 'danger' }
}

export function authorsOf(book: { authors?: { name: string }[] }): string {
  return book.authors?.map((a) => a.name).join(', ') || 'Auteur inconnu'
}
