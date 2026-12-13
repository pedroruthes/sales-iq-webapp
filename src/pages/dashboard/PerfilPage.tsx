import { useEffect, useMemo, useState } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import axios from 'axios'
import {
  Save, Check, AlertTriangle, Shield, Pencil, Store, Search, Mail,
  BadgeCheck, KeyRound, LifeBuoy, MessageCircle, Bug, Lightbulb,
} from 'lucide-react'
import { DashboardLayout } from '@/components/layout'
import { Card, SectionTitle, Button, Modal, FieldInput, PasswordInput } from '@/components/ui'
import { useContentLoading, useCurrentUser } from '@/hooks/useSession'
import { useFiliais } from '@/hooks/useFiliais'
import { useAuth } from '@/auth/AuthContext'
import { setStoredToken } from '@/api/client'
import { cn } from '@/lib/utils'
import { EMAIL_SUPORTE } from '@/lib/contato'

const PERFIL_INFO: Record<string, { label: string; desc: string; cor: string }> = {
  admin:         { label: 'Administrador',    desc: 'Acesso total ao sistema e configurações globais', cor: 'bg-red-100 text-red-700 border-red-200' },
  proprietario:  { label: 'Proprietário',     desc: 'Acesso total à rede de lojas',                    cor: 'bg-purple-100 text-purple-700 border-purple-200' },
  dono_grupo:    { label: 'Dono do grupo',    desc: 'Acesso às lojas do próprio grupo',                cor: 'bg-purple-100 text-purple-700 border-purple-200' },
  gerente_grupo: { label: 'Gerente do grupo', desc: 'Gestão das lojas do grupo',                       cor: 'bg-indigo-100 text-indigo-700 border-indigo-200' },
  analista:      { label: 'Analista',         desc: 'Análise de dados das lojas vinculadas',           cor: 'bg-sky-100 text-sky-700 border-sky-200' },
  supervisora:   { label: 'Supervisora',      desc: 'Acesso a subconjunto de lojas',                   cor: 'bg-blue-100 text-blue-700 border-blue-200' },
  gerente_loja:  { label: 'Gerente de loja',  desc: 'Acesso a uma loja',                               cor: 'bg-green-100 text-green-700 border-green-200' },
  vendedora:     { label: 'Vendedora',        desc: 'Acesso ao dashboard e CRM da própria loja',       cor: 'bg-amber-100 text-amber-700 border-amber-200' },
}

interface PerfilDetalhe {
  nome: string
  email: string
  perfil: string
  criadoEm: string | null
  grupos: { id: number; nome: string }[]
  codigoVendedor: string | null
  codigoFilialPadrao: string | null
}

function iniciaisDe(nome: string) {
  const p = nome.trim().split(/\s+/).filter(Boolean)
  if (!p.length) return '?'
  return (p.length === 1 ? p[0][0] : `${p[0][0]}${p[p.length - 1][0]}`).toUpperCase()
}

function erroDe(e: unknown, fallback: string) {
  return (e as { response?: { data?: { error?: string } } })?.response?.data?.error ?? fallback
}



const AJUDA = [
  { icon: MessageCircle, titulo: 'Falar com o suporte', desc: 'Tire dúvidas sobre o uso do sistema.', assunto: 'SalesIQ — Dúvida' },
  { icon: Bug, titulo: 'Reportar um problema', desc: 'Algo não está funcionando como esperado?', assunto: 'SalesIQ — Problema' },
  { icon: Lightbulb, titulo: 'Sugerir melhoria', desc: 'Conte o que podemos melhorar para você.', assunto: 'SalesIQ — Sugestão' },
]
function Alerta({ tipo, children }: { tipo: 'erro' | 'sucesso'; children: React.ReactNode }) {
  const erro = tipo === 'erro'
  return (
    <div className={cn(
      'flex items-start gap-2 px-3 py-2 rounded-lg text-[13px] border',
      erro
        ? 'bg-[var(--danger-bg)] border-red-200 text-[var(--danger)]'
        : 'bg-[var(--success-bg)] border-green-200 text-[var(--success)]'
    )}>
      {erro ? <AlertTriangle className="w-3.5 h-3.5 shrink-0 mt-0.5" /> : <Check className="w-3.5 h-3.5 shrink-0 mt-0.5" />}
      <span>{children}</span>
    </div>
  )
}

export default function PerfilPage() {
  const user = useCurrentUser()
  const { refresh } = useAuth()
  const queryClient = useQueryClient()
  const { data: filiais, isLoading: lFiliais } = useFiliais()

  const { data: detalhe, refetch: refetchDetalhe } = useQuery({
    queryKey: ['perfil-detalhe', user.id],
    enabled: user.ready && !!user.id,
    staleTime: 1000 * 60 * 5,
    queryFn: async () => (await axios.get('/api/perfil')).data?.data as PerfilDetalhe,
  })

  const perfilInfo = PERFIL_INFO[user.perfil ?? ''] ?? PERFIL_INFO.vendedora

  // ── Modal: editar perfil ──
  const [editando, setEditando] = useState(false)
  const [nome, setNome] = useState('')
  const [email, setEmail] = useState('')
  const [senhaEmail, setSenhaEmail] = useState('')
  const [salvandoDados, setSalvandoDados] = useState(false)
  const [erroDados, setErroDados] = useState('')
  const [okDados, setOkDados] = useState('')

  const emailMudou = email.trim().toLowerCase() !== user.email.trim().toLowerCase()

  const abrirEdicao = () => {
    setNome(user.nome); setEmail(user.email); setSenhaEmail(''); setErroDados(''); setOkDados('')
    setEditando(true)
  }
  const cancelarEdicao = () => { setEditando(false); setErroDados('') }

  const salvarDados = async () => {
    setErroDados('')
    if (nome.trim().length < 2) { setErroDados('Informe seu nome completo'); return }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) { setErroDados('Informe um e-mail válido'); return }
    if (emailMudou && !senhaEmail) { setErroDados('Informe sua senha atual para alterar o e-mail'); return }
    setSalvandoDados(true)
    try {
      const { data } = await axios.put('/api/perfil', {
        nome: nome.trim(),
        email: email.trim(),
        senhaAtual: emailMudou ? senhaEmail : undefined,
      })
      setStoredToken(data.token)   // token novo com nome/e-mail atualizados
      await refresh()
      await queryClient.invalidateQueries({ queryKey: ['perfil-detalhe'] })
      await refetchDetalhe()
      setEditando(false)
      setOkDados('Dados atualizados com sucesso')
    } catch (e) {
      setErroDados(erroDe(e, 'Erro ao atualizar os dados'))
    } finally {
      setSalvandoDados(false)
    }
  }

  useEffect(() => {
    if (!okDados) return
    const t = setTimeout(() => setOkDados(''), 4000)
    return () => clearTimeout(t)
  }, [okDados])

  // ── Modal: alterar senha (nova senha aleatória enviada por e-mail) ──
  const [modalSenha, setModalSenha] = useState(false)
  const [enviandoSenha, setEnviandoSenha] = useState(false)
  const [erroSenha, setErroSenha] = useState('')
  const [okSenha, setOkSenha] = useState('')

  const abrirModalSenha = () => {
    setErroSenha('')
    setModalSenha(true)
  }

  const enviarNovaSenha = async () => {
    setErroSenha('')
    setEnviandoSenha(true)
    try {
      const { data } = await axios.patch<{ ok?: boolean; enviado?: boolean; email?: string }>('/api/perfil')
      if (!data?.ok || !data?.enviado) {
        setErroSenha('Não foi possível enviar o e-mail. Tente novamente.')
        return
      }
      setModalSenha(false)
      setOkSenha(`Nova senha enviada para ${data.email || user.email}`)
      setTimeout(() => setOkSenha(''), 6000)
    } catch (e) {
      setErroSenha(erroDe(e, 'Erro ao enviar a nova senha'))
    } finally {
      setEnviandoSenha(false)
    }
  }

  // ── Lojas ──
  const [buscaLoja, setBuscaLoja] = useState('')
  const filiaisUser = useMemo(
    () => filiais?.filter(f => user.filiais.includes(f.COD_FILIAL)) ?? [],
    [filiais, user.filiais]
  )
  const filiaisFiltradas = useMemo(() => {
    const q = buscaLoja.trim().toLowerCase()
    if (!q) return filiaisUser
    return filiaisUser.filter(f => f.FILIAL.toLowerCase().includes(q) || f.COD_FILIAL.trim().includes(q))
  }, [filiaisUser, buscaLoja])

  const loading = useContentLoading({ filiaisLoading: lFiliais })

  const btnOutline =
    '!bg-[var(--acc-pale)] !text-[var(--acc)] !border !border-[var(--acc-border)] hover:!bg-[var(--acc)] hover:!text-white hover:!border-[var(--acc)]'

  return (
    <DashboardLayout
      titulo="Meu perfil"
      subtitulo="Gerencie seus dados pessoais, acessos e a segurança da conta"
      loading={loading}
    >
      {(okDados || okSenha) && <Alerta tipo="sucesso">{okDados || okSenha}</Alerta>}

      <div className="grid grid-cols-1 lg:grid-cols-3 xl:grid-cols-12 gap-6 items-start">
        {/* ───────── Coluna esquerda: identidade ───────── */}
        <div className={cn(
          'flex flex-col gap-6 min-w-0',
          filiaisUser.length > 0 ? 'lg:col-span-2 xl:col-span-8' : 'lg:col-span-3 xl:col-span-12'
        )}>
          {/* ───────── Identidade ───────── */}
          <Card padding="lg">
            <div className="flex flex-col sm:flex-row items-center sm:items-start gap-5 sm:gap-6 text-center sm:text-left">
              <div className="w-24 h-24 shrink-0 rounded-full bg-[var(--acc)] flex items-center justify-center text-[32px] font-semibold text-white shadow-card2">
                {iniciaisDe(user.nome)}
              </div>
              <div className="flex-1 min-w-0 flex flex-col items-center sm:items-start">
                <h2 className="text-[20px] font-semibold text-[var(--ink)] tracking-[-0.02em] leading-tight break-words max-w-full">
                  {user.nome}
                </h2>
                <div className="text-[13px] text-[var(--ink-faint)] mt-1 break-all max-w-full">{user.email}</div>
                <span className={cn('inline-flex items-center gap-1 mt-3 text-[12px] font-medium px-2.5 py-0.5 rounded-full border', perfilInfo.cor)}>
                  <BadgeCheck className="w-3 h-3" />
                  {perfilInfo.label}
                </span>
              </div>
              <div className="w-full sm:w-auto sm:min-w-[170px] flex flex-col gap-2.5 shrink-0">
                <Button size="lg" className="w-full" onClick={abrirEdicao}>
                  <Pencil className="w-4 h-4" /> Editar perfil
                </Button>
                <Button size="lg" variant="secondary" className={cn('w-full', btnOutline)} onClick={abrirModalSenha}>
                  <KeyRound className="w-4 h-4" /> Alterar senha
                </Button>
              </div>
            </div>
          </Card>

          {/* ───────── Ajuda e suporte ───────── */}
          <Card padding="lg">
            <SectionTitle label="Ajuda e suporte" icon={LifeBuoy} />
            <p className="text-[13px] text-[var(--ink-faint)] leading-relaxed -mt-1 mb-4">
              Precisa de ajuda com o SalesIQ? Fale com a nossa equipe, sugira uma melhoria ou avise sobre algum problema.
            </p>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              {AJUDA.map(({ icon: Icon, titulo, desc, assunto }) => (
                <a
                  key={titulo}
                  href={`mailto:${EMAIL_SUPORTE}?subject=${encodeURIComponent(assunto)}&body=${encodeURIComponent(`\n\n—\nUsuário: ${user.nome} (${user.email})`)}`}
                  className="group flex flex-col gap-2 rounded-xl border border-[var(--border)] p-4 transition-colors hover:border-[var(--acc-border)] hover:bg-[var(--acc-pale)]"
                >
                  <div className="w-9 h-9 rounded-[10px] bg-[var(--acc-pale)] flex items-center justify-center group-hover:bg-white">
                    <Icon className="w-4 h-4 text-[var(--acc)]" />
                  </div>
                  <div className="text-[14px] font-medium text-[var(--ink)]">{titulo}</div>
                  <div className="text-[12px] text-[var(--ink-faint)] leading-snug">{desc}</div>
                </a>
              ))}
            </div>

            <div className="mt-4 flex items-center gap-2 text-[12px] text-[var(--ink-ghost)]">
              <Mail className="w-3.5 h-3.5" /> {EMAIL_SUPORTE}
            </div>
          </Card>        </div>
        {/* ───────── Lojas de acesso ───────── */}
        {filiaisUser.length > 0 && (
          <Card padding="lg" className="lg:col-span-1 xl:col-span-4 min-w-0">
            <SectionTitle label="Lojas de acesso" icon={Store} />
            {filiaisUser.length > 6 && (
              <div className="relative mb-3">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[var(--ink-ghost)]" />
                <input
                  value={buscaLoja}
                  onChange={e => setBuscaLoja(e.target.value)}
                  placeholder="Buscar loja…"
                  className="input-base pl-9"
                />
              </div>
            )}
            <div className="flex flex-col max-h-[420px] overflow-y-auto -mx-1 px-1">
              {filiaisFiltradas.map(f => (
                <div key={f.COD_FILIAL} className="flex items-center gap-2.5 py-2.5 border-b border-[var(--border)] last:border-0">
                  <div className="w-1.5 h-1.5 rounded-full bg-[var(--acc)] shrink-0" />
                  <span className="text-[13px] text-[var(--ink)] flex-1 min-w-0 truncate" title={f.FILIAL}>{f.FILIAL}</span>
                  <span className="text-[12px] text-[var(--ink-ghost)] shrink-0">{f.COD_FILIAL.trim()}</span>
                </div>
              ))}
              {filiaisFiltradas.length === 0 && (
                <div className="text-[13px] text-[var(--ink-ghost)] py-3 text-center">Nenhuma loja encontrada</div>
              )}
            </div>
          </Card>
        )}
      </div>
      {/* ───────── Modal: editar perfil ───────── */}
      <Modal
        open={editando}
        onClose={cancelarEdicao}
        preventClose={salvandoDados}
        title="Editar perfil"
        subtitle="Atualize seu nome e e-mail de acesso"
        size="md"
        footer={
          <>
            <Button variant="ghost" onClick={cancelarEdicao} disabled={salvandoDados}>Cancelar</Button>
            <Button onClick={salvarDados} loading={salvandoDados}>
              <Save className="w-4 h-4" /> Salvar alterações
            </Button>
          </>
        }
      >
        <form
          className="flex flex-col gap-4"
          onSubmit={e => { e.preventDefault(); void salvarDados() }}
        >
          {erroDados && <Alerta tipo="erro">{erroDados}</Alerta>}

          <FieldInput
            label="Nome completo"
            value={nome}
            maxLength={100}
            onChange={e => setNome(e.target.value)}
            autoFocus
          />
          <FieldInput
            label="E-mail"
            type="email"
            value={email}
            maxLength={150}
            onChange={e => setEmail(e.target.value)}
          />

          {emailMudou && (
            <div className="rounded-xl border border-[var(--acc-border)] bg-[var(--acc-pale)]/50 p-3.5 flex flex-col gap-3">
              <div className="flex items-start gap-2 text-[13px] text-[var(--ink-muted)]">
                <Shield className="w-4 h-4 text-[var(--acc)] shrink-0 mt-0.5" />
                <span>
                  O e-mail é usado no seu login. Para alterá-lo, confirme sua senha atual.
                  Depois da alteração, entre sempre com o novo e-mail.
                </span>
              </div>
              <PasswordInput
                label="Senha atual"
                value={senhaEmail}
                onChange={e => setSenhaEmail(e.target.value)}
                placeholder="Digite sua senha atual"
                autoComplete="current-password"
              />
            </div>
          )}

          <button type="submit" className="hidden" aria-hidden tabIndex={-1} />
        </form>
      </Modal>

      {/* ───────── Modal: alterar senha ───────── */}
      <Modal
        open={modalSenha}
        onClose={() => setModalSenha(false)}
        preventClose={enviandoSenha}
        title="Alterar senha"
        subtitle="Enviaremos uma nova senha para o seu e-mail"
        size="sm"
        footer={
          <>
            <Button variant="ghost" onClick={() => setModalSenha(false)} disabled={enviandoSenha}>Cancelar</Button>
            <Button onClick={enviarNovaSenha} loading={enviandoSenha}>
              <Mail className="w-4 h-4" /> Enviar nova senha
            </Button>
          </>
        }
      >
        <div className="flex flex-col gap-4">
          {erroSenha && <Alerta tipo="erro">{erroSenha}</Alerta>}

          <div className="flex items-start gap-3">
            <div className="w-10 h-10 rounded-xl bg-[var(--acc-pale)] flex items-center justify-center shrink-0">
              <KeyRound className="w-5 h-5 text-[var(--acc)]" />
            </div>
            <p className="text-[13px] text-[var(--ink-faint)] leading-relaxed">
              Vamos gerar uma <strong className="text-[var(--ink)]">senha aleatória</strong> e enviá-la para{' '}
              <strong className="text-[var(--ink)] break-all">{user.email}</strong>.
              A senha atual deixará de funcionar assim que o e-mail for enviado.
            </p>
          </div>
        </div>
      </Modal>
    </DashboardLayout>
  )
}
