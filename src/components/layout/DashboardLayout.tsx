import { useEffect, type ReactNode } from 'react'
import { usePathname } from '@/lib/navigation'
import { useSessaoUnica } from '@/hooks/useSessaoUnica'
import { Topbar } from './Topbar'
import { Sidebar } from './Sidebar'
import { useLayoutMeta } from './LayoutMetaContext'
import { PageHeader, PageSkeleton } from '@/components/ui'
import { breadcrumbFor, type Crumb } from '@/lib/breadcrumbs'
import { cn } from '@/lib/utils'

interface Props {
  children: ReactNode
  /** Título da página (aparece no PageHeader e fallback no topbar) */
  titulo?: string
  /** Subtítulo descritivo abaixo do título */
  subtitulo?: string
  /**
   * Breadcrumb opcional. Se omitido, usa a hierarquia do menu (Seção > Página).
   * Se informado, substitui o padrão.
   */
  breadcrumb?: Crumb[]
  /** Níveis extras após o breadcrumb padrão (ex.: nome da loja) */
  breadcrumbExtra?: Crumb[]
  /** Ações do header (filtros, botões) */
  actions?: ReactNode
  /** Largura máxima do conteúdo, ex: max-w-[900px] */
  maxWidth?: string
  /** Se true, não renderiza PageHeader (página controla o header) */
  hideHeader?: boolean
  /** Conteúdo sem o wrapper page-content (casos especiais como lojas com sidebar) */
  bare?: boolean
  /** Enquanto true, mantém shell/filtros e troca o corpo por skeleton */
  loading?: boolean
  loadingLabel?: string
}

export function DashboardLayout({
  children,
  titulo,
  subtitulo,
  breadcrumb,
  breadcrumbExtra,
  actions,
  maxWidth,
  hideHeader = false,
  bare = false,
  loading = false,
  loadingLabel,
}: Props) {
  const pathname = usePathname()
  const { inShell, setMeta } = useLayoutMeta()
  // Fallback se a página for usada fora do AppShell (ex.: testes)
  useSessaoUnica()

  const crumbs = breadcrumb?.length
    ? breadcrumb
    : breadcrumbFor(pathname, breadcrumbExtra)

  useEffect(() => {
    if (!inShell) return
    setMeta({ titulo, breadcrumb: crumbs })
  }, [inShell, titulo, crumbs, setMeta])

  const body = loading ? <PageSkeleton label={loadingLabel ?? 'Carregando…'} /> : children

  const content = bare ? (
    body
  ) : (
    <div className={cn('page-content', maxWidth)}>
      {!hideHeader && titulo && (
        <PageHeader title={titulo} subtitle={subtitulo} actions={actions} />
      )}
      {body}
    </div>
  )

  // Dentro do AppShell: só o conteúdo da página (Topbar/Sidebar já montados)
  if (inShell) {
    return content
  }

  return (
    <div className="flex flex-col h-screen bg-[var(--bg-page)] overflow-hidden">
      <Topbar titulo={titulo} breadcrumb={crumbs} />
      <div className="flex flex-1 overflow-hidden min-h-0">
        <Sidebar />
        <main className="flex-1 overflow-y-auto bg-[var(--bg-page)] min-w-0">
          {content}
        </main>
      </div>
    </div>
  )
}
