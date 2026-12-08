import { KeyRound, LogIn, Mail, UserPlus } from 'lucide-react'
import { useEffect, useRef, useState, type FormEvent, type ReactNode } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router'
import { Button } from '../../components/ui/Button'
import { Alert } from '../../components/ui/Feedback'
import { Checkbox, Input, PasswordInput } from '../../components/ui/Form'
import { ApiError, api } from '../../lib/api'
import { homeFor, useAuth } from '../../lib/auth'
import { useDocumentTitle } from '../../lib/hooks'
import { gsap, MQ, motion, useGSAP } from '../../lib/motion'
import { photo } from '../../lib/photos'
import { paymentLabels } from '../../lib/registration'
import { useSettings } from '../../lib/settings'

function AuthShell({ title, subtitle, children, footer }: { title: string; subtitle: string; children: ReactNode; footer?: ReactNode }) {
  const root = useRef<HTMLDivElement>(null)
  const p = photo('salle-lecture')
  // Entrée douce : la photo se dévoile, puis le formulaire
  useGSAP(() => {
    const mm = gsap.matchMedia()
    mm.add(MQ.motion, () => {
      gsap.timeline({ defaults: { ease: motion.ease.expo } })
        .fromTo('[data-auth-photo]', { clipPath: 'inset(0% 100% 0% 0%)' }, { clipPath: 'inset(0% 0% 0% 0%)', duration: 1.3 })
        .from('[data-auth-photo] img', { scale: 1.2, duration: 1.6 }, 0)
        .from('[data-auth-form] > *', { y: 20, opacity: 0, stagger: 0.08, duration: 0.8 }, 0.2)
    })
    return () => mm.revert()
  }, { scope: root })

  return (
    <div ref={root} className="grid min-h-[calc(100vh-4.5rem)] lg:grid-cols-2">
      <div data-auth-photo className="relative hidden overflow-hidden lg:block">
        <img src={p.src} srcSet={p.srcSet} sizes="50vw" alt={p.alt} className="absolute inset-0 h-full w-full object-cover" />
        <div className="absolute inset-0 bg-gradient-to-t from-[#120e0a]/85 via-[#120e0a]/30 to-[#120e0a]/10" aria-hidden />
        <div className="relative flex h-full flex-col justify-end p-12 text-ivory">
          <span className="font-display text-7xl leading-none text-accent-400" aria-hidden>“</span>
          <blockquote className="max-w-md font-display text-3xl italic leading-snug">
            La lecture de tous les bons livres est comme une conversation avec les plus honnêtes gens des siècles passés.
          </blockquote>
          <p className="chapter-label mt-5 text-accent-300">René Descartes — <cite className="not-italic">Discours de la méthode</cite>, 1637</p>
        </div>
      </div>
      <div className="flex items-center justify-center px-4 py-14 sm:px-8">
        <div data-auth-form className="w-full max-w-md">
          <p className="chapter-label text-accent-700 dark:text-accent-400">Votre bibliothèque</p>
          <h1 className="display-md mt-3 text-ink">{title}</h1>
          <p className="mt-3 text-ink-2">{subtitle}</p>
          <div className="mt-10">{children}</div>
          {footer && <div className="mt-8 border-t border-line pt-6 text-center text-sm text-ink-2">{footer}</div>}
        </div>
      </div>
    </div>
  )
}

export function LoginPage() {
  useDocumentTitle('Connexion')
  const { login } = useAuth()
  const navigate = useNavigate()
  const [params] = useSearchParams()
  const [form, setForm] = useState({ email: '', password: '', remember: false })
  const [error, setError] = useState<ApiError | null>(null)
  const [busy, setBusy] = useState(false)

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    setBusy(true)
    setError(null)
    try {
      const user = await login(form.email, form.password, form.remember)
      const redirect = params.get('redirect')
      // Sécurité : on ne redirige que vers une adresse interne de l'application
      navigate(redirect && redirect.startsWith('/') && !redirect.startsWith('//') ? redirect : homeFor(user.role), { replace: true })
    } catch (err) {
      setError(err instanceof ApiError ? err : new ApiError(0, 'Erreur inattendue.'))
    } finally {
      setBusy(false)
    }
  }

  return (
    <AuthShell
      title="Connexion"
      subtitle="Accédez à votre espace personnel."
      footer={<>Pas encore de compte ? <Link to="/inscription" className="font-medium text-brand-600 hover:underline">Inscrivez-vous</Link></>}
    >
      <form onSubmit={submit} className="space-y-4" noValidate>
        {error && !error.field('email') && <Alert tone="danger">{error.message}</Alert>}
        <Input label="Adresse e-mail" type="email" autoComplete="email" required value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} error={error?.field('email')} />
        <PasswordInput label="Mot de passe" autoComplete="current-password" required value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} error={error?.field('password')} />
        <div className="flex items-center justify-between">
          <Checkbox label="Se souvenir de moi" checked={form.remember} onChange={(e) => setForm({ ...form, remember: e.target.checked })} />
          <Link to="/mot-de-passe-oublie" className="text-sm font-medium text-brand-600 hover:underline">Mot de passe oublié ?</Link>
        </div>
        <Button type="submit" className="w-full rounded-full" size="lg" loading={busy} icon={<LogIn className="size-4" />}>Se connecter</Button>
      </form>
      {SHOW_DEMO_ACCOUNTS && <DemoAccounts onPick={(email, password) => setForm({ ...form, email, password })} />}
    </AuthShell>
  )
}

// Comptes de démonstration : affichés en développement, et en production seulement si VITE_DEMO_ACCOUNTS=true
// (site de présentation du projet). Attention : leurs mots de passe deviennent alors publics.
const SHOW_DEMO_ACCOUNTS = import.meta.env.DEV || import.meta.env.VITE_DEMO_ACCOUNTS === 'true'

function DemoAccounts({ onPick }: { onPick: (email: string, password: string) => void }) {
  const accounts = [
    ['Administrateur', 'admin@bibliohub.ma', 'Admin@2026'],
    ['Bibliothécaire', 'bibliothecaire1@bibliohub.ma', 'Biblio@2026'],
    ['Adhérent', 'adherent@bibliohub.ma', 'Adherent@2026'],
  ]
  return (
    <div className="mt-8 rounded-xl border border-dashed border-line p-4">
      <p className="chapter-label text-accent-700 dark:text-accent-400">Comptes de démonstration{import.meta.env.DEV ? ' (développement)' : ''}</p>
      <div className="mt-2 grid gap-2 sm:grid-cols-3">
        {accounts.map(([role, email, password]) => (
          <button key={email} type="button" onClick={() => onPick(email, password)} className="rounded-xl border border-line px-3 py-2 text-left text-sm hover:border-brand-300 hover:bg-surface-2">
            <span className="block font-medium text-ink">{role}</span>
            <span className="block truncate text-xs text-ink-3">{email}</span>
          </button>
        ))}
      </div>
    </div>
  )
}

export function RegisterPage() {
  useDocumentTitle('Inscription')
  const [method, setMethod] = useState('cash')
  const [proof, setProof] = useState<File | null>(null)
  const token = window.location.hash.slice(1)
  const [status, setStatus] = useState<{ status: string; payment_status: string; reason: string | null } | null>(null)
  const [refresh, setRefresh] = useState(0)
  const { settings } = useSettings()
  const navigate = useNavigate()
  const [form, setForm] = useState({ first_name: '', last_name: '', email: '', phone: '', address: '', password: '', password_confirmation: '' })
  const [error, setError] = useState<ApiError | null>(null)
  const [busy, setBusy] = useState(false)
  useEffect(() => {
    if (!token) return
    let active = true
    api.post<NonNullable<typeof status>>('/registration-status', { token })
      .then(result => { if (active) setStatus(result) })
      .catch(err => { if (active) setError(err) })
    return () => { active = false }
  }, [token, refresh])
  const set = (key: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement>) => setForm({ ...form, [key]: e.target.value })

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    setBusy(true)
    setError(null)
    try {
      const body = new FormData()
      Object.entries(form).forEach(([key, value]) => body.append(key, value))
      body.append('method', method)
      if (method === 'transfer' && proof) body.append('proof', proof)
      const result = await api.post<{token: string}>('/register', body)
      navigate('/inscription#' + result.token, { replace: true })
    } catch (err) {
      setError(err instanceof ApiError ? err : new ApiError(0, 'Erreur inattendue.'))
    } finally {
      setBusy(false)
    }
  }

  if (token) return <AuthShell title="Suivi de votre demande" subtitle="Conservez ce lien personnel pour consulter votre dossier.">
    <div className="space-y-4" aria-live="polite">
      {status?.status === 'pending' && <p>Votre demande d'inscription a bien été reçue. Votre compte sera activé après confirmation du paiement et validation par notre équipe.</p>}
      {status?.status === 'approved' && <p>Inscription approuvée. <Link to="/connexion">Connectez-vous</Link> pour accéder à votre carte.</p>}
      {status?.status === 'rejected' && <p>Demande refusée. {status.reason} · {status.payment_status === 'confirmed' ? 'Contactez le guichet pour votre paiement.' : <a href="/inscription">Soumettre une nouvelle demande avec les mêmes identifiants</a>}</p>}
      {status && <p>Paiement · {paymentLabels[status.payment_status]}</p>}
      {error && <Alert tone="danger">{error.message}</Alert>}
      <Button onClick={() => { setError(null); setRefresh(v => v + 1) }}>Actualiser</Button>
    </div>
  </AuthShell>

  return (
    <AuthShell
      title="Créer un compte"
      subtitle={`Adhésion de ${settings.membership_duration_months} mois · ${settings.membership_fee} MAD`}
      footer={<>Déjà inscrit ? <Link to="/connexion" className="font-medium text-brand-600 hover:underline">Connectez-vous</Link></>}
    >
      <form onSubmit={submit} className="space-y-4" noValidate>
        {error && Object.keys(error.errors).length === 0 && <Alert tone="danger">{error.message}</Alert>}
        <div className="grid gap-4 sm:grid-cols-2">
          <Input label="Prénom" required autoComplete="given-name" value={form.first_name} onChange={set('first_name')} error={error?.field('first_name')} />
          <Input label="Nom" required autoComplete="family-name" value={form.last_name} onChange={set('last_name')} error={error?.field('last_name')} />
        </div>
        <Input label="Adresse e-mail" type="email" required autoComplete="email" value={form.email} onChange={set('email')} error={error?.field('email')} />
        <div className="grid gap-4 sm:grid-cols-2">
          <Input label="Téléphone" type="tel" autoComplete="tel" value={form.phone} onChange={set('phone')} error={error?.field('phone')} />
          <Input label="Adresse" autoComplete="street-address" value={form.address} onChange={set('address')} error={error?.field('address')} />
        </div>
        <PasswordInput label="Mot de passe" required autoComplete="new-password" value={form.password} onChange={set('password')} error={error?.field('password')} hint="8 caractères minimum, avec des lettres et des chiffres." />
        <PasswordInput label="Confirmer le mot de passe" required autoComplete="new-password" value={form.password_confirmation} onChange={set('password_confirmation')} />
        <label className="block">Mode de paiement
          <select className="block w-full rounded-xl border border-line bg-surface p-3" value={method} onChange={e => setMethod(e.target.value)}>
            <option value="cash">Espèces au guichet</option><option value="transfer" disabled={!settings.bank_details}>Virement bancaire</option>
          </select>
        </label>
        {method === 'cash' ? <p>Réglez {settings.membership_fee} MAD au guichet de la bibliothèque.</p> :
          <><p>{settings.bank_details}</p><Input label="Justificatif de paiement (PDF, JPG ou PNG, 512 Ko maximum)" type="file" accept="application/pdf,image/jpeg,image/png" onChange={e => setProof(e.target.files?.[0] ?? null)} error={error?.field('proof')} /></>}
        {error?.field('method') && <Alert tone="danger">{error.field('method')}</Alert>}
        <Button type="submit" className="w-full rounded-full" size="lg" loading={busy} icon={<UserPlus className="size-4" />}>Créer mon compte</Button>
      </form>
    </AuthShell>
  )
}

export function ForgotPasswordPage() {
  useDocumentTitle('Mot de passe oublié')
  const [email, setEmail] = useState('')
  const [message, setMessage] = useState<string | null>(null)
  const [error, setError] = useState<ApiError | null>(null)
  const [busy, setBusy] = useState(false)

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    setBusy(true)
    setError(null)
    try {
      const res = await api.post<{ message: string }>('/forgot-password', { email })
      setMessage(res.message)
    } catch (err) {
      setError(err instanceof ApiError ? err : new ApiError(0, 'Erreur inattendue.'))
    } finally {
      setBusy(false)
    }
  }

  return (
    <AuthShell title="Mot de passe oublié" subtitle="Indiquez votre adresse e-mail : nous vous enverrons un lien pour choisir un nouveau mot de passe." footer={<Link to="/connexion" className="font-medium text-brand-600 hover:underline">Retour à la connexion</Link>}>
      {message ? <Alert tone="success" title="Vérifiez votre boîte e-mail">{message}</Alert> : (
        <form onSubmit={submit} className="space-y-4" noValidate>
          {error && !error.field('email') && <Alert tone="danger">{error.message}</Alert>}
          <Input label="Adresse e-mail" type="email" required autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} error={error?.field('email')} />
          <Button type="submit" className="w-full rounded-full" size="lg" loading={busy} icon={<Mail className="size-4" />}>Envoyer le lien</Button>
        </form>
      )}
    </AuthShell>
  )
}

export function ResetPasswordPage() {
  useDocumentTitle('Nouveau mot de passe')
  const [params] = useSearchParams()
  const navigate = useNavigate()
  const [form, setForm] = useState({ password: '', password_confirmation: '' })
  const [error, setError] = useState<ApiError | null>(null)
  const [done, setDone] = useState(false)
  const [busy, setBusy] = useState(false)
  const token = params.get('token') ?? ''
  const email = params.get('email') ?? ''

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    setBusy(true)
    setError(null)
    try {
      await api.post('/reset-password', { token, email, ...form })
      setDone(true)
      setTimeout(() => navigate('/connexion'), 2500)
    } catch (err) {
      setError(err instanceof ApiError ? err : new ApiError(0, 'Erreur inattendue.'))
    } finally {
      setBusy(false)
    }
  }

  return (
    <AuthShell title="Choisir un nouveau mot de passe" subtitle={email ? `Compte : ${email}` : 'Lien de réinitialisation'}>
      {!token || !email ? <Alert tone="danger">Ce lien est incomplet. Demandez un nouveau lien depuis « Mot de passe oublié ».</Alert> : done ? (
        <Alert tone="success" title="Mot de passe modifié">Vous allez être redirigé vers la page de connexion…</Alert>
      ) : (
        <form onSubmit={submit} className="space-y-4" noValidate>
          {error && (error.field('email') || Object.keys(error.errors).length === 0) && <Alert tone="danger">{error.field('email') ?? error.message}</Alert>}
          <PasswordInput label="Nouveau mot de passe" required autoComplete="new-password" value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} error={error?.field('password')} hint="8 caractères minimum, avec des lettres et des chiffres." />
          <PasswordInput label="Confirmer le mot de passe" required autoComplete="new-password" value={form.password_confirmation} onChange={(e) => setForm({ ...form, password_confirmation: e.target.value })} />
          <Button type="submit" className="w-full rounded-full" size="lg" loading={busy} icon={<KeyRound className="size-4" />}>Enregistrer</Button>
        </form>
      )}
    </AuthShell>
  )
}
