import { useEffect, useMemo, useState } from 'react'
import { Check, Search, VenetianMask, X } from 'lucide-react'
import { useNavigate } from 'react-router-dom'
import { useQueryClient } from '@tanstack/react-query'
import axios from 'axios'
import { useAuth } from '@/auth/AuthContext'
import { useViewAsPerfil, type ViewAsUser } from '@/auth/ViewAsPerfilContext'
import { perfilLabel, type AdminUsuario } from '@/types/admin'
import { cn, upperNome } from '@/lib/utils'
import { useEscopoFilial } from './EscopoSelector'

const iconBtn =
  'relative w-10 h-10 rounded-[11px] flex items-center justify-center transition-colors'

function parseFiliais(u: AdminUsuario): { filiais: string[]; herdarAdmin: boolean } {
  if (u.ACESSO_TODAS_FILIAIS || u.PERFIL === 'proprietario' || u.PERFIL === 'dono_grupo') {
    return { filiais: [], herdarAdmin: true }
  }
  const raw = u.filiaisAcesso
  if (!raw) return { filiais: [], herdarAdmin: true }
  const list = String(raw).split(/[,;]/).map((s) => s.trim()).filter(Boolean)
  return list.length ? { filiais: list, herdarAdmin: false } : { filiais: [], herdarAdmin: true }
}

function toViewAs(u: AdminUsuario): ViewAsUser {
  const { filiais, herdarAdmin } = parseFiliais(u)
  return {
    id: String(u.ID),
    nome: u.NOME,
    email: u.EMAIL,
    perfil: u.PERFIL,
    idTenant: u.ID_TENANT,
    idTenants: u.ID_TENANTS,
    codigoFilialPadrao: u.CODIGO_FILIAL_PADRAO ?? null,
    codigoVendedor: u.CODIGO_VENDEDOR ?? null,
    filiaisAcesso: filiais,
    herdarFiliaisAdmin: herdarAdmin,
  }
}

/** Ícone "ver como usuário" — só administrador real. Impersona APIs + UI. */
export function ViewAsPerfilControl() {
  const { podeViewAs, isViewingAs, viewAsUser, setViewAsUser, limparViewAs } = useViewAsPerfil()
  const { user } = useAuth()
  const { setEscopo } = useEscopoFilial()
  const queryClient = useQueryClient()
  const [aberto, setAberto] = useState(false)
  const [busca, setBusca] = useState('')
  const [lista, setLista] = useState<AdminUsuario[]>([])
  const [carregando, setCarregando] = useState(false)
  const navigate = useNavigate()

  useEffect(() => {
    if (!aberto || !podeViewAs) return
    setCarregando(true)
    axios.get('/api/admin/usuarios')
      .then((r) => setLista(Array.isArray(r.data?.data) ? r.data.data : []))
      .catch(() => setLista([]))
      .finally(() => setCarregando(false))
  }, [aberto, podeViewAs])

  const usuarios = useMemo(() => {
    const q = busca.trim().toLowerCase()
    return lista
      .filter((u) => u.ATIVO && u.PERFIL !== 'admin')
      .filter((u) => String(u.ID) !== String(user?.id ?? ''))
      .filter((u) => {
        if (!q) return true
        return (
          u.NOME.toLowerCase().includes(q)
          || u.EMAIL.toLowerCase().includes(q)
          || (perfilLabel(u.PERFIL) ?? '').toLowerCase().includes(q)
          || (u.NOME_TENANT ?? '').toLowerCase().includes(q)
        )
      })
      .sort((a, b) => a.NOME.localeCompare(b.NOME, 'pt-BR'))
  }, [lista, busca, user?.id])

  if (!podeViewAs) return null

  const aplicar = (next: ViewAsUser | null) => {
    setViewAsUser(next)
    queryClient.clear()
    if (next) {
      const filial = next.codigoFilialPadrao || next.filiaisAcesso[0] || ''
      if (filial) setEscopo(filial)
      const path = window.location.pathname
      if (path.startsWith('/dashboard/admin') || path === '/dashboard/indicadores') {
        navigate('/dashboard')
      }
    }
  }

  const escolher = (u: AdminUsuario | null) => {
    aplicar(u ? toViewAs(u) : null)
    setAberto(false)
    setBusca('')
  }

  return (
    <div className="relative mr-0.5">
      <button
        type="button"
        onClick={() => setAberto((v) => !v)}
        aria-haspopup="listbox"
        aria-expanded={aberto}
        title={isViewingAs && viewAsUser
          ? `Vendo como ${viewAsUser.nome} — clique para trocar`
          : 'Ver o sistema como outro usuário'}
        aria-label="Ver como outro usuário"
        className={cn(
          iconBtn,
          isViewingAs
            ? 'bg-[var(--acc-pale)] text-[var(--acc)] ring-2 ring-[var(--acc-border)]'
            : 'text-[var(--ink-faint)] hover:bg-[var(--acc-pale)] hover:text-[var(--acc)]'
        )}
      >
        <VenetianMask className="w-5 h-5" />
        {isViewingAs && (
          <span className="absolute top-1.5 right-1.5 w-2 h-2 rounded-full bg-[var(--acc)] ring-2 ring-white" />
        )}
      </button>

      {aberto && (
        <>
          <div className="fixed inset-0 z-30" onClick={() => { setAberto(false); setBusca('') }} />
          <div
            role="listbox"
            className="absolute right-0 top-full mt-1.5 w-[320px] max-w-[calc(100vw-1.5rem)] bg-[var(--surface)] border border-[var(--border)] rounded-xl shadow-[var(--shadow-card2)] z-40 overflow-hidden"
          >
            <div className="px-3.5 py-2.5 border-b border-[var(--border)]">
              <div className="text-[13px] font-semibold text-[var(--ink)]">Ver como usuário</div>
              <p className="text-[11px] text-[var(--ink-ghost)] mt-0.5 leading-snug">
                Menus, dados e permissões como se você estivesse logado nesta conta.
              </p>
              <div className="relative mt-2.5">
                <Search className="w-3.5 h-3.5 absolute left-2.5 top-1/2 -translate-y-1/2 text-[var(--ink-ghost)]" />
                <input
                  value={busca}
                  onChange={(e) => setBusca(e.target.value)}
                  placeholder="Buscar nome, e-mail ou perfil…"
                  className="w-full h-9 pl-8 pr-3 text-[13px] border border-[var(--border)] rounded-lg bg-[var(--bg-subtle)] focus:outline-none focus:border-[var(--acc)]"
                  autoFocus
                />
              </div>
            </div>

            <div className="py-1 max-h-[min(380px,55vh)] overflow-y-auto">
              <button
                type="button"
                role="option"
                aria-selected={!isViewingAs}
                onClick={() => escolher(null)}
                className={cn(
                  'flex items-center justify-between w-full px-3.5 py-2.5 text-left text-[13px] transition-colors',
                  !isViewingAs
                    ? 'bg-[var(--acc-pale)] text-[var(--acc)] font-medium'
                    : 'text-[var(--ink-muted)] hover:bg-[var(--bg-subtle)]'
                )}
              >
                <span>
                  <span className="block font-medium">Voltar ao administrador</span>
                  <span className="block text-[11px] text-[var(--ink-ghost)] font-normal">Sua visão real</span>
                </span>
                {!isViewingAs && <Check className="w-3.5 h-3.5 shrink-0" />}
              </button>

              {carregando ? (
                <div className="px-3.5 py-6 text-center text-[12px] text-[var(--ink-ghost)]">Carregando usuários…</div>
              ) : usuarios.length === 0 ? (
                <div className="px-3.5 py-6 text-center text-[12px] text-[var(--ink-ghost)]">
                  Nenhum usuário encontrado
                </div>
              ) : (
                usuarios.map((u) => {
                  const ativo = viewAsUser?.id === String(u.ID)
                  const iniciais = u.NOME.trim().split(/\s+/).filter(Boolean)
                  const mono = iniciais.length <= 1
                    ? (iniciais[0]?.[0] ?? '?')
                    : `${iniciais[0][0]}${iniciais[iniciais.length - 1][0]}`
                  return (
                    <button
                      key={`${u.ID}-${u.ID_TENANT ?? 'x'}`}
                      type="button"
                      role="option"
                      aria-selected={ativo}
                      onClick={() => escolher(u)}
                      className={cn(
                        'flex items-center gap-2.5 w-full px-3.5 py-2 text-left transition-colors',
                        ativo
                          ? 'bg-[var(--acc-pale)] text-[var(--acc)]'
                          : 'text-[var(--ink-muted)] hover:bg-[var(--bg-subtle)]'
                      )}
                    >
                      <span className={cn(
                        'w-8 h-8 rounded-full flex items-center justify-center text-[11px] font-semibold shrink-0',
                        ativo ? 'bg-[var(--acc)] text-white' : 'bg-[var(--bg-subtle)] text-[var(--ink-faint)]'
                      )}>
                        {mono.toUpperCase()}
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block text-[13px] font-medium text-[var(--ink)] truncate">{upperNome(u.NOME)}</span>
                        <span className="block text-[11px] text-[var(--ink-ghost)] truncate">
                          {perfilLabel(u.PERFIL)}
                          {u.NOME_TENANT ? ` · ${u.NOME_TENANT}` : ''}
                        </span>
                      </span>
                      {ativo && <Check className="w-3.5 h-3.5 shrink-0 text-[var(--acc)]" />}
                    </button>
                  )
                })
              )}
            </div>

            {isViewingAs && viewAsUser && (
              <div className="border-t border-[var(--border)] px-3 py-2">
                <button
                  type="button"
                  onClick={() => {
                    limparViewAs()
                    queryClient.clear()
                    setAberto(false)
                  }}
                  className="w-full h-8 inline-flex items-center justify-center gap-1.5 rounded-lg text-[12px] font-medium text-[var(--acc)] hover:bg-[var(--acc-pale)] transition-colors"
                >
                  <X className="w-3.5 h-3.5" /> Sair da visualização
                </button>
              </div>
            )}
          </div>
        </>
      )}
    </div>
  )
}
