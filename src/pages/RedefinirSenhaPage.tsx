import { useEffect, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { BarChart3, Eye, EyeOff, Lock, CheckCircle2, AlertCircle } from 'lucide-react'
import { api } from '@/api/client'
import { EMAIL_SUPORTE } from '@/lib/contato'

export default function RedefinirSenhaPage() {
  const [params] = useSearchParams()
  const token = (params.get('token') ?? '').trim()
  const navigate = useNavigate()

  const [checando, setChecando] = useState(true)
  const [tokenOk, setTokenOk] = useState(false)
  const [emailMascarado, setEmailMascarado] = useState('')
  const [erroToken, setErroToken] = useState('')

  const [senha, setSenha] = useState('')
  const [confirma, setConfirma] = useState('')
  const [verSenha, setVerSenha] = useState(false)
  const [enviando, setEnviando] = useState(false)
  const [erro, setErro] = useState('')
  const [ok, setOk] = useState(false)

  useEffect(() => {
    if (!token) {
      setChecando(false)
      setErroToken('Link inválido. Solicite uma nova recuperação de senha.')
      return
    }
    let cancel = false
    api.get('/api/auth/reset-password', { params: { token } })
      .then((r) => {
        if (cancel) return
        setTokenOk(true)
        const em = String(r.data?.email ?? '')
        setEmailMascarado(em ? mascararEmail(em) : '')
      })
      .catch((e) => {
        if (cancel) return
        const msg = e?.response?.data?.error || 'Link inválido ou expirado'
        setErroToken(msg)
      })
      .finally(() => { if (!cancel) setChecando(false) })
    return () => { cancel = true }
  }, [token])

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault()
    setErro('')
    if (senha.length < 8) {
      setErro('A senha deve ter pelo menos 8 caracteres')
      return
    }
    if (senha !== confirma) {
      setErro('As senhas não coincidem')
      return
    }
    setEnviando(true)
    try {
      await api.post('/api/auth/reset-password', { token, password: senha })
      setOk(true)
      setTimeout(() => navigate('/login', { replace: true }), 2500)
    } catch (err) {
      const msg = (err as { response?: { data?: { error?: string } } })?.response?.data?.error
      setErro(msg || 'Não foi possível alterar a senha. Tente novamente.')
    } finally {
      setEnviando(false)
    }
  }

  return (
    <div className="min-h-dvh flex items-center justify-center bg-[var(--bg-page)] px-4 py-10">
      <div className="w-full max-w-[420px]">
        <div className="flex items-center gap-3 mb-6 justify-center">
          <div className="w-10 h-10 rounded-[12px] bg-[var(--acc)] flex items-center justify-center shadow-sm">
            <BarChart3 className="w-5 h-5 text-white" />
          </div>
          <div>
            <div className="text-[18px] font-semibold text-[var(--ink)] tracking-[-0.02em] leading-tight">
              SalesIQ
            </div>
            <div className="text-[12px] text-[var(--ink-ghost)]">Redefinir senha</div>
          </div>
        </div>

        <div className="bg-[var(--surface)] border border-[var(--border)] rounded-2xl overflow-hidden shadow-card2 px-5 py-6 sm:px-7 sm:py-7">
          {checando ? (
            <p className="text-[13px] text-[var(--ink-faint)] text-center py-6">Validando link…</p>
          ) : ok ? (
            <div className="flex flex-col items-center text-center gap-3 py-2">
              <div className="w-12 h-12 rounded-2xl bg-[var(--success-bg)] border border-green-200 flex items-center justify-center">
                <CheckCircle2 className="w-5 h-5 text-[var(--success)]" />
              </div>
              <p className="text-[15px] font-medium text-[var(--ink)]">Senha alterada</p>
              <p className="text-[13px] text-[var(--ink-faint)] leading-relaxed">
                Você já pode entrar com a nova senha. Redirecionando para o login…
              </p>
              <Link to="/login" className="text-[13px] text-[var(--acc)] font-medium mt-1">
                Ir para o login
              </Link>
            </div>
          ) : !tokenOk ? (
            <div className="flex flex-col items-center text-center gap-3 py-2">
              <div className="w-12 h-12 rounded-2xl bg-[var(--danger-bg)] border border-red-200/60 flex items-center justify-center">
                <AlertCircle className="w-5 h-5 text-[var(--danger)]" />
              </div>
              <p className="text-[15px] font-medium text-[var(--ink)]">Link inválido</p>
              <p className="text-[13px] text-[var(--ink-faint)] leading-relaxed">{erroToken}</p>
              <Link to="/login" className="text-[13px] text-[var(--acc)] font-medium mt-1">
                Voltar ao login
              </Link>
            </div>
          ) : (
            <form onSubmit={onSubmit} className="flex flex-col gap-4">
              <div>
                <h1 className="text-[20px] font-semibold text-[var(--ink)] tracking-[-0.02em] mb-1">
                  Escolha a nova senha
                </h1>
                <p className="text-[13px] text-[var(--ink-faint)]">
                  {emailMascarado
                    ? <>Conta <strong className="text-[var(--ink)]">{emailMascarado}</strong></>
                    : 'Defina uma senha forte para sua conta'}
                </p>
              </div>

              <div className="flex flex-col gap-1.5">
                <label className="text-[12px] font-medium text-[var(--ink-faint)]">Nova senha</label>
                <div className="relative">
                  <Lock className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-[var(--ink-ghost)]" />
                  <input
                    type={verSenha ? 'text' : 'password'}
                    value={senha}
                    onChange={(e) => setSenha(e.target.value)}
                    required
                    minLength={8}
                    autoFocus
                    autoComplete="new-password"
                    className="input-base pl-10 pr-11 text-[16px] sm:text-[14px]"
                    placeholder="Mínimo 8 caracteres"
                  />
                  <button
                    type="button"
                    onClick={() => setVerSenha((v) => !v)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-[var(--ink-ghost)] hover:text-[var(--ink-faint)]"
                    aria-label={verSenha ? 'Ocultar senha' : 'Mostrar senha'}
                  >
                    {verSenha ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              <div className="flex flex-col gap-1.5">
                <label className="text-[12px] font-medium text-[var(--ink-faint)]">Confirmar senha</label>
                <div className="relative">
                  <Lock className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-[var(--ink-ghost)]" />
                  <input
                    type={verSenha ? 'text' : 'password'}
                    value={confirma}
                    onChange={(e) => setConfirma(e.target.value)}
                    required
                    minLength={8}
                    autoComplete="new-password"
                    className="input-base pl-10 text-[16px] sm:text-[14px]"
                    placeholder="Repita a senha"
                  />
                </div>
              </div>

              {erro && (
                <div className="text-[13px] text-[var(--danger)] bg-[var(--danger-bg)] border border-red-200/60 rounded-[10px] px-3.5 py-2.5">
                  {erro}
                </div>
              )}

              <button type="submit" className="btn-primary w-full justify-center" disabled={enviando}>
                {enviando
                  ? <span className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                  : 'Salvar nova senha'}
              </button>

              <p className="text-[12px] text-[var(--ink-ghost)] text-center leading-relaxed">
                Problemas? Fale com {EMAIL_SUPORTE}
              </p>
            </form>
          )}
        </div>
      </div>
    </div>
  )
}

function mascararEmail(email: string): string {
  const [user, dominio] = email.split('@')
  if (!user || !dominio) return email
  const u = user.length <= 2 ? `${user[0] ?? ''}*` : `${user.slice(0, 2)}${'*'.repeat(Math.min(user.length - 2, 4))}`
  return `${u}@${dominio}`
}
