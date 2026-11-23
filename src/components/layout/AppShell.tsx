import { Outlet } from 'react-router-dom'
import { useSessaoUnica } from '@/hooks/useSessaoUnica'
import { Topbar } from './Topbar'
import { Sidebar } from './Sidebar'
import { LayoutMetaProvider, useLayoutMeta } from './LayoutMetaContext'

function ShellChrome() {
  useSessaoUnica()
  const { meta } = useLayoutMeta()

  return (
    <div className="flex flex-col h-screen bg-[var(--bg-page)] overflow-hidden">
      <Topbar titulo={meta.titulo} breadcrumb={meta.breadcrumb} />
      <div className="flex flex-1 overflow-hidden min-h-0">
        <Sidebar />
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
