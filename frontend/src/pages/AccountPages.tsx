import { Bell, CheckCheck, Upload } from 'lucide-react'
import { useState, type FormEvent } from 'react'
import { Link } from 'react-router'
import { Button } from '../components/ui/Button'
import { Card, PageHeader } from '../components/ui/Card'
import { Badge, EmptyState, ErrorState, Skeleton } from '../components/ui/Feedback'
import { Checkbox, FilterSelect, Input } from '../components/ui/Form'
import { Pagination } from '../components/ui/Table'
import { ApiError, api, query } from '../lib/api'
import { useAuth } from '../lib/auth'
import { formatDateTime, timeAgo } from '../lib/format'
import { useApi, useDocumentTitle } from '../lib/hooks'
import { useTheme, type ThemeChoice } from '../lib/theme'
import { useToast } from '../lib/toast'
import type { AppNotification, Paginated, User } from '../lib/types'

export function NotificationsPage() {
  useDocumentTitle('Notifications')
  const toast = useToast()
  const [filter, setFilter] = useState('')
  const [page, setPage] = useState(1)
  const { data, loading, error, reload } = useApi<Paginated<AppNotification>>(`/notifications${query({ filter, page })}`)

  const markRead = async (n: AppNotification) => {
    if (n.read_at) return
    await api.post(`/notifications/${n.id}/read`).catch(() => undefined)
    window.dispatchEvent(new Event('notifications:changed'))
    reload()
  }
  const markAll = async () => {
    try {
      const res = await api.post<{ message: string }>('/notifications/read-all')
      toast.success(res.message)
      window.dispatchEvent(new Event('notifications:changed'))
      reload()
    } catch (e) { toast.error(e) }
  }

  return (
    <div>
      <PageHeader title="Notifications" description="Historique de toutes vos notifications."
        actions={<>
          <FilterSelect label="Filtrer" value={filter} onChange={(v) => { setFilter(v); setPage(1) }}><option value="">Toutes</option><option value="non_lues">Non lues</option></FilterSelect>
          <Button variant="secondary" icon={<CheckCheck className="size-4" />} onClick={markAll}>Tout marquer comme lu</Button>
        </>} />
      {error && <ErrorState message={error.message} onRetry={reload} />}
      <Card padded={false}>
        {loading && !data && <div className="space-y-3 p-5">{Array.from({ length: 5 }).map((_, i) => <Skeleton key={i} className="h-14" />)}</div>}
        {data?.data.length === 0 && <EmptyState icon={<Bell className="size-6" />} title="Aucune notification" />}
        <ul className="divide-y divide-line">
          {data?.data.map((n) => (
            <li key={n.id} className={`flex gap-4 px-5 py-4 ${n.read_at ? '' : 'bg-brand-50/50 dark:bg-brand-500/10'}`}>
              <span className={`mt-1.5 size-2 shrink-0 rounded-full ${n.read_at ? 'bg-transparent' : 'bg-brand-600'}`} aria-hidden />
              <div className="min-w-0 flex-1">
                <p className="font-medium text-ink">{n.data.title} {!n.read_at && <span className="sr-only">(non lue)</span>}</p>
                <p className="mt-0.5 text-sm text-ink-2">{n.data.message}</p>
                <p className="mt-1 text-xs text-ink-3" title={formatDateTime(n.created_at)}>{timeAgo(n.created_at)}</p>
              </div>
              <div className="flex shrink-0 flex-col items-end gap-2">
                {n.data.link && <Link to={n.data.link} onClick={() => markRead(n)} className="text-sm font-medium text-brand-600 hover:underline">Voir</Link>}
                {!n.read_at && <button onClick={() => markRead(n)} className="text-xs text-ink-3 hover:text-ink">Marquer comme lue</button>}
              </div>
            </li>
          ))}
        </ul>
      </Card>
      <Pagination page={data} onChange={setPage} />
    </div>
  )
}

export function ProfilePage() {
  useDocumentTitle('Mon profil')
  const { user, setUser } = useAuth()
  const toast = useToast()
  const member = user?.member
  const [form, setForm] = useState({
    first_name: member?.first_name ?? '', last_name: member?.last_name ?? '', name: user?.name ?? '',
    email: user?.email ?? '', phone: user?.phone ?? member?.phone ?? '', address: member?.address ?? '',
  })
  const [error, setError] = useState<ApiError | null>(null)
  const [busy, setBusy] = useState(false)
  if (!user) return null
  const set = (k: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement>) => setForm({ ...form, [k]: e.target.value })

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    setBusy(true)
    setError(null)
    try {
      const res = await api.put<{ user: User }>('/profile', form)
      setUser(res.user)
      toast.success('Profil mis à jour.')
    } catch (err) {
      if (err instanceof ApiError) setError(err)
      toast.error(err)
    } finally { setBusy(false) }
  }

  const uploadPhoto = async (file: File) => {
    const data = new FormData()
    data.append('photo', file)
    try {
      const res = await api.post<{ user: User }>('/profile/photo', data)
      setUser(res.user)
      toast.success('Photo mise à jour.')
    } catch (err) { toast.error(err) }
  }

  return (
    <div className="max-w-3xl">
      <PageHeader title="Mon profil" description={`Compte ${user.role_label.toLowerCase()}`} />
      <Card>
        <form onSubmit={submit} className="space-y-4" noValidate>
          {member ? (
            <div className="grid gap-4 sm:grid-cols-2">
              <Input label="Prénom" required value={form.first_name} onChange={set('first_name')} error={error?.field('first_name')} />
              <Input label="Nom" required value={form.last_name} onChange={set('last_name')} error={error?.field('last_name')} />
            </div>
          ) : (
            <Input label="Nom complet" required value={form.name} onChange={set('name')} error={error?.field('name')} />
          )}
          <div className="grid gap-4 sm:grid-cols-2">
            <Input label="Adresse e-mail" type="email" required value={form.email} onChange={set('email')} error={error?.field('email')} />
            <Input label="Téléphone" type="tel" value={form.phone} onChange={set('phone')} error={error?.field('phone')} />
          </div>
          {member && <Input label="Adresse" value={form.address} onChange={set('address')} error={error?.field('address')} />}
          <div className="flex justify-end"><Button type="submit" loading={busy}>Enregistrer</Button></div>
        </form>
      </Card>
      {member && (
        <Card title="Photo de la carte d'adhérent" className="mt-6">
          <div className="flex items-center gap-4">
            {member.photo_url ? <img src={member.photo_url} alt="Votre photo" className="size-16 rounded-xl object-cover" /> : <div className="flex size-16 items-center justify-center rounded-xl bg-surface-3 text-ink-3">?</div>}
            <label className="inline-flex cursor-pointer items-center gap-2 rounded-lg border border-line px-4 py-2 text-sm font-medium text-ink hover:bg-surface-3">
              <Upload className="size-4" /> Choisir une photo
              <input type="file" accept="image/jpeg,image/png,image/webp" className="sr-only" onChange={(e) => e.target.files?.[0] && uploadPhoto(e.target.files[0])} />
            </label>
            <span className="text-xs text-ink-3">JPG, PNG ou WEBP · 2 Mo max.</span>
          </div>
        </Card>
      )}
    </div>
  )
}

export function AccountSettingsPage() {
  useDocumentTitle('Paramètres du compte')
  const { user, setUser } = useAuth()
  const { theme, setTheme } = useTheme()
  const toast = useToast()
  const [pwd, setPwd] = useState({ current_password: '', password: '', password_confirmation: '' })
  const [pwdError, setPwdError] = useState<ApiError | null>(null)
  const [busy, setBusy] = useState(false)
  if (!user) return null

  const savePrefs = async (changes: Partial<{ theme: ThemeChoice; email_notifications: boolean }>) => {
    const next = { theme: (changes.theme ?? theme) as ThemeChoice, email_notifications: changes.email_notifications ?? user.email_notifications }
    if (changes.theme) setTheme(changes.theme)
    try {
      const res = await api.put<{ user: User }>('/profile/preferences', next)
      setUser(res.user)
      toast.success('Préférences enregistrées.')
    } catch (e) { toast.error(e) }
  }

  const changePassword = async (e: FormEvent) => {
    e.preventDefault()
    setBusy(true)
    setPwdError(null)
    try {
      await api.put('/profile/password', pwd)
      setPwd({ current_password: '', password: '', password_confirmation: '' })
      toast.success('Mot de passe modifié.')
    } catch (err) {
      if (err instanceof ApiError) setPwdError(err)
    } finally { setBusy(false) }
  }

  return (
    <div className="max-w-3xl space-y-6">
      <PageHeader title="Paramètres" description="Apparence, notifications et sécurité de votre compte." />
      <Card title="Apparence">
        <div className="grid gap-3 sm:grid-cols-3" role="radiogroup" aria-label="Thème">
          {([['light', 'Clair'], ['dark', 'Sombre'], ['system', 'Comme le système']] as const).map(([value, label]) => (
            <button key={value} role="radio" aria-checked={theme === value} onClick={() => savePrefs({ theme: value })}
              className={`rounded-lg border px-4 py-3 text-left text-sm font-medium ${theme === value ? 'border-brand-500 bg-brand-50 text-brand-700 dark:bg-brand-500/15 dark:text-brand-200' : 'border-line text-ink hover:bg-surface-2'}`}>
              {label}
            </button>
          ))}
        </div>
      </Card>
      <Card title="Notifications">
        <Checkbox label="Recevoir aussi les notifications par e-mail (rappels, réservations disponibles, retards…)" checked={user.email_notifications} onChange={(e) => savePrefs({ email_notifications: e.target.checked })} />
        <p className="mt-2 text-xs text-ink-3">Les notifications restent toujours visibles dans l'application.</p>
      </Card>
      <Card title="Changer le mot de passe">
        <form onSubmit={changePassword} className="space-y-4" noValidate>
          <Input label="Mot de passe actuel" type="password" autoComplete="current-password" required value={pwd.current_password} onChange={(e) => setPwd({ ...pwd, current_password: e.target.value })} error={pwdError?.field('current_password')} />
          <div className="grid gap-4 sm:grid-cols-2">
            <Input label="Nouveau mot de passe" type="password" autoComplete="new-password" required value={pwd.password} onChange={(e) => setPwd({ ...pwd, password: e.target.value })} error={pwdError?.field('password')} hint="8 caractères minimum, lettres et chiffres." />
            <Input label="Confirmation" type="password" autoComplete="new-password" required value={pwd.password_confirmation} onChange={(e) => setPwd({ ...pwd, password_confirmation: e.target.value })} />
          </div>
          <div className="flex justify-end"><Button type="submit" loading={busy}>Modifier le mot de passe</Button></div>
        </form>
      </Card>
      <p className="text-xs text-ink-3">Rôle : <Badge tone="brand">{user.role_label}</Badge></p>
    </div>
  )
}
