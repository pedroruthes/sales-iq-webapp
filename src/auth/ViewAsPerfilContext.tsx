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
import type { Perfil } from '@/lib/acesso'
import type { SessionUser } from '@/types'

const STORAGE_KEY = 'salesiq_view_as_user'

export type ViewAsUser = {
  id: string
  nome: string
  email: string
  perfil: string
  idTenant: number | null
  idTenants?: number[]
  codigoFilialPadrao: string | null
  codigoVendedor: string | null
  filiaisAcesso: string[]
  /** true = acesso a todas as lojas do tenant (backend resolve) */
  herdarFiliaisAdmin: boolean
}

function lerStorage(): ViewAsUser | null {
  try {
    const raw = sessionStorage.getItem(STORAGE_KEY)
    if (!raw) return null
    const v = JSON.parse(raw) as ViewAsUser
    if (!v?.id || !v?.perfil || !v?.email) return null
    return {
      ...v,
      filiaisAcesso: Array.isArray(v.filiaisAcesso) ? v.filiaisAcesso : [],
      herdarFiliaisAdmin: Boolean(v.herdarFiliaisAdmin),
    }
  } catch {
    return null
  }
}

type ViewAsState = {
  perfilReal: string | null
  viewAsUser: ViewAsUser | null
  /** @deprecated use viewAsUser.perfil */
  viewAsPerfil: string | null
  perfilEfetivo: string | null
  userEfetivo: Partial<SessionUser> | null
  isViewingAs: boolean
  podeViewAs: boolean
  setViewAsUser: (user: ViewAsUser | null) => void
  /** Compat: limpa a visualização */
  setViewAsPerfil: (perfil: string | null) => void
  limparViewAs: () => void
}

const ViewAsPerfilContext = createContext<ViewAsState | null>(null)

export function ViewAsPerfilProvider({ children }: { children: ReactNode }) {
  const { user } = useAuth()
  const perfilReal = user?.perfil ?? null
  const podeViewAs = perfilReal === 'admin'

  const [viewAsUser, setViewAsState] = useState<ViewAsUser | null>(() => lerStorage())

  useEffect(() => {
    if (!podeViewAs) {
      if (viewAsUser) {
        setViewAsState(null)
        try { sessionStorage.removeItem(STORAGE_KEY) } catch { /* ignore */ }
      }
      return
    }
    const salvo = lerStorage()
    setViewAsState(salvo)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [podeViewAs, user?.id])

  const setViewAsUser = useCallback((next: ViewAsUser | null) => {
    if (!podeViewAs) return
    const valor = next && next.perfil !== 'admin' && next.email ? next : null
    setViewAsState(valor)
    try {
      if (valor) sessionStorage.setItem(STORAGE_KEY, JSON.stringify(valor))
      else sessionStorage.removeItem(STORAGE_KEY)
    } catch { /* ignore */ }
  }, [podeViewAs])

  const limparViewAs = useCallback(() => setViewAsUser(null), [setViewAsUser])

  // Compat antiga: setViewAsPerfil(null) limpa; string ignorada (agora é por usuário)
  const setViewAsPerfil = useCallback((perfil: string | null) => {
    if (!perfil) limparViewAs()
  }, [limparViewAs])

  const isViewingAs = Boolean(podeViewAs && viewAsUser)
  const perfilEfetivo = (isViewingAs && viewAsUser ? viewAsUser.perfil : perfilReal) as Perfil | null

  const userEfetivo = useMemo((): Partial<SessionUser> | null => {
    if (!isViewingAs || !viewAsUser || !user) return null
    // filiais: lista do usuário (se vazia / herdar, o /api/filiais com header resolve)
    return {
      id: viewAsUser.id,
      name: viewAsUser.nome,
      email: viewAsUser.email,
      perfil: viewAsUser.perfil as SessionUser['perfil'],
      idTenant: viewAsUser.idTenant,
      idTenants: viewAsUser.idTenants,
      codigoFilialPadrao: viewAsUser.codigoFilialPadrao,
      codigoVendedor: viewAsUser.codigoVendedor,
      filiaisAcesso: viewAsUser.filiaisAcesso,
    }
  }, [isViewingAs, viewAsUser, user])

  const value = useMemo<ViewAsState>(
    () => ({
      perfilReal,
      viewAsUser: isViewingAs ? viewAsUser : null,
      viewAsPerfil: isViewingAs && viewAsUser ? viewAsUser.perfil : null,
      perfilEfetivo,
      userEfetivo,
      isViewingAs,
      podeViewAs,
      setViewAsUser,
      setViewAsPerfil,
      limparViewAs,
    }),
    [
      perfilReal, viewAsUser, perfilEfetivo, userEfetivo,
      isViewingAs, podeViewAs, setViewAsUser, setViewAsPerfil, limparViewAs,
    ]
  )

  return <ViewAsPerfilContext.Provider value={value}>{children}</ViewAsPerfilContext.Provider>
}

export function useViewAsPerfil() {
  const ctx = useContext(ViewAsPerfilContext)
  if (!ctx) throw new Error('useViewAsPerfil fora de ViewAsPerfilProvider')
  return ctx
}

export function useViewAsPerfilOptional() {
  return useContext(ViewAsPerfilContext)
}
