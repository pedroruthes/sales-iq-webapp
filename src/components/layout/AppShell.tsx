import { Outlet } from 'react-router-dom'
import { Eye, X } from 'lucide-react'
import { useSessaoUnica } from '@/hooks/useSessaoUnica'
import { useViewAsPerfilOptional } from '@/auth/ViewAsPerfilContext'
import { perfilLabel } from '@/types/admin'
import { Topbar } from './Topbar'
import { Sidebar } from './Sidebar'
import { LayoutMetaProvider, useLayoutMeta } from './LayoutMetaContext'

function ShellChrome() {
  useSessaoUnica()
  const { meta } = useLayoutMeta()
  const viewAs = useViewAsPerfilOptional()

  return (
    <div className="flex h-screen bg-[var(--bg-page)] overflow-hidden">
      <Sidebar />
      <div className="flex flex-col flex-1 min-w-0 min-h-0">
        <Topbar titulo={meta.titulo} breadcrumb={meta.breadcrumb} />
        {viewAs?.isViewingAs && viewAs.viewAsPerfil && (
          <div className="flex items-center gap-2 px-4 lg:px-6 py-1.5 bg-amber-50 border-b border-amber-200 text-amber-950 shrink-0">
            <Eye className="w-3.5 h-3.5 shrink-0" />
            <p className="text-[12px] flex-1 min-w-0 truncate">
              Você está visualizando a interface como <strong>{perfilLabel(viewAs.viewAsPerfil)}</strong>
              <span className="text-amber-800/80"> — sessão de administrador ativa</span>
            </p>
            <button
              type="button"
              onClick={() => viewAs.limparViewAs()}
              className="inline-flex items-center gap-1 h-7 px-2.5 rounded-lg text-[12px] font-medium bg-white border border-amber-200 hover:bg-amber-100 transition-colors shrink-0"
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
