import { useState } from 'react'
import { useSession } from '@/lib/next-auth-react'
import { cn } from '@/lib/utils'

const PERFIL_LABEL: Record<string, string> = {
  admin: 'Administrador',
  proprietario: 'Proprietário',
  dono_grupo: 'Dono grupo',
  supervisora: 'Supervisora',
  gerente_loja: 'Ger. Loja',
  vendedora: 'Vendedora',
}

/** Usuário logado no rodapé do menu lateral (clique mostra nome, e-mail e perfil). */
export function SidebarUser({ compact = false }: { compact?: boolean }) {
  const { data: session } = useSession()
  const [aberto, setAberto] = useState(false)

  const perfil = (session?.user as { perfil?: string } | undefined)?.perfil ?? ''
  const nomeCompleto = session?.user?.name ?? ''
  const partesNome = nomeCompleto.trim().split(/\s+/).filter(Boolean)
  const nomeCurto = partesNome.length <= 1
    ? (partesNome[0] ?? '')
    : `${partesNome[0]} ${partesNome[partesNome.length - 1]}`
  const iniciais = (
    partesNome.length <= 1
      ? (partesNome[0]?.[0] ?? '?')
      : `${partesNome[0][0]}${partesNome[partesNome.length - 1][0]}`
  ).toUpperCase()

  return (
    <div className={cn('relative py-2.5 border-t border-[var(--border)] shrink-0', compact ? 'px-2' : 'px-2.5')}>
      {aberto && (
        <>
          <div className="fixed inset-0 z-10" onClick={() => setAberto(false)} />
          <div
            className={cn(
              'absolute bottom-full mb-2 bg-[var(--surface)] border border-[var(--border)] rounded-2xl py-3 shadow-[var(--shadow-card2)] z-20 overflow-hidden',
              compact ? 'left-2 w-64' : 'left-2.5 right-2.5'
            )}
          >
            <div className="px-4 min-w-0">
              <div className="text-[13px] font-semibold text-[var(--ink)] truncate leading-snug" title={nomeCompleto}>
                {nomeCompleto}
              </div>
              <div className="text-[12px] text-[var(--ink-ghost)] truncate leading-snug mt-0.5" title={session?.user?.email ?? ''}>
                {session?.user?.email}
              </div>
              <div className="text-[11px] text-[var(--acc)] font-medium mt-1 leading-normal">
                {PERFIL_LABEL[perfil] ?? perfil}
              </div>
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
            aberto && 'bg-[var(--bg-subtle)]'
          )}
        >
          <div className="w-9 h-9 rounded-full bg-[var(--acc)] flex items-center justify-center text-[12px] font-semibold text-white shrink-0">
            {iniciais}
          </div>
          {!compact && (
            <div className="flex flex-col min-w-0 flex-1">
              <span className="text-[13px] font-medium text-[var(--ink)] truncate leading-snug" title={nomeCompleto}>
                {nomeCurto}
              </span>
              <span className="text-[11px] text-[var(--ink-ghost)] truncate leading-normal">
                {PERFIL_LABEL[perfil] ?? perfil}
              </span>
            </div>
          )}
        </button>

      </div>
    </div>
  )
}
