import Link from '@/lib/Link'
import { usePathname } from '@/lib/navigation'
import { useSession } from '@/lib/next-auth-react'
import { useEffect, useMemo, useState } from 'react'
import {
  LayoutDashboard, TrendingUp, Trophy, ArrowLeftRight, Sparkles,
  ChevronDown, BarChart3, Heart, Shield, Settings, ChevronsLeft, ChevronsRight,
  type LucideIcon,
} from 'lucide-react'
import { SidebarUser } from './SidebarUser'
import { EscopoSelector } from './EscopoSelector'
import { cn } from '@/lib/utils'
import type { Perfil } from '@/lib/acesso'

const TODOS  = ['admin','proprietario','dono_grupo','gerente_grupo','analista','supervisora','gerente_loja','vendedora'] as Perfil[]
const SEM_VEND = ['admin','proprietario','dono_grupo','gerente_grupo','analista','supervisora','gerente_loja'] as Perfil[]
const ADMIN  = ['admin'] as Perfil[]

type NavItem = {
  label: string
  href: string
  perfis: Perfil[]
  badge?: string
  badgeColor?: string
  soon?: boolean
}

/** Grupo do menu: ícone no grupo, subitens sem ícone. Grupo com 1 item vira link direto. */
type NavGroup = {
  id: string
  label: string
  icon: LucideIcon
  perfis?: Perfil[]
  items: NavItem[]
}

const NAV: NavGroup[] = [
  { id: 'visao-geral', label: 'Visão geral', icon: LayoutDashboard, items: [
    { label: 'Dashboard', href: '/dashboard',       perfis: TODOS     },
    { label: 'Lojas',     href: '/dashboard/lojas', perfis: SEM_VEND  },
  ]},
  { id: 'analises', label: 'Análises', icon: TrendingUp, items: [
    { label: 'Vendas',       href: '/dashboard/vendas',       perfis: TODOS    },
    { label: 'Clientes',     href: '/dashboard/clientes',     perfis: SEM_VEND },
    { label: 'Estoque',      href: '/dashboard/estoque',      perfis: TODOS    },
    { label: 'Vendedores',   href: '/dashboard/vendedores',   perfis: SEM_VEND },
  ]},
  { id: 'inteligencia', label: 'Inteligência', icon: Sparkles, perfis: SEM_VEND, items: [
    { label: 'IA & Insights',  href: '/dashboard/ia',             badge: 'Novo', badgeColor: 'success', perfis: SEM_VEND },
    { label: 'Curva ABC',      href: '/dashboard/estoque',        perfis: TODOS    },
    { label: 'OTB',            href: '/dashboard/estoque/otb',    soon: true,   perfis: SEM_VEND },
    { label: 'Transferências', href: '/dashboard/transferencias', perfis: SEM_VEND },
  ]},
  { id: 'performance', label: 'Performance', icon: Trophy, perfis: TODOS, items: [
    { label: 'Score',         href: '/dashboard/score',       perfis: TODOS },
    { label: 'Lista da Vez',  href: '/dashboard/lista-vez',   perfis: TODOS },
    { label: 'Gamificação',   href: '/dashboard/gamificacao', perfis: TODOS },
    { label: 'PDCA Digital',  href: '/dashboard/pdca',        perfis: SEM_VEND },
  ]},
  { id: 'crm', label: 'CRM', icon: Heart, perfis: TODOS, items: [
    { label: 'Relacionamento', href: '/dashboard/crm', perfis: TODOS },
  ]},
  { id: 'comparativos', label: 'Comparativos', icon: ArrowLeftRight, perfis: SEM_VEND, items: [
    { label: 'Ranking lojas', href: '/dashboard/ranking',     perfis: SEM_VEND },
    { label: 'Loja vs Rede',  href: '/dashboard/comparativo', perfis: SEM_VEND },
  ]},
  { id: 'configuracoes', label: 'Configurações', icon: Settings, perfis: SEM_VEND, items: [
    { label: 'Metas',           href: '/dashboard/metas',  perfis: SEM_VEND },
    { label: 'Diário de ações', href: '/dashboard/diario', perfis: SEM_VEND },
  ]},
  { id: 'admin', label: 'Administração', icon: Shield, perfis: ADMIN, items: [
    { label: 'Painel',         href: '/dashboard/admin/painel',        perfis: ADMIN },
    { label: 'Indicadores',    href: '/dashboard/indicadores',         perfis: ADMIN },
    { label: 'Administração',  href: '/dashboard/admin',               perfis: ADMIN },
    { label: 'Licenças',       href: '/dashboard/admin/licencas',      perfis: ADMIN },
    { label: 'Sincronização',  href: '/dashboard/admin/sincronizacao', perfis: ADMIN },
  ]},
]

const STORAGE_KEY = 'salesiq-sidebar-collapsed'
const LARGURA_RECOLHIDO = 72

function lerRecolhido(): boolean {
  try {
    const salvo = localStorage.getItem(STORAGE_KEY)
    if (salvo !== null) return salvo === '1'
  } catch { /* ignore */ }
  // Sem preferência salva: começa recolhido em telas pequenas
  return typeof window !== 'undefined' && window.innerWidth < 1024
}

function Badge({ item, ativo }: { item: NavItem; ativo: boolean }) {
  if (item.soon) {
    return (
      <span className="shrink-0 text-[10px] font-medium leading-none bg-[var(--warn-bg)] text-[var(--warn)] rounded-md px-1.5 py-1 whitespace-nowrap">
        Em breve
      </span>
    )
  }
  if (!item.badge) return null
  return (
    <span className={cn(
      'shrink-0 text-[10px] font-semibold leading-none px-1.5 py-1 rounded-md whitespace-nowrap',
      item.badgeColor === 'success'
        ? 'bg-[var(--success-bg)] text-[var(--success)]'
        : 'bg-[var(--acc-pale)] text-[var(--acc)]',
      ativo && 'ring-1 ring-current/20'
    )}>
      {item.badge}
    </span>
  )
}

/** Subitem: texto simples com "trilho" ligando à linha vertical do grupo. */
function SubLink({ item, ativo, onNavigate }: { item: NavItem; ativo: boolean; onNavigate?: () => void }) {
  return (
    <Link
      href={item.soon ? '#' : item.href}
      onClick={e => { if (item.soon) e.preventDefault(); else onNavigate?.() }}
      aria-disabled={item.soon}
      aria-current={ativo ? 'page' : undefined}
      title={item.label}
      className={cn(
        'relative ml-3.5 flex items-center gap-2 min-h-[32px] pl-3 pr-2 py-1.5 rounded-lg text-[13px] transition-colors',
        ativo
          ? 'bg-[var(--acc-pale)] text-[var(--acc)] font-semibold'
          : 'text-[var(--ink-faint)] hover:bg-[var(--bg-subtle)] hover:text-[var(--ink)]',
        item.soon && 'opacity-50 cursor-not-allowed hover:bg-transparent hover:text-[var(--ink-faint)]'
      )}
    >
      <span
        aria-hidden
        className={cn(
          'absolute -left-3.5 top-1/2 -translate-y-1/2 w-3.5 rounded-r-full transition-colors',
          ativo ? 'h-0.5 bg-[var(--acc)]' : 'h-px bg-[var(--border-md)]'
        )}
      />
      <span className="flex-1 min-w-0 truncate leading-snug">{item.label}</span>
      <Badge item={item} ativo={ativo} />
    </Link>
  )
}

export function Sidebar() {
  const pathname = usePathname()
  const { data: session } = useSession()
  const perfil = ((session?.user as { perfil?: string } | undefined)?.perfil ?? '') as Perfil
  const [recolhido, setRecolhido] = useState<boolean>(lerRecolhido)
  const [abertos, setAbertos] = useState<Record<string, boolean>>({})
  const [flyout, setFlyout] = useState<{ id: string; top: number } | null>(null)

  useEffect(() => {
    try { localStorage.setItem(STORAGE_KEY, recolhido ? '1' : '0') } catch { /* ignore */ }
    setFlyout(null)
  }, [recolhido])

  const pode = (p?: Perfil[]) => !p || p.includes(perfil)

  // Grupos visíveis para o perfil atual
  const grupos = useMemo(
    () =>
      NAV
        .filter(g => pode(g.perfis))
        .map(g => ({ ...g, items: g.items.filter(i => pode(i.perfis)) }))
        .filter(g => g.items.length > 0),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [perfil]
  )

  const matchRoute = (href: string) => {
    if (href === '/dashboard') return pathname === '/dashboard'
    return pathname === href || pathname.startsWith(`${href}/`)
  }

  // Só o href mais longo que casa com a rota fica ativo
  // (evita /dashboard/admin ativo em /dashboard/admin/licencas)
  const hrefAtivo = grupos
    .flatMap(g => g.items.filter(i => !i.soon).map(i => i.href))
    .filter(matchRoute)
    .sort((a, b) => b.length - a.length)[0]

  // Se o mesmo href existir em dois grupos, só o primeiro fica ativo
  const grupoAtivoId = grupos.find(g => g.items.some(i => !i.soon && i.href === hrefAtivo))?.id
  const ativo = (g: { id: string }, i: NavItem) => !i.soon && i.href === hrefAtivo && g.id === grupoAtivoId

  // Abre automaticamente o grupo da rota atual
  useEffect(() => {
    if (grupoAtivoId) setAbertos(a => (a[grupoAtivoId] ? a : { ...a, [grupoAtivoId]: true }))
  }, [grupoAtivoId])

  const grupoFlyout = flyout ? grupos.find(g => g.id === flyout.id) : undefined

  return (
    <aside
      className="relative z-30 bg-[var(--surface)] border-r border-[var(--border)] flex flex-col shrink-0 h-full min-h-0 transition-[width] duration-200 ease-out"
      style={{ width: recolhido ? LARGURA_RECOLHIDO : 'var(--sidebar-w)' }}
    >
      {/* Logo */}
      <div
        className={cn(
          'flex items-center shrink-0 border-b border-[var(--border)]',
          recolhido ? 'justify-center px-2' : 'px-4'
        )}
        style={{ height: 'var(--topbar-h)' }}
      >
        <Link
          href="/dashboard"
          title="SalesIQ"
          className="flex items-center gap-3.5 hover:opacity-80 transition-opacity min-w-0"
        >
          <div className="w-9 h-9 bg-[var(--acc)] rounded-[11px] flex items-center justify-center shadow-sm shrink-0">
            <BarChart3 className="w-[18px] h-[18px] text-white" />
          </div>
          {!recolhido && (
            <div className="flex flex-col min-w-0">
              <span className="text-[16px] font-semibold text-[var(--ink)] tracking-[-0.02em] leading-tight truncate">
                SalesIQ
              </span>
              <span className="text-[11px] text-[var(--ink-ghost)] leading-tight truncate">
                Inteligência comercial
              </span>
            </div>
          )}
        </Link>
      </div>

      {/* Botão recolher/expandir (fixo na borda do menu) */}
      <button
        type="button"
        onClick={() => setRecolhido(v => !v)}
        aria-label={recolhido ? 'Expandir menu' : 'Recolher menu'}
        title={recolhido ? 'Expandir menu' : 'Recolher menu'}
        aria-expanded={!recolhido}
        className="absolute -right-3 top-[17px] z-10 w-6 h-6 rounded-full bg-[var(--surface)] border border-[var(--border)] shadow-sm flex items-center justify-center text-[var(--ink-faint)] hover:text-[var(--acc)] hover:border-[var(--acc-border)] transition-colors"
      >
        {recolhido ? <ChevronsRight className="w-3.5 h-3.5" /> : <ChevronsLeft className="w-3.5 h-3.5" />}
      </button>

      {/* Grupo / loja: escopo principal do sistema */}
      <EscopoSelector compact={recolhido} />

      <nav
        className={cn(
          'flex-1 overflow-y-auto overflow-x-hidden min-h-0 py-3 flex flex-col gap-0.5',
          recolhido ? 'px-2' : 'px-2.5'
        )}
      >
        {grupos.map(g => {
          const Icon = g.icon
          const unico = g.items.length === 1
          const itemUnico = g.items[0]
          const grupoAtivo = g.id === grupoAtivoId
          const aberto = !!abertos[g.id]

          const btnCls = cn(
            'group w-full flex items-center rounded-[10px] min-h-[40px] text-[13px] transition-colors',
            recolhido ? 'justify-center px-0' : 'gap-3.5 px-2.5',
            grupoAtivo
              ? (recolhido || unico ? 'bg-[var(--acc-pale)] text-[var(--acc)]' : 'bg-[var(--bg-subtle)] text-[var(--ink)]')
              : 'text-[var(--ink)] hover:bg-[var(--bg-subtle)]'
          )
          const iconeCls = cn(
            'shrink-0 transition-colors',
            recolhido ? 'w-[18px] h-[18px]' : 'w-4 h-4',
            grupoAtivo ? 'text-[var(--acc)]' : 'text-[var(--ink-ghost)] group-hover:text-[var(--ink-faint)]'
          )

          // Grupo com um único item: link direto
          if (unico) {
            return (
              <Link
                key={g.id}
                href={itemUnico.soon ? '#' : itemUnico.href}
                title={g.label}
                aria-current={grupoAtivo ? 'page' : undefined}
                className={btnCls}
              >
                <Icon className={iconeCls} />
                {!recolhido && <span className="flex-1 min-w-0 truncate text-left font-semibold leading-snug">{g.label}</span>}
              </Link>
            )
          }

          return (
            <div key={g.id}>
              <button
                type="button"
                title={g.label}
                aria-expanded={recolhido ? undefined : aberto}
                onClick={e => {
                  if (recolhido) {
                    const r = (e.currentTarget as HTMLButtonElement).getBoundingClientRect()
                    setFlyout(f => (f?.id === g.id ? null : { id: g.id, top: r.top }))
                  } else {
                    setAbertos(a => ({ ...a, [g.id]: !a[g.id] }))
                  }
                }}
                className={btnCls}
              >
                <Icon className={iconeCls} />
                {!recolhido && (
                  <>
                    <span className="flex-1 min-w-0 truncate text-left font-semibold leading-snug">{g.label}</span>
                    <ChevronDown className={cn(
                      'w-4 h-4 text-[var(--ink-ghost)] shrink-0 transition-transform duration-200',
                      !aberto && '-rotate-90'
                    )} />
                  </>
                )}
              </button>

              {!recolhido && (
                <div
                  className={cn(
                    'grid transition-[grid-template-rows] duration-200 ease-out',
                    aberto ? 'grid-rows-[1fr]' : 'grid-rows-[0fr]'
                  )}
                >
                  <div className="overflow-hidden" aria-hidden={!aberto} inert={!aberto}>
                    <div className="relative ml-[18px] mt-1 mb-2 flex flex-col gap-0.5">
                      <span aria-hidden className="absolute left-0 top-0 bottom-4 w-px bg-[var(--border-md)]" />
                      {g.items.map(item => (
                        <SubLink key={`${item.href}-${item.label}`} item={item} ativo={ativo(g, item)} />
                      ))}
                    </div>
                  </div>
                </div>
              )}
            </div>
          )
        })}
      </nav>

      {/* Submenu flutuante (menu recolhido) */}
      {recolhido && flyout && grupoFlyout && (
        <>
          <div className="fixed inset-0 z-40" onClick={() => setFlyout(null)} />
          <div
            className="fixed z-50 w-56 bg-[var(--surface)] border border-[var(--border)] rounded-2xl shadow-[var(--shadow-card2)] p-2"
            style={{ left: LARGURA_RECOLHIDO + 8, top: Math.max(8, Math.min(flyout.top, window.innerHeight - (grupoFlyout.items.length * 36 + 56))) }}
          >
            <div className="flex items-center gap-2 px-2.5 pt-1.5 pb-2 text-[11px] font-semibold uppercase tracking-[0.04em] text-[var(--ink-ghost)]">
              <grupoFlyout.icon className="w-3.5 h-3.5" />
              {grupoFlyout.label}
            </div>
            <div className="flex flex-col gap-0.5">
              {grupoFlyout.items.map(item => {
                const ativoItem = ativo(grupoFlyout, item)
                return (
                  <Link
                    key={`${item.href}-${item.label}`}
                    href={item.soon ? '#' : item.href}
                    onClick={e => { if (item.soon) e.preventDefault(); else setFlyout(null) }}
                    aria-disabled={item.soon}
                    className={cn(
                      'flex items-center gap-2 min-h-[34px] px-2.5 py-1.5 rounded-lg text-[13px] transition-colors',
                      ativoItem
                        ? 'bg-[var(--acc-pale)] text-[var(--acc)] font-semibold'
                        : 'text-[var(--ink-muted)] hover:bg-[var(--bg-subtle)] hover:text-[var(--ink)]',
                      item.soon && 'opacity-50 cursor-not-allowed hover:bg-transparent'
                    )}
                  >
                    <span className="flex-1 min-w-0 truncate">{item.label}</span>
                    <Badge item={item} ativo={ativoItem} />
                  </Link>
                )
              })}
            </div>
          </div>
        </>
      )}

      <SidebarUser compact={recolhido} />
    </aside>
  )
}
