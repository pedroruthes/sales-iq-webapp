import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Check, ChevronsUpDown, Search } from 'lucide-react'
import { useFiliais } from '@/hooks/useFiliais'
import { useCurrentUser } from '@/hooks/useSession'
import { cn } from '@/lib/utils'

const STORAGE_KEY = 'salesiq-escopo-filial'

/** Prefixo para escopo de grupo (todas as lojas do tenant) */
export const ESCOPO_GRUPO_PREFIX = 'g:'

export function isEscopoGrupo(codigo: string): boolean {
  return codigo.startsWith(ESCOPO_GRUPO_PREFIX)
}

export function parseEscopoGrupo(codigo: string): number | null {
  if (!isEscopoGrupo(codigo)) return null
  const n = parseInt(codigo.slice(ESCOPO_GRUPO_PREFIX.length), 10)
  return Number.isFinite(n) && n > 0 ? n : null
}

export function escopoGrupo(tenantId: number): string {
  return `${ESCOPO_GRUPO_PREFIX}${tenantId}`
}

export function useEscopoFilial() {
  // Lazy init síncrono — evita double-fetch (todas as lojas → escopo salvo)
  const [codigo, setCodigo] = useState<string>(() => {
    try {
      return localStorage.getItem(STORAGE_KEY) ?? ''
    } catch {
      return ''
    }
  })

  const setEscopo = useCallback((cod: string) => {
    setCodigo(cod)
    try {
      if (cod) localStorage.setItem(STORAGE_KEY, cod)
      else localStorage.removeItem(STORAGE_KEY)
    } catch { /* ignore */ }
    window.dispatchEvent(new CustomEvent('salesiq:escopo', { detail: cod }))
  }, [])

  useEffect(() => {
    const onChange = (e: Event) => {
      const detail = (e as CustomEvent<string>).detail
      setCodigo(detail ?? '')
    }
    window.addEventListener('salesiq:escopo', onChange)
    return () => window.removeEventListener('salesiq:escopo', onChange)
  }, [])

  return { codigo, setEscopo }
}

const BADGE_DEMO = (
  <span className="text-[10px] font-semibold uppercase tracking-wide px-1.5 py-0.5 rounded bg-amber-100 text-amber-800 border border-amber-200 shrink-0">
    Demo
  </span>
)

/**
 * Seletor de grupo / loja (escopo global dos dados).
 * Fica em destaque no header: é o filtro principal de todo o sistema.
 */
export function EscopoSelector({ compact = false }: { compact?: boolean }) {
  const user = useCurrentUser()
  const { data: filiais } = useFiliais()
  const { codigo, setEscopo } = useEscopoFilial()
  const [open, setOpen] = useState(false)
  const [busca, setBusca] = useState('')
  const raiz = useRef<HTMLDivElement>(null)

  const lista = filiais ?? []

  // Quem tem mais de uma loja (JWT, lista da API ou perfil) pode escolher escopo
  const podeEscolher =
    user.isAdmin ||
    user.filiais.length > 1 ||
    lista.length > 1 ||
    user.isProprietario ||
    user.isSupervisora

  const grupos = useMemo(() => {
    const map = new Map<number, { id: number; nome: string; filiais: typeof lista }>()
    for (const f of lista) {
      const tid = Number(f._TENANT_ID) || 0
      if (!tid) continue
      const atual = map.get(tid)
      const nome = f._TENANT_NOME?.trim() || `Grupo ${tid}`
      if (!atual) {
        map.set(tid, { id: tid, nome, filiais: [f] })
      } else {
        atual.filiais.push(f)
        if (f._TENANT_NOME?.trim()) atual.nome = f._TENANT_NOME.trim()
      }
    }
    return [...map.values()].sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR'))
  }, [lista])

  const tenantIdEscopo = parseEscopoGrupo(codigo)
  const selecionada = useMemo(
    () =>
      tenantIdEscopo
        ? undefined
        : lista.find(f => String(f.COD_FILIAL).trim() === String(codigo).trim()),
    [lista, codigo, tenantIdEscopo]
  )
  const grupoSelecionado = useMemo(
    () => (tenantIdEscopo ? grupos.find(g => g.id === tenantIdEscopo) : undefined),
    [grupos, tenantIdEscopo]
  )

  useEffect(() => {
    if (!podeEscolher && user.filialPadrao && !codigo) {
      setEscopo(user.filialPadrao)
    }
  }, [podeEscolher, user.filialPadrao, codigo, setEscopo])

  const varios = grupos.length > 1 || user.isAdmin

  const eyebrow = podeEscolher
    ? (varios ? 'Grupo / loja' : 'Loja em análise')
    : 'Loja ativa'

  const valueLabel = selecionada
    ? (selecionada.FILIAL || selecionada.COD_FILIAL)
    : grupoSelecionado
      ? `${grupoSelecionado.nome} (todas)`
      : podeEscolher
        ? (varios ? 'Todas as lojas' : 'Todas as minhas lojas')
        : (lista.find(f => f.COD_FILIAL === user.filialPadrao)?.FILIAL
            ?? user.filialPadrao
            ?? 'Selecionar')

  const mostrarGrupos = grupos.length > 0

  const fechar = useCallback(() => { setOpen(false); setBusca('') }, [])

  // Fecha ao clicar fora ou com Esc (o header usa backdrop-filter, então overlay fixed não funciona)
  useEffect(() => {
    if (!open) return
    const onDown = (e: MouseEvent) => {
      if (raiz.current && !raiz.current.contains(e.target as Node)) fechar()
    }
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') fechar() }
    document.addEventListener('mousedown', onDown)
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('mousedown', onDown)
      document.removeEventListener('keydown', onKey)
    }
  }, [open, fechar])
  const escolher = (cod: string) => { setEscopo(cod); fechar() }

  // Filtro de busca (por nome da loja, código ou nome do grupo)
  const q = busca.trim().toLowerCase()
  const casa = (f: (typeof lista)[number]) =>
    !q || (f.FILIAL || '').toLowerCase().includes(q) || String(f.COD_FILIAL).trim().toLowerCase().includes(q)
  const gruposFiltrados = useMemo(
    () =>
      grupos
        .map(g => ({
          ...g,
          filiais: !q || g.nome.toLowerCase().includes(q) ? g.filiais : g.filiais.filter(casa),
        }))
        .filter(g => g.filiais.length > 0),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [grupos, q]
  )
  const listaFiltrada = useMemo(
    () => lista.filter(casa),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [lista, q]
  )
  const totalLojas = lista.length

  const itemCls = (ativo: boolean) =>
    cn(
      'flex items-center gap-2.5 w-full text-[13px] text-left transition-colors',
      ativo
        ? 'bg-[var(--acc-pale)] text-[var(--acc)] font-medium'
        : 'text-[var(--ink-muted)] hover:bg-[var(--bg-subtle)]'
    )

  // Texto de apoio (2ª linha) e sigla para o menu recolhido
  const detalhe = selecionada
    ? `Loja ${String(selecionada.COD_FILIAL).trim()}`
    : grupoSelecionado
      ? `${grupoSelecionado.filiais.length} ${grupoSelecionado.filiais.length === 1 ? 'loja' : 'lojas'}`
      : podeEscolher
        ? `${totalLojas} ${totalLojas === 1 ? 'loja' : 'lojas'}`
        : `Loja ${String(user.filialPadrao ?? '').trim()}`.trim()

  const sigla = selecionada
    ? String(selecionada.COD_FILIAL).trim().slice(0, 4)
    : grupoSelecionado
      ? grupoSelecionado.nome.replace(/[^A-Za-zÀ-ú0-9]/g, '').slice(0, 3).toUpperCase()
      : podeEscolher
        ? 'TODAS'
        : String(user.filialPadrao ?? '').trim().slice(0, 4)

  // Perfil com uma única loja: apenas informa, sem seleção
  if (!podeEscolher) {
    return (
      <div className={cn('pt-3.5 pb-3.5 border-b border-[var(--border)]', compact ? 'px-2' : 'px-4')}>
        <div
          className={cn(
            'rounded-[10px] border border-[var(--border-md)] bg-[var(--bg-page)] min-w-0',
            compact ? 'h-10 flex items-center justify-center text-[10px] font-bold text-[var(--ink-muted)]' : 'px-3 py-2'
          )}
          title={`${eyebrow}: ${valueLabel}`}
        >
          {compact ? sigla : (
            <>
              <div className="text-[13px] font-semibold text-[var(--ink)] truncate leading-tight">{valueLabel}</div>
              <div className="text-[11px] text-[var(--ink-ghost)] truncate leading-tight mt-0.5">{detalhe}</div>
            </>
          )}
        </div>
      </div>
    )
  }

  return (
    <div
      ref={raiz}
      className={cn('relative shrink-0 min-w-0 pt-3.5 pb-3.5 border-b border-[var(--border)]', compact ? 'px-2' : 'px-4')}
    >
      <button
        type="button"
        onClick={() => (open ? fechar() : setOpen(true))}
        aria-haspopup="listbox"
        aria-expanded={open}
        title={`${eyebrow}: ${valueLabel}`}
        className={cn(
          'group w-full flex items-center rounded-[10px] border border-[var(--border-md)] bg-[var(--surface)] transition-all text-left',
          'hover:border-[var(--ink-ghost)] hover:shadow-sm',
          open && 'border-[var(--ink-ghost)] shadow-sm',
          compact ? 'h-10 justify-center text-[10px] font-bold text-[var(--ink-muted)]' : 'gap-2 px-3 py-2'
        )}
      >
        {compact ? sigla : (
          <>
            <div className="min-w-0 flex-1">
              <div className="text-[13px] font-semibold text-[var(--ink)] truncate leading-tight flex items-center gap-1.5">
                <span className="truncate">{valueLabel}</span>
                {selecionada?.IS_DEMO && BADGE_DEMO}
              </div>
              <div className="text-[11px] text-[var(--ink-ghost)] truncate leading-tight mt-0.5">{detalhe}</div>
            </div>
            <ChevronsUpDown className="w-4 h-4 text-[var(--ink-ghost)] group-hover:text-[var(--ink-muted)] shrink-0 transition-colors" />
          </>
        )}
      </button>

      {open && (
        <>
          <div
            role="listbox"
            className={cn(
              'absolute top-[calc(100%-0.5rem)] w-[min(360px,calc(100vw-2rem))] z-40',
              'bg-[var(--surface)] border border-[var(--border)] rounded-2xl shadow-[var(--shadow-card2)] overflow-hidden',
              compact ? 'left-2' : 'left-3'
            )}
          >
            <div className="px-4 pt-3.5 pb-3 border-b border-[var(--border)]">
              <div className="text-[14px] font-semibold text-[var(--ink)] leading-snug">Escopo de análise</div>
              <div className="text-[12px] text-[var(--ink-ghost)] leading-snug mt-0.5">
                Define de quais lojas os dados do sistema são exibidos
              </div>
              {totalLojas > 6 && (
                <div className="relative mt-3">
                  <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[var(--ink-ghost)]" />
                  <input
                    autoFocus
                    value={busca}
                    onChange={e => setBusca(e.target.value)}
                    placeholder="Buscar grupo ou loja…"
                    className="input-base pl-9"
                  />
                </div>
              )}
            </div>

            <div className="max-h-[360px] overflow-y-auto py-1.5">
              {!q && (
                <button
                  type="button"
                  onClick={() => escolher('')}
                  className={cn(itemCls(!codigo), 'px-4 py-2.5')}
                >
                  <span className="flex-1">Todas as lojas</span>
                  <span className="text-[11px] text-[var(--ink-ghost)] font-normal shrink-0">{totalLojas}</span>
                  {!codigo && <Check className="w-4 h-4 shrink-0" />}
                </button>
              )}

              {mostrarGrupos && gruposFiltrados.map(g => {
                const valor = escopoGrupo(g.id)
                const ativo = codigo === valor
                return (
                  <div key={`grupo-${g.id}`} className="mt-1">
                    <button
                      type="button"
                      onClick={() => escolher(valor)}
                      className={cn(itemCls(ativo), 'px-4 py-2.5')}
                    >
                      <span className="flex-1 truncate min-w-0">
                        {g.nome}
                        <span className="text-[11px] text-[var(--ink-ghost)] font-normal ml-1.5">
                          {g.filiais.length} {g.filiais.length === 1 ? 'loja' : 'lojas'}
                        </span>
                      </span>
                      {ativo && <Check className="w-4 h-4 shrink-0" />}
                    </button>
                    {g.filiais.map(f => {
                      const cod = String(f.COD_FILIAL).trim()
                      const sel = !tenantIdEscopo && cod === String(codigo).trim()
                      return (
                        <button
                          type="button"
                          key={`${f._TENANT_ID ?? ''}-${cod}`}
                          onClick={() => escolher(cod)}
                          className={cn(itemCls(sel), 'pl-8 pr-4 py-2')}
                        >
                          <span className="flex-1 truncate min-w-0">{f.FILIAL || cod}</span>
                          {f.IS_DEMO && BADGE_DEMO}
                          <span className="text-[11px] text-[var(--ink-ghost)] font-normal shrink-0">{cod}</span>
                          {sel && <Check className="w-3.5 h-3.5 shrink-0" />}
                        </button>
                      )
                    })}
                  </div>
                )
              })}

              {!mostrarGrupos && listaFiltrada.map(f => {
                const cod = String(f.COD_FILIAL).trim()
                const sel = cod === String(codigo).trim()
                return (
                  <button
                    type="button"
                    key={`${f._TENANT_ID ?? ''}-${cod}`}
                    onClick={() => escolher(cod)}
                    className={cn(itemCls(sel), 'px-4 py-2.5')}
                  >
                    <span className="flex-1 truncate min-w-0">{f.FILIAL || cod}</span>
                    {f.IS_DEMO && BADGE_DEMO}
                    <span className="text-[11px] text-[var(--ink-ghost)] font-normal shrink-0">{cod}</span>
                    {sel && <Check className="w-4 h-4 shrink-0" />}
                  </button>
                )
              })}

              {q && (mostrarGrupos ? gruposFiltrados.length === 0 : listaFiltrada.length === 0) && (
                <div className="px-4 py-6 text-center text-[13px] text-[var(--ink-ghost)]">
                  Nenhum grupo ou loja encontrado
                </div>
              )}
            </div>
          </div>
        </>
      )}
    </div>
  )
}
