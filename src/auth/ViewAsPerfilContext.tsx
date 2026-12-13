import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react'
import { useAuth } from '@/auth/AuthContext'
import { PERFIS_ADMIN } from '@/types/admin'
import type { Perfil } from '@/lib/acesso'

const STORAGE_KEY = 'salesiq_view_as_perfil'

const PERFIS_VALIDOS = new Set(PERFIS_ADMIN.map((p) => p.value))

function lerStorage(): string | null {
  try {
    const v = sessionStorage.getItem(STORAGE_KEY)
    if (v && PERFIS_VALIDOS.has(v as typeof PERFIS_ADMIN[number]['value'])) return v
  } catch { /* ignore */ }
  return null
}

type ViewAsState = {
  /** Perfil real da sessão (nunca sobrescrito) */
  perfilReal: string | null
  /** Perfil em visualização; null = visão real */
  viewAsPerfil: string | null
  /** Perfil efetivo usado por menus/permisões na UI */
  perfilEfetivo: string | null
  isViewingAs: boolean
  podeViewAs: boolean
  setViewAsPerfil: (perfil: string | null) => void
  limparViewAs: () => void
  opcoesPerfil: readonly { value: string; label: string; desc: string }[]
}

const ViewAsPerfilContext = createContext<ViewAsState | null>(null)

export function ViewAsPerfilProvider({ children }: { children: ReactNode }) {
  const { user } = useAuth()
  const perfilReal = user?.perfil ?? null
  const podeViewAs = perfilReal === 'admin'

  const [viewAsPerfil, setViewAsState] = useState<string | null>(() => lerStorage())

  // Só admin mantém / aplica view-as; limpa ao sair da sessão
  useEffect(() => {
    if (!podeViewAs) {
      if (viewAsPerfil) {
        setViewAsState(null)
        try { sessionStorage.removeItem(STORAGE_KEY) } catch { /* ignore */ }
      }
      return
    }
    const salvo = lerStorage()
    if (salvo !== viewAsPerfil) setViewAsState(salvo)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [podeViewAs, user?.id])

  const setViewAsPerfil = useCallback((perfil: string | null) => {
    if (!podeViewAs) return
    const next = perfil && PERFIS_VALIDOS.has(perfil as typeof PERFIS_ADMIN[number]['value']) && perfil !== 'admin'
      ? perfil
      : null
    setViewAsState(next)
    try {
      if (next) sessionStorage.setItem(STORAGE_KEY, next)
      else sessionStorage.removeItem(STORAGE_KEY)
    } catch { /* ignore */ }
  }, [podeViewAs])

  const limparViewAs = useCallback(() => setViewAsPerfil(null), [setViewAsPerfil])

  const perfilEfetivo = (podeViewAs && viewAsPerfil ? viewAsPerfil : perfilReal) as Perfil | null
  const isViewingAs = Boolean(podeViewAs && viewAsPerfil && viewAsPerfil !== perfilReal)

  const value = useMemo<ViewAsState>(
    () => ({
      perfilReal,
      viewAsPerfil: isViewingAs ? viewAsPerfil : null,
      perfilEfetivo,
      isViewingAs,
      podeViewAs,
      setViewAsPerfil,
      limparViewAs,
      opcoesPerfil: PERFIS_ADMIN.filter((p) => p.value !== 'admin'),
    }),
    [perfilReal, viewAsPerfil, perfilEfetivo, isViewingAs, podeViewAs, setViewAsPerfil, limparViewAs]
  )

  return <ViewAsPerfilContext.Provider value={value}>{children}</ViewAsPerfilContext.Provider>
}

export function useViewAsPerfil() {
  const ctx = useContext(ViewAsPerfilContext)
  if (!ctx) throw new Error('useViewAsPerfil fora de ViewAsPerfilProvider')
  return ctx
}

/** Safe: retorna nulls se fora do provider (ex.: login) */
export function useViewAsPerfilOptional() {
  return useContext(ViewAsPerfilContext)
}
