// Client HTTP pour l'API Laravel.
// - Les cookies de session sont envoyés automatiquement (même origine grâce au proxy Vite).
// - Pour les requêtes qui modifient des données, on envoie le jeton CSRF lu dans le cookie XSRF-TOKEN.

export class ApiError extends Error {
  status: number
  errors: Record<string, string[]>

  constructor(status: number, message: string, errors: Record<string, string[]> = {}) {
    super(message)
    this.status = status
    this.errors = errors
  }

  // Premier message d'erreur d'un champ (pour l'afficher sous l'input)
  field(name: string): string | undefined {
    return this.errors[name]?.[0]
  }
}

function readCookie(name: string): string | null {
  const match = document.cookie.match(new RegExp('(^|;\\s*)' + name + '=([^;]*)'))
  return match ? decodeURIComponent(match[2]) : null
}

let csrfReady: Promise<void> | null = null

async function ensureCsrf(): Promise<void> {
  if (readCookie('XSRF-TOKEN')) return
  csrfReady ??= fetch('/sanctum/csrf-cookie', { credentials: 'same-origin' }).then(() => {
    csrfReady = null
  })
  await csrfReady
}

// Appelée quand la session a expiré (401) : l'application revient à l'écran de connexion.
let onUnauthorized: (() => void) | null = null
export function setUnauthorizedHandler(handler: () => void) {
  onUnauthorized = handler
}

type Method = 'GET' | 'POST' | 'PUT' | 'DELETE'

async function request<T>(method: Method, url: string, body?: unknown, retry = true): Promise<T> {
  const headers: Record<string, string> = { Accept: 'application/json' }
  let payload: BodyInit | undefined

  if (method !== 'GET') {
    await ensureCsrf()
    headers['X-XSRF-TOKEN'] = readCookie('XSRF-TOKEN') ?? ''
  }
  if (body instanceof FormData) {
    payload = body
  } else if (body !== undefined) {
    headers['Content-Type'] = 'application/json'
    payload = JSON.stringify(body)
  }

  let response: Response
  try {
    response = await fetch('/api' + url, { method, headers, body: payload, credentials: 'same-origin' })
  } catch {
    throw new ApiError(0, 'Impossible de contacter le serveur. Vérifiez votre connexion ou que l\'API Laravel est démarrée.')
  }

  // Jeton CSRF expiré : on en redemande un et on réessaie une fois
  if (response.status === 419 && retry) {
    document.cookie = 'XSRF-TOKEN=; Max-Age=0; path=/'
    return request<T>(method, url, body, false)
  }

  if (response.status === 204) return undefined as T
  const data = await response.json().catch(() => ({}))

  if (!response.ok) {
    if (response.status === 401 && onUnauthorized && !url.startsWith('/user') && !url.startsWith('/login')) {
      onUnauthorized()
    }
    const message =
      data.message ||
      (response.status >= 500 ? 'Une erreur est survenue sur le serveur. Réessayez plus tard.' : 'La requête a échoué.')
    throw new ApiError(response.status, message, data.errors ?? {})
  }
  return data as T
}

export const api = {
  get: <T>(url: string) => request<T>('GET', url),
  post: <T>(url: string, body?: unknown) => request<T>('POST', url, body),
  put: <T>(url: string, body?: unknown) => request<T>('PUT', url, body),
  delete: <T>(url: string) => request<T>('DELETE', url),
}

// Construit une chaîne de requête en ignorant les valeurs vides : { q: 'abc', page: 2 } -> "?q=abc&page=2"
export function query(params: Record<string, string | number | boolean | null | undefined>): string {
  const search = new URLSearchParams()
  Object.entries(params).forEach(([key, value]) => {
    if (value !== '' && value !== null && value !== undefined && value !== false) search.set(key, String(value))
  })
  const s = search.toString()
  return s ? '?' + s : ''
}

// Téléchargement de fichier (export CSV, PDF, Excel) avec les cookies de session
export async function download(url: string, fallbackName: string): Promise<void> {
  const response = await fetch('/api' + url, { credentials: 'same-origin', headers: { Accept: '*/*' } })
  if (!response.ok) {
    const data = await response.json().catch(() => ({}))
    throw new ApiError(response.status, data.message ?? 'Le téléchargement a échoué.')
  }
  const disposition = response.headers.get('Content-Disposition') ?? ''
  const name = /filename="?([^";]+)"?/.exec(disposition)?.[1] ?? fallbackName
  const blob = await response.blob()
  const link = document.createElement('a')
  link.href = URL.createObjectURL(blob)
  link.download = name
  link.click()
  URL.revokeObjectURL(link.href)
}
