import { useState } from 'react'
import { LogOut, User, VenetianMask } from 'lucide-react'
import { useQueryClient } from '@tanstack/react-query'
import Link from '@/lib/Link'
import { useSession } from '@/lib/next-auth-react'
import { useAuth } from '@/auth/AuthContext'
import { useViewAsPerfilOptional } from '@/auth/ViewAsPerfilContext'
import { cn } from '@/lib/utils'

const PERFIL_LABEL: Record<string, string> = {
  admin: 'Administrador',
  proprietario: 'Proprietário',
  dono_grupo: 'Dono grupo',
  supervisora: 'Supervisora',
  gerente_loja: 'Ger. Loja',
  vendedora: 'Vendedora',
}

/** Usuário no rodapé do menu — em view-as, mostra a identidade da pessoa visualizada. */
export function SidebarUser({ compact = false }: { compact?: boolean }) {
  const { data: session } = useSession()
  const { logout, user } = useAuth()
  const viewAs = useViewAsPerfilOptional()
  const queryClient = useQueryClient()
  const [aberto, setAberto] = useState(false)

  const viewUser = viewAs?.isViewingAs ? viewAs.viewAsUser : null
  const nomeCompleto = viewUser?.nome ?? user?.name ?? session?.user?.name ?? ''
  const email = viewUser?.email ?? user?.email ?? ''
  const perfil = (viewUser?.perfil
    ?? user?.perfil
    ?? (session?.user as { perfil?: string } | undefined)?.perfil
    ?? '') as string
  const partesNome = nomeCompleto.trim().split(/\s+/).filter(Boolean)
  const nomeCurto = partesNome.length <= 1
    ? (partesNome[0] ?? '')
    : `${partesNome[0]} ${partesNome[partesNome.length - 1]}`
  const iniciais = (
    partesNome.length <= 1
      ? (partesNome[0]?.[0] ?? '?')
      : `${partesNome[0][0]}${partesNome[partesNome.length - 1][0]}`
  ).toUpperCase()

  const sair = async () => {
    setAberto(false)
    queryClient.clear()
    await logout()
    window.location.assign('/login')
  }

  const itemBtn =
    'flex w-full items-center gap-2.5 px-3 py-2 rounded-lg text-[13px] font-medium transition-colors text-left'

  return (
    <div className={cn('relative py-2.5 border-t border-[var(--border)] shrink-0', compact ? 'px-2' : 'px-2.5')}>
      {aberto && (
        <>
          <div className="fixed inset-0 z-10" onClick={() => setAberto(false)} />
          <div
            className={cn(
              'absolute bottom-full mb-2 bg-[var(--surface)] border border-[var(--border)] rounded-2xl py-2 shadow-[var(--shadow-card2)] z-20 overflow-hidden',
              compact ? 'left-2 w-64' : 'left-2.5 right-2.5'
            )}
          >
            <div className="px-4 pb-2.5 pt-1.5 min-w-0 border-b border-[var(--border)] mb-1.5">
              <div className="text-[13px] font-semibold text-[var(--ink)] truncate leading-snug" title={nomeCompleto}>
                {nomeCompleto}
              </div>
              <div className="text-[12px] text-[var(--ink-ghost)] truncate leading-snug mt-0.5" title={email}>
                {email}
              </div>
              <div className="text-[11px] text-[var(--acc)] font-medium mt-1 leading-normal">
                {PERFIL_LABEL[perfil] ?? perfil}
              </div>
              {viewUser && (
                <div className="flex items-start gap-1.5 text-[11px] text-[var(--acc)] bg-[var(--acc-pale)] border border-[var(--acc-border)] rounded-lg px-2 py-1.5 mt-2">
                  <VenetianMask className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                  <span>Sessão de admin ativa — interface e dados como esta pessoa</span>
                </div>
              )}
            </div>

            <div className="px-1.5 pb-0.5 flex flex-col gap-0.5">
              {!viewUser && (
                <Link
                  href="/dashboard/perfil"
                  onClick={() => setAberto(false)}
                  className={cn(itemBtn, 'text-[var(--ink)] hover:bg-[var(--bg-subtle)]')}
                >
                  <User className="w-4 h-4 text-[var(--ink-ghost)]" />
                  Meu perfil
                </Link>
              )}
              <button
                type="button"
                onClick={() => { void sair() }}
                className={cn(itemBtn, 'text-[var(--danger)] hover:bg-[var(--danger-bg)]')}
              >
                <LogOut className="w-4 h-4" />
                Sair
              </button>
            </div>
          </div>
        </>
      )}

      <div className="flex">
        <button
          type="button"
          onClick={() => setAberto(v => !v)}
          aria-haspopup="dialog"
          aria-expanded={aberto}
          title={compact ? `${nomeCurto} · ${PERFIL_LABEL[perfil] ?? perfil}` : undefined}
          className={cn(
            'relative z-20 flex items-center rounded-[12px] text-left transition-colors min-w-0',
            compact ? 'justify-center p-1.5' : 'flex-1 gap-2.5 p-2',
            'hover:bg-[var(--bg-subtle)]',
            aberto && 'bg-[var(--bg-subtle)]',
            viewUser && 'ring-1 ring-[var(--acc-border)]'
          )}
        >
          <div className={cn(
            'w-9 h-9 rounded-full flex items-center justify-center text-[12px] font-semibold text-white shrink-0',
            viewUser ? 'bg-[var(--acc)]' : 'bg-[var(--acc)]'
          )}>
            {iniciais}
          </div>
          {!compact && (
            <div className="flex flex-col min-w-0 flex-1">
              <span className="text-[13px] font-medium text-[var(--ink)] truncate leading-snug" title={nomeCompleto}>
                {nomeCurto}
              </span>
              <span className={cn(
                'text-[11px] truncate leading-normal',
                viewUser ? 'text-[var(--acc)]' : 'text-[var(--ink-ghost)]'
              )}>
                {viewUser
                  ? `Como ${PERFIL_LABEL[perfil] ?? perfil}`
                  : (PERFIL_LABEL[perfil] ?? perfil)}
              </span>
            </div>
          )}
        </button>
      </div>
    </div>
  )
}
