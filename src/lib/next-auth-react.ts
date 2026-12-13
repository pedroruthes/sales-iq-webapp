import { useMemo } from 'react'
import { useAuth } from '@/auth/AuthContext'
import { useViewAsPerfilOptional } from '@/auth/ViewAsPerfilContext'
import { api, setStoredToken } from '@/api/client'
import type { ReactNode } from 'react'

/** Compat next-auth/react useSession — aplica perfil de visualização do admin na UI */
export function useSession() {
  const { user, loading } = useAuth()
  const viewAs = useViewAsPerfilOptional()
  const perfilEfetivo = viewAs?.perfilEfetivo

  return useMemo(
    () => ({
      data: user
        ? {
            user: {
              ...user,
              name: user.name,
              email: user.email,
              // Menus/permisões da UI usam o perfil efetivo (view-as)
              perfil: (perfilEfetivo ?? user.perfil) as typeof user.perfil,
              perfilReal: user.perfil,
            },
          }
        : null,
      status: (loading ? 'loading' : user ? 'authenticated' : 'unauthenticated') as
        | 'loading'
        | 'authenticated'
        | 'unauthenticated',
    }),
    [user, loading, perfilEfetivo]
  )
}

export async function signIn(
  _provider: string,
  opts: { email?: string; password?: string; redirect?: boolean }
) {
  try {
    const { data } = await api.post('/api/auth/login', {
      email: opts.email,
      password: opts.password,
    })
    setStoredToken(data.token)
    return { ok: true as const, error: undefined }
  } catch (e: any) {
    return {
      ok: false as const,
      error: e?.response?.data?.error || 'CredentialsSignin',
    }
  }
}

export async function signOut(opts?: { callbackUrl?: string; redirect?: boolean }) {
  try {
    await api.post('/api/auth/logout')
  } catch {
    /* ignore */
  }
  try {
    localStorage.removeItem('salesiq_session_token')
  } catch {
    /* ignore */
  }
  setStoredToken(null)
  // Full navigation ensures AuthContext remounts with user=null
  // (SPA navigate alone leaves in-memory user and RedirectIfAuth bounces back)
  window.location.assign(opts?.callbackUrl || '/login')
}

export function SessionProvider({ children }: { children: ReactNode }) {
  return children as any
}
