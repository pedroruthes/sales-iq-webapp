import { Outlet } from 'react-router-dom'
import { VenetianMask, X } from 'lucide-react'
import { useQueryClient } from '@tanstack/react-query'
import { useSessaoUnica } from '@/hooks/useSessaoUnica'
import { useViewAsPerfilOptional } from '@/auth/ViewAsPerfilContext'
import { perfilLabel } from '@/types/admin'
import { Topbar } from './Topbar'
import { Sidebar } from './Sidebar'
import { LayoutMetaProvider, useLayoutMeta } from './LayoutMetaContext'
import { cn, upperNome } from '@/lib/utils'

function ShellChrome() {
  useSessaoUnica()
  const { meta } = useLayoutMeta()
  const viewAs = useViewAsPerfilOptional()
  const queryClient = useQueryClient()
  const alvo = viewAs?.viewAsUser
  const viewing = Boolean(viewAs?.isViewingAs && alvo)

  const voltarAdmin = () => {
    viewAs?.limparViewAs()
    queryClient.clear()
  }

  return (
    <div
      className={cn(
        'flex h-screen bg-[var(--bg-page)] overflow-hidden',
        viewing && 'ring-[3px] ring-inset ring-[var(--acc)]'
      )}
    >
      <Sidebar />
      <div className="flex flex-col flex-1 min-w-0 min-h-0">
        <Topbar titulo={meta.titulo} breadcrumb={meta.breadcrumb} />
        {viewing && alvo && (
          <div className="flex items-center gap-2 px-4 lg:px-6 py-1.5 bg-[var(--acc-pale)] border-b border-[var(--acc-border)] text-[var(--ink)] shrink-0">
            <VenetianMask className="w-3.5 h-3.5 text-[var(--acc)] shrink-0" />
            <p className="text-[12px] flex-1 min-w-0 truncate">
              Vendo como <strong className="text-[var(--acc)]">{upperNome(alvo.nome)}</strong>
              <span className="text-[var(--ink-ghost)]">
                {' '}· {perfilLabel(alvo.perfil)} — dados e permissões como se estivesse logado nesta conta
              </span>
            </p>
            <button
              type="button"
              onClick={voltarAdmin}
              className="inline-flex items-center gap-1 h-7 px-2.5 rounded-lg text-[12px] font-medium bg-white border border-[var(--acc-border)] text-[var(--acc)] hover:bg-[var(--acc-pale)] transition-colors shrink-0"
            >
              <X className="w-3.5 h-3.5" /> Voltar ao admin
            </button>
          </div>
        )}
        <main className="flex-1 overflow-y-auto bg-[var(--bg-page)] min-w-0">
          <Outlet />
        </main>
      </div>
    </div>
  )
}

/** Shell persistente: Topbar/Sidebar/sessão não remonta a cada troca de rota. */
export function AppShell() {
  return (
    <LayoutMetaProvider>
      <ShellChrome />
    </LayoutMetaProvider>
  )
}
