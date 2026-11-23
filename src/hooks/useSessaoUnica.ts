import { useEffect, useRef } from 'react'
import { useSession, signOut } from '@/lib/next-auth-react'
import axios from 'axios'

const STORAGE_KEY = 'salesiq_session_token'
const CHECK_INTERVAL = 30 * 1000

/** Persiste entre remounts do layout (troca de rota). */
let sessaoRegistradaGlobal = false
let tokenGlobal: string | null = null
/** Evita múltiplos intervals quando AppShell + DashboardLayout montam juntos. */
let intervalListeners = 0
let sharedInterval: ReturnType<typeof setInterval> | null = null

export function useSessaoUnica() {
  const { data: session, status } = useSession()
  const tokenRef = useRef<string | null>(tokenGlobal)

  // Registrar sessão após login
  useEffect(() => {
    if (status !== 'authenticated' || !session?.user || sessaoRegistradaGlobal) return
    sessaoRegistradaGlobal = true

    const registrar = async () => {
      try {
        const tokenSalvo = localStorage.getItem(STORAGE_KEY)

        if (tokenSalvo) {
          const r = await axios.get('/api/sessao', {
            headers: { 'x-session-token': tokenSalvo },
          })
          if (r.data.valida) {
            tokenRef.current = tokenSalvo
            tokenGlobal = tokenSalvo
            return
          }
        }

        const r = await axios.post('/api/sessao', {})
        if (r.data.token) {
          tokenRef.current = r.data.token
          tokenGlobal = r.data.token
          localStorage.setItem(STORAGE_KEY, r.data.token)
        }
      } catch (e: any) {
        if (e?.response?.status === 409) {
          try {
            const r = await axios.post('/api/sessao', { forcar: true })
            if (r.data.token) {
              tokenRef.current = r.data.token
              tokenGlobal = r.data.token
              localStorage.setItem(STORAGE_KEY, r.data.token)
            }
          } catch { /* ignore */ }
        }
      }
    }

    void registrar()
  }, [status, session])

  // Verificar periodicamente (pausa com aba oculta; 1 interval compartilhado)
  useEffect(() => {
    if (status !== 'authenticated') return

    const verificar = async () => {
      if (typeof document !== 'undefined' && document.visibilityState === 'hidden') return
      const token = tokenRef.current ?? tokenGlobal ?? localStorage.getItem(STORAGE_KEY)
      if (!token) return

      try {
        const r = await axios.get('/api/sessao', {
          headers: { 'x-session-token': token },
        })
        if (!r.data.valida && r.data.motivo === 'sessao_invalida') {
          localStorage.removeItem(STORAGE_KEY)
          tokenGlobal = null
          sessaoRegistradaGlobal = false
          await signOut({ callbackUrl: '/login?motivo=sessao_expirada' })
        }
      } catch { /* ignore */ }
    }

    intervalListeners += 1
    if (!sharedInterval) {
      sharedInterval = setInterval(verificar, CHECK_INTERVAL)
    }
    const onVis = () => {
      if (document.visibilityState === 'visible') void verificar()
    }
    document.addEventListener('visibilitychange', onVis)
    return () => {
      intervalListeners = Math.max(0, intervalListeners - 1)
      document.removeEventListener('visibilitychange', onVis)
      if (intervalListeners === 0 && sharedInterval) {
        clearInterval(sharedInterval)
        sharedInterval = null
      }
    }
  }, [status])

  // Limpar sessão ao deslogar
  useEffect(() => {
    if (status === 'unauthenticated') {
      try { void axios.delete('/api/sessao') } catch { /* ignore */ }
      localStorage.removeItem(STORAGE_KEY)
      tokenRef.current = null
      tokenGlobal = null
      sessaoRegistradaGlobal = false
    }
  }, [status])
}
