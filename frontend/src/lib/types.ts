// Types partagés : ils décrivent les objets JSON renvoyés par l'API Laravel.

export type Role = 'admin' | 'bibliothecaire' | 'adherent'

export interface Member {
  id: number
  user_id: number
  membership_number: string
  first_name: string
  last_name: string
  full_name: string
  phone: string | null
  address: string | null
  registered_at: string
  expires_at: string
  status: 'actif' | 'suspendu'
  is_valid: boolean
  photo_url: string | null
  open_loans_count?: number
  user?: { id: number; email: string; is_active?: boolean; last_login_at?: string | null }
}

export interface User {
  id: number
  name: string
  email: string
  phone: string | null
  role: Role
  role_label: string
  theme: 'light' | 'dark' | 'system'
  email_notifications: boolean
  member: Member | null
}

export interface Author { id: number; name: string; biography?: string | null; books_count?: number }
export interface Category { id: number; name: string; slug: string; description?: string | null; books_count?: number }
export interface Publisher { id: number; name: string; country?: string | null; books_count?: number }

export interface Book {
  id: number
  title: string
  isbn: string
  category_id: number
  publisher_id: number | null
  published_at: string | null
  language: string
  description: string | null
  cover_url: string | null
  pages: number | null
  shelf_location: string | null
  is_archived: boolean
  created_at: string
  authors?: Author[]
  category?: Category
  publisher?: Publisher | null
  copies_count?: number
  available_copies_count?: number
  queue_count?: number
  loans_count?: number
}

export type CopyStatus = 'disponible' | 'emprunte' | 'reserve' | 'maintenance' | 'perdu' | 'archive'
export type Condition = 'neuf' | 'bon' | 'moyen' | 'abime'

export interface BookCopy {
  id: number
  book_id: number
  inventory_number: string
  barcode: string
  condition: Condition
  acquired_at: string | null
  location: string | null
  status: CopyStatus
  book?: Book
  active_loan?: Loan | null
}

export type LoanStatus = 'en_cours' | 'en_retard' | 'retourne' | 'perdu'

export interface Penalty {
  id: number
  member_id: number
  loan_id: number | null
  type: 'retard' | 'perte' | 'degradation'
  days_late: number
  amount: string
  paid_amount: string
  remaining_amount: string
  status: 'impayee' | 'partielle' | 'payee' | 'annulee'
  cancel_reason: string | null
  created_at: string
  member?: Member
  loan?: Loan | null
  payments?: Payment[]
}

export interface Payment {
  id: number
  penalty_id: number
  amount: string
  method: 'especes' | 'carte' | 'virement'
  reference: string
  paid_at: string
  penalty?: Penalty
  receiver?: { id: number; name: string } | null
}

export interface LoanExtension {
  id: number
  previous_due_at: string
  new_due_at: string | null
  status: 'approuvee' | 'refusee'
  reason: string | null
  created_at: string
}

export interface Loan {
  id: number
  member_id: number
  book_copy_id: number
  borrowed_at: string
  due_at: string
  returned_at: string | null
  status: LoanStatus
  daily_penalty_rate: string
  extensions_count: number
  return_condition: Condition | null
  days_late: number
  estimated_penalty: string
  member?: Member
  copy?: BookCopy
  librarian?: { id: number; name: string } | null
  penalty?: Penalty | null
  extensions?: LoanExtension[]
}

export type ReservationStatus = 'en_attente' | 'confirmee' | 'disponible' | 'annulee' | 'expiree' | 'terminee'

export interface Reservation {
  id: number
  member_id: number
  book_id: number
  book_copy_id: number | null
  status: ReservationStatus
  reserved_at: string
  available_at: string | null
  pickup_deadline: string | null
  cancel_reason: string | null
  queue_position?: number | null
  member?: Member
  book?: Book
  copy?: BookCopy | null
}

export interface AppNotification {
  id: string
  data: { kind: string; title: string; message: string; link: string | null }
  read_at: string | null
  created_at: string
}

export interface Paginated<T> {
  data: T[]
  current_page: number
  last_page: number
  per_page: number
  total: number
  from: number | null
  to: number | null
}

export interface PublicSettings {
  library_name: string
  logo_url: string | null
  contact_email: string
  contact_phone: string
  contact_address: string
  opening_hours: string
  about_text: string
  loan_duration_days: number
  max_active_loans: number
  daily_penalty_rate: number
  reservation_pickup_days: number
  bank_details?: string
  membership_fee: number
  membership_duration_months: number
  currency: string
  default_theme: 'light' | 'dark' | 'system'
  max_extensions: number
  extension_days: number
  lost_book_fee: number
  max_unpaid_penalties: number
}
