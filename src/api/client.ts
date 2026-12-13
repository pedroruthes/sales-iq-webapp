import axios, { type InternalAxiosRequestConfig } from 'axios'

const TOKEN_KEY = 'salesiq_token'
const VIEW_AS_KEY = 'salesiq_view_as_user'

export function getStoredToken(): string | null {
  return localStorage.getItem(TOKEN_KEY)
}

export function setStoredToken(token: string | null) {
  if (token) localStorage.setItem(TOKEN_KEY, token)
  else localStorage.removeItem(TOKEN_KEY)
}

/** E-mail do usuário sob visualização (admin). Lido do sessionStorage. */
export function getViewAsEmail(): string | null {
  try {
    const raw = sessionStorage.getItem(VIEW_AS_KEY)
    if (!raw) return null
    const v = JSON.parse(raw) as { email?: string; perfil?: string }
    if (!v?.email || v.perfil === 'admin') return null
    return String(v.email).trim().toLowerCase() || null
  } catch {
    return null
  }
}

function shouldAttachViewAs(url: string | undefined): boolean {
  if (!url) return true
  const path = url.replace(/^https?:\/\/[^/?#]+/, '').split('?')[0]
  if (path.includes('/api/admin')) return false
  if (path.includes('/api/auth')) return false
  if (path.includes('/api/sessao')) return false
  return true
}

function attachAuthHeaders(config: InternalAxiosRequestConfig): InternalAxiosRequestConfig {
  const token = getStoredToken()
  if (token) config.headers.set('Authorization', `Bearer ${token}`)

  const viewAs = getViewAsEmail()
  if (viewAs && shouldAttachViewAs(config.url)) {
    config.headers.set('x-view-as-email', viewAs)
  } else {
    config.headers.delete('x-view-as-email')
  }
  return config
}

const baseURL =
  import.meta.env.VITE_API_URL
  || (import.meta.env.PROD ? 'https://api.salesiq.app.br' : 'http://localhost:3001')

export const api = axios.create({
  baseURL,
  headers: { 'Content-Type': 'application/json' },
})

api.interceptors.request.use(attachAuthHeaders)

/** Faz axios global (usado nas páginas) apontar para o backend com Bearer. */
export function installAxiosDefaults() {
  axios.defaults.baseURL = baseURL
  axios.interceptors.request.use(attachAuthHeaders)
  axios.interceptors.response.use(
    (r) => r,
    (error) => {
      if (error?.response?.status === 401) {
        const path = window.location.pathname
        if (!path.startsWith('/login') && !path.startsWith('/api/auth')) {
          setStoredToken(null)
          if (!window.location.pathname.startsWith('/login')) {
            window.location.assign('/login')
          }
        }
      }
      return Promise.reject(error)
    }
  )
}
