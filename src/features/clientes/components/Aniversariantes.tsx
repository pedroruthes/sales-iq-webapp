import { useMemo, useState } from 'react'
import { Cake, Calendar, Check, ChevronDown, ChevronLeft, ChevronRight, ChevronsLeft, ChevronsRight, MessageCircle, Mail } from 'lucide-react'
import { Card, SectionTitle } from '@/components/ui'
import { cn, upperNome } from '@/lib/utils'
import { format } from 'date-fns'
import { ptBR } from 'date-fns/locale'
import { useAniversariantes } from '@/features/clientes/hooks/useClientesData'
import {
  DiasSemCompraFilter,
  DEFAULT_DIAS_RANGE,
  type DiasRange,
} from '@/features/clientes/components/DiasSemCompraFilter'

type Janela = 'hoje' | 'semana' | 'mes'

interface Aniversariante {
  CODIGO_CLIENTE: string; CLIENTE_VAREJO: string; ANIVERSARIO: string
  MES_ANIV: number; DIA_ANIV: number
  ULTIMA_COMPRA: string | null; DIAS_SEM_COMPRA: number | null
  DDD_CELULAR: string; CELULAR: string; EMAIL: string | null; FILIAL: string
}

const POR_PAGINA = 10

const JANELA_OPCOES: { id: Janela; label: string }[] = [
  { id: 'hoje', label: 'Hoje' },
  { id: 'semana', label: 'Esta semana' },
  { id: 'mes', label: 'Este mês' },
]

interface Props { filiais: string[] }

export function Aniversariantes({ filiais }: Props) {
  const [janela, setJanela] = useState<Janela>('semana')
  const [abrirJanela, setAbrirJanela] = useState(false)
  const [pagina, setPagina] = useState(1)
  const [diasRange, setDiasRange] = useState<DiasRange>(DEFAULT_DIAS_RANGE)
  const hoje = useMemo(() => new Date(), [])

  const { data: mesData, isFetching: fetchingMes } = useAniversariantes(filiais, 'mes')
  const { data: janelaData, isFetching: fetchingJanela } = useAniversariantes(filiais, janela)

  const listaMes = (mesData ?? []) as Aniversariante[]
  const base = (janela === 'mes' ? listaMes : (janelaData ?? [])) as Aniversariante[]

  const dados = useMemo(() => {
    return base.filter((a) => {
      const d = a.DIAS_SEM_COMPRA
      if (d == null) return true
      return d >= diasRange.diasMin && d <= diasRange.diasMax
    })
  }, [base, diasRange.diasMin, diasRange.diasMax])

  const contHoje = useMemo(() => {
    if (!listaMes.length) return null
    return listaMes.filter(
      (a) => a.MES_ANIV === hoje.getMonth() + 1 && a.DIA_ANIV === hoje.getDate()
    ).length
  }, [listaMes, hoje])

  const contSemana = useMemo(() => {
    if (!listaMes.length) return null
    const lim = new Date(hoje)
    lim.setHours(0, 0, 0, 0)
    const fim = new Date(lim)
    fim.setDate(fim.getDate() + 7)
    return listaMes.filter((a) => {
      const y = hoje.getFullYear()
      let dt = new Date(y, a.MES_ANIV - 1, a.DIA_ANIV)
      if (dt < lim) dt = new Date(y + 1, a.MES_ANIV - 1, a.DIA_ANIV)
      return dt >= lim && dt <= fim
    }).length
  }, [listaMes, hoje])

  const contMes = listaMes.length ? listaMes.length : null
  const contPorJanela: Record<Janela, number | null> = {
    hoje: contHoje,
    semana: contSemana,
    mes: contMes,
  }

  const loading = fetchingMes || fetchingJanela
  const totalPaginas = Math.ceil(dados.length / POR_PAGINA)
  const paginaAtual = dados.slice((pagina - 1) * POR_PAGINA, pagina * POR_PAGINA)
  const janelaLabel = JANELA_OPCOES.find((o) => o.id === janela)?.label ?? 'Período'

  return (
    <Card padding="sm">
      <div className="flex items-start justify-between gap-2 mb-3 flex-wrap">
        <SectionTitle label="Aniversariantes" icon={Cake} className="mb-0 flex-1" />

        <div className="flex items-center gap-2 flex-wrap">
          <div className="relative">
            <button
              type="button"
              onClick={() => setAbrirJanela((v) => !v)}
              className="filter-trigger"
            >
              <Calendar className="w-3.5 h-3.5 text-[var(--ink-ghost)]" />
              <span className="font-medium">
                {janelaLabel}
                {contPorJanela[janela] != null ? ` (${contPorJanela[janela]})` : ''}
              </span>
              <ChevronDown className={cn('w-3.5 h-3.5 text-[var(--ink-ghost)] transition-transform', abrirJanela && 'rotate-180')} />
            </button>
            {abrirJanela && (
              <>
                <div className="fixed inset-0 z-10" onClick={() => setAbrirJanela(false)} />
                <div className="absolute right-0 top-full mt-1.5 w-52 bg-[var(--surface)] border border-[var(--border)] rounded-xl shadow-card2 z-20 py-1.5">
                  {JANELA_OPCOES.map((op) => (
                    <button
                      key={op.id}
                      type="button"
                      onClick={() => {
                        setJanela(op.id)
                        setPagina(1)
                        setAbrirJanela(false)
                      }}
                      className={cn(
                        'flex items-center justify-between w-full px-3.5 py-2.5 text-[13px] transition-colors text-left',
                        janela === op.id
                          ? 'bg-[var(--acc-pale)] text-[var(--acc)] font-medium'
                          : 'text-[var(--ink-muted)] hover:bg-[var(--bg-subtle)]'
                      )}
                    >
                      <span>
                        {op.label}
                        {contPorJanela[op.id] != null ? ` · ${contPorJanela[op.id]}` : ''}
                      </span>
                      {janela === op.id && <Check className="w-3.5 h-3.5 shrink-0" />}
                    </button>
                  ))}
                </div>
              </>
            )}
          </div>

          <DiasSemCompraFilter
            value={diasRange}
            onChange={(v) => { setDiasRange(v); setPagina(1) }}
          />
        </div>
      </div>

      {loading ? (
        <div className="flex flex-col gap-2 py-2" aria-busy="true" aria-label="Carregando aniversariantes">
          {Array.from({ length: 5 }).map((_, i) => (
            <div key={i} className="h-12 rounded-lg bg-[var(--bg-subtle)] animate-pulse" />
          ))}
        </div>
      ) : paginaAtual.length === 0 ? (
        <div className="py-8 text-center">
          <Cake className="w-8 h-8 text-[var(--ink-ghost)] opacity-20 mx-auto mb-2" />
          <p className="text-[13px] text-[var(--ink-ghost)]">
            Nenhum aniversariante {janela === 'hoje' ? 'hoje' : janela === 'semana' ? 'esta semana' : 'este mês'}
          </p>
        </div>
      ) : (
        <div className="flex flex-col divide-y divide-[var(--border)]">
          {paginaAtual.map((a) => {
            const anivHoje = a.MES_ANIV === hoje.getMonth() + 1 && a.DIA_ANIV === hoje.getDate()
            const dtExib = new Date(hoje.getFullYear(), a.MES_ANIV - 1, a.DIA_ANIV)
            const temFone = a.DDD_CELULAR || a.CELULAR
            const waNro = `55${a.DDD_CELULAR ?? ''}${a.CELULAR ?? ''}`
            const msgWA = encodeURIComponent(
              `Olá ${a.CLIENTE_VAREJO.split(' ')[0]}! 🎂 Parabéns pelo seu aniversário! Temos uma surpresa especial para você na loja.`
            )
            const assunto = encodeURIComponent(`Feliz Aniversário, ${a.CLIENTE_VAREJO.split(' ')[0]}!`)
            const corpo = encodeURIComponent(
              `Olá ${a.CLIENTE_VAREJO.split(' ')[0]},\n\nParabéns pelo seu aniversário! 🎂\nTemos uma surpresa especial esperando por você na loja.\n\nAté breve!`
            )

            return (
              <div
                key={a.CODIGO_CLIENTE}
                className={cn(
                  'flex items-center gap-3 py-2.5 hover:bg-[var(--bg-subtle)] -mx-1 px-1 rounded-lg transition-colors',
                  anivHoje && 'bg-[var(--acc-pale)]'
                )}
              >
                <div className={cn(
                  'w-8 h-8 rounded-full flex items-center justify-center text-[13px] font-medium shrink-0',
                  anivHoje ? 'bg-[var(--acc)] text-white' : 'bg-[var(--acc-pale)] text-[var(--acc)]'
                )}>
                  {upperNome(a.CLIENTE_VAREJO).charAt(0)}
                </div>

                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-1.5">
                    <span className="text-[12px] font-medium text-[var(--ink)] truncate">
                      {upperNome(a.CLIENTE_VAREJO)}
                    </span>
                    {anivHoje && (
                      <span className="text-[13px] bg-[var(--acc)] text-white px-1.5 py-0.5 rounded-full shrink-0">
                        hoje!
                      </span>
                    )}
                  </div>
                  <div className="text-[12px] text-[var(--ink-ghost)] flex items-center gap-2">
                    <span>{format(dtExib, "dd 'de' MMM", { locale: ptBR })}</span>
                    {a.DIAS_SEM_COMPRA !== null && (
                      <span className={cn(
                        a.DIAS_SEM_COMPRA > 180 ? 'text-[var(--danger)]'
                          : a.DIAS_SEM_COMPRA > 90 ? 'text-[var(--warn)]'
                            : 'text-[var(--ink-ghost)]'
                      )}>
                        · última compra há {a.DIAS_SEM_COMPRA}d
                      </span>
                    )}
                  </div>
                </div>

                <div className="flex items-center gap-1.5 shrink-0">
                  {temFone && (
                    <button
                      onClick={() => window.open(`https://wa.me/${waNro}?text=${msgWA}`, '_blank')}
                      title="Enviar WhatsApp"
                      className="w-7 h-7 flex items-center justify-center rounded-lg bg-green-100 hover:bg-green-200 text-green-700 transition-colors"
                    >
                      <MessageCircle className="w-3.5 h-3.5" />
                    </button>
                  )}
                  {a.EMAIL && (
                    <button
                      onClick={() => window.open(`mailto:${a.EMAIL}?subject=${assunto}&body=${corpo}`, '_blank')}
                      title="Enviar e-mail"
                      className="w-7 h-7 flex items-center justify-center rounded-lg bg-[var(--acc-pale)] hover:bg-[var(--acc)] hover:text-white text-[var(--acc)] transition-colors"
                    >
                      <Mail className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              </div>
            )
          })}
        </div>
      )}

      {totalPaginas > 1 && !loading && (
        <div className="flex items-center justify-between mt-3 pt-3 border-t border-[var(--border)]">
          <span className="text-[12px] text-[var(--ink-ghost)]">
            {(pagina - 1) * POR_PAGINA + 1}–{Math.min(pagina * POR_PAGINA, dados.length)} de {dados.length}
          </span>
          <div className="flex items-center gap-1">
            <button
              onClick={() => setPagina(1)}
              disabled={pagina === 1}
              className="w-7 h-7 flex items-center justify-center rounded-lg border border-[var(--border)] hover:border-[var(--acc-border)] disabled:opacity-40 transition-colors"
              aria-label="Primeira página"
            >
              <ChevronsLeft className="w-3.5 h-3.5 text-[var(--ink-ghost)]" />
            </button>
            <button
              onClick={() => setPagina((p) => Math.max(1, p - 1))}
              disabled={pagina === 1}
              className="w-7 h-7 flex items-center justify-center rounded-lg border border-[var(--border)] hover:border-[var(--acc-border)] disabled:opacity-40 transition-colors"
              aria-label="Página anterior"
            >
              <ChevronLeft className="w-3.5 h-3.5 text-[var(--ink-ghost)]" />
            </button>
            {Array.from({ length: Math.min(totalPaginas, 5) }, (_, i) => {
              const pg = totalPaginas <= 5 ? i + 1
                : pagina <= 3 ? i + 1
                  : pagina >= totalPaginas - 2 ? totalPaginas - 4 + i
                    : pagina - 2 + i
              return (
                <button
                  key={pg}
                  onClick={() => setPagina(pg)}
                  className={cn(
                    'w-7 h-7 flex items-center justify-center rounded-lg text-[12px] font-medium transition-colors',
                    pg === pagina
                      ? 'bg-[var(--acc)] text-white'
                      : 'border border-[var(--border)] hover:border-[var(--acc-border)] text-[var(--ink-ghost)]'
                  )}
                >
                  {pg}
                </button>
              )
            })}
            <button
              onClick={() => setPagina((p) => Math.min(totalPaginas, p + 1))}
              disabled={pagina === totalPaginas}
              className="w-7 h-7 flex items-center justify-center rounded-lg border border-[var(--border)] hover:border-[var(--acc-border)] disabled:opacity-40 transition-colors"
              aria-label="Próxima página"
            >
              <ChevronRight className="w-3.5 h-3.5 text-[var(--ink-ghost)]" />
            </button>
            <button
              onClick={() => setPagina(totalPaginas)}
              disabled={pagina === totalPaginas}
              className="w-7 h-7 flex items-center justify-center rounded-lg border border-[var(--border)] hover:border-[var(--acc-border)] disabled:opacity-40 transition-colors"
              aria-label="Última página"
            >
              <ChevronsRight className="w-3.5 h-3.5 text-[var(--ink-ghost)]" />
            </button>
          </div>
        </div>
      )}
    </Card>
  )
}
