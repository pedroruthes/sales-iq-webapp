import { Card, SectionTitle } from '@/components/ui'
import { Medal, ExternalLink } from 'lucide-react'
import { fmt, cn, upperNome } from '@/lib/utils'
import { num } from '@/lib/num'
import Link from '@/lib/Link'

interface Vendedor {
  codigoVendedor: string
  nomeVendedor: string
  apelidoVendedor: string
  codigoFilial: string
  nomeFilial?: string
  faturamento: number
  pecasAtendimento: number
  ticketMedio?: number
  percentualPA1: number
  percentualMeta?: number | null
}

const RANK_STYLE = [
  { badge: 'bg-amber-400 text-white', bar: 'bg-amber-400' },
  { badge: 'bg-slate-400 text-white', bar: 'bg-slate-400' },
  { badge: 'bg-orange-400 text-white', bar: 'bg-orange-400' },
]

export function RankingVendedores({ dados, top = 5 }: { dados: Vendedor[]; top?: number }) {
  const lista = [...dados]
    .sort((a, b) => num(b.faturamento) - num(a.faturamento))
    .slice(0, top)

  const maxFat = Math.max(...lista.map((v) => num(v.faturamento)), 1)

  if (!lista.length) {
    return (
      <Card padding="sm">
        <SectionTitle label="Top vendedores" icon={Medal} />
        <div className="py-6 text-center text-[13px] text-[var(--ink-ghost)]">Sem vendas no período</div>
      </Card>
    )
  }

  return (
    <Card padding="sm">
      <div className="flex items-center justify-between mb-2.5">
        <SectionTitle label="Top vendedores" icon={Medal} className="mb-0 flex-1" />
        <Link
          href="/dashboard/vendedores"
          className="text-[11px] text-[var(--acc)] hover:text-[var(--acc-light)] flex items-center gap-1"
        >
          ver todos <ExternalLink className="w-2.5 h-2.5" />
        </Link>
      </div>

      <div className="flex flex-col">
        {lista.map((v, i) => {
          const nome = upperNome(v.apelidoVendedor || v.nomeVendedor || v.codigoVendedor || '?')
          const fat = num(v.faturamento)
          const pa = num(v.pecasAtendimento)
          const tm = num(v.ticketMedio)
          const meta = v.percentualMeta != null ? num(v.percentualMeta) : null
          const pctBar = Math.max(8, (fat / maxFat) * 100)
          const estilo = RANK_STYLE[i]
          const loja = v.nomeFilial?.trim()

          return (
            <div
              key={`${v.codigoVendedor}-${v.codigoFilial}-${i}`}
              className="flex items-center gap-2.5 py-2 border-b border-[var(--border)] last:border-0"
            >
              <div
                className={cn(
                  'w-6 h-6 rounded-full text-[11px] font-bold flex items-center justify-center shrink-0',
                  estilo ? estilo.badge : 'bg-[var(--bg-subtle)] text-[var(--ink-ghost)]'
                )}
              >
                {i + 1}
              </div>
              <div className="flex-1 min-w-0">
                <div className="flex items-baseline justify-between gap-2">
                  <span className="text-[13px] font-medium text-[var(--ink)] truncate">{nome}</span>
                  <span className="text-[13px] font-semibold text-[var(--ink)] tabular-nums shrink-0">
                    {fmt.currencyShort(fat)}
                  </span>
                </div>
                <div className="mt-1 h-1 bg-[var(--bg-subtle)] rounded-full overflow-hidden">
                  <div
                    className={cn('h-full rounded-full', estilo ? estilo.bar : 'bg-[var(--acc)]')}
                    style={{ width: `${pctBar}%` }}
                  />
                </div>
                <div className="mt-1 flex items-center gap-x-2 gap-y-0.5 flex-wrap text-[11px] text-[var(--ink-ghost)]">
                  {loja && <span className="truncate max-w-[9rem]">{loja}</span>}
                  <span className="tabular-nums">PA {fmt.number(pa, 1)}</span>
                  {tm > 0 && <span className="tabular-nums">TM {fmt.currencyShort(tm)}</span>}
                  {meta != null && Number.isFinite(meta) && (
                    <span className={cn(
                      'tabular-nums font-medium',
                      meta >= 100 ? 'text-[var(--success)]' : meta >= 80 ? 'text-[var(--warn)]' : 'text-[var(--danger)]'
                    )}>
                      {fmt.percent(meta, 0)} da meta
                    </span>
                  )}
                </div>
              </div>
            </div>
          )
        })}
      </div>
    </Card>
  )
}
