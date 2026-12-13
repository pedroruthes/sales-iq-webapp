import { useState } from 'react'
import { Check, ChevronDown, Eye, EyeOff, X } from 'lucide-react'
import { useNavigate } from 'react-router-dom'
import { useViewAsPerfil } from '@/auth/ViewAsPerfilContext'
import { perfilLabel } from '@/types/admin'
import { cn } from '@/lib/utils'

/** Seletor "ver como" — só para administrador real. */
export function ViewAsPerfilControl() {
  const { podeViewAs, isViewingAs, viewAsPerfil, setViewAsPerfil, limparViewAs, opcoesPerfil } = useViewAsPerfil()
  const [aberto, setAberto] = useState(false)
  const navigate = useNavigate()

  if (!podeViewAs) return null

  const escolher = (perfil: string | null) => {
    setViewAsPerfil(perfil)
    setAberto(false)
    // Sai de telas só-admin ao entrar na visualização
    if (perfil) {
      const path = window.location.pathname
      if (path.startsWith('/dashboard/admin') || path === '/dashboard/indicadores') {
        navigate('/dashboard')
      }
    }
  }

  return (
    <div className="relative flex items-center gap-1.5 mr-1">
      {isViewingAs && viewAsPerfil && (
        <div className="hidden sm:flex items-center gap-1.5 h-9 pl-2.5 pr-1 rounded-full border border-amber-300 bg-amber-50 text-amber-900">
          <Eye className="w-3.5 h-3.5 shrink-0" />
          <span className="text-[12px] font-medium whitespace-nowrap">
            Vendo como <span className="font-semibold">{perfilLabel(viewAsPerfil)}</span>
          </span>
          <button
            type="button"
            onClick={() => limparViewAs()}
            className="w-7 h-7 flex items-center justify-center rounded-full hover:bg-amber-100 transition-colors"
            title="Voltar ao perfil de administrador"
            aria-label="Sair da visualização"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      <button
        type="button"
        onClick={() => setAberto((v) => !v)}
        aria-haspopup="listbox"
        aria-expanded={aberto}
        title="Visualizar a interface como outro perfil"
        className={cn(
          'h-9 inline-flex items-center gap-1.5 px-2.5 rounded-[11px] text-[12px] font-medium transition-colors border',
          isViewingAs
            ? 'border-amber-300 bg-amber-50 text-amber-900 hover:bg-amber-100'
            : 'border-[var(--border)] text-[var(--ink-muted)] hover:bg-[var(--bg-subtle)] hover:text-[var(--acc)] hover:border-[var(--acc-border)]'
        )}
      >
        {isViewingAs ? <Eye className="w-4 h-4" /> : <EyeOff className="w-4 h-4 opacity-70" />}
        <span className="hidden md:inline">{isViewingAs ? 'Trocar visão' : 'Ver como'}</span>
        <ChevronDown className={cn('w-3.5 h-3.5 opacity-70 transition-transform', aberto && 'rotate-180')} />
      </button>

      {aberto && (
        <>
          <div className="fixed inset-0 z-30" onClick={() => setAberto(false)} />
          <div
            role="listbox"
            className="absolute right-0 top-full mt-1.5 w-[280px] max-w-[calc(100vw-1.5rem)] bg-[var(--surface)] border border-[var(--border)] rounded-xl shadow-[var(--shadow-card2)] z-40 overflow-hidden"
          >
            <div className="px-3.5 py-2.5 border-b border-[var(--border)]">
              <div className="text-[13px] font-semibold text-[var(--ink)]">Ver interface como</div>
              <p className="text-[11px] text-[var(--ink-ghost)] mt-0.5 leading-snug">
                Só altera menus e permissões na tela. Sua sessão de administrador continua ativa.
              </p>
            </div>
            <div className="py-1.5 max-h-[min(360px,60vh)] overflow-y-auto">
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
                  <span className="block font-medium">Administrador</span>
                  <span className="block text-[11px] text-[var(--ink-ghost)] font-normal">Sua visão real</span>
                </span>
                {!isViewingAs && <Check className="w-3.5 h-3.5 shrink-0" />}
              </button>
              {opcoesPerfil.map((p) => {
                const ativo = viewAsPerfil === p.value
                return (
                  <button
                    key={p.value}
                    type="button"
                    role="option"
                    aria-selected={ativo}
                    onClick={() => escolher(p.value)}
                    className={cn(
                      'flex items-center justify-between w-full px-3.5 py-2.5 text-left text-[13px] transition-colors',
                      ativo
                        ? 'bg-amber-50 text-amber-900 font-medium'
                        : 'text-[var(--ink-muted)] hover:bg-[var(--bg-subtle)]'
                    )}
                  >
                    <span>
                      <span className="block font-medium">{p.label}</span>
                      <span className="block text-[11px] text-[var(--ink-ghost)] font-normal">{p.desc}</span>
                    </span>
                    {ativo && <Check className="w-3.5 h-3.5 shrink-0" />}
                  </button>
                )
              })}
            </div>
          </div>
        </>
      )}
    </div>
  )
}
