import { cn, fmt } from '@/lib/utils'

type Resumo = {
  metaContatos?: number
  ritmoDiario?: number
  diasUteis?: number
  contatosRealizados?: number
  contatosHoje?: number
  percentualMetaContatos?: number | null
  faturamentoReativados?: number
  percentualFatReativados?: number | null
  clientesReativados?: number
} | null | undefined

function corPct(p: number | null | undefined) {
  if (p == null) return { texto: 'text-[var(--ink)]', borda: 'border-l-[var(--warn)]', barra: 'bg-[var(--warn)]' }
  if (p >= 100) return { texto: 'text-[var(--success)]', borda: 'border-l-[var(--success)]', barra: 'bg-[var(--success)]' }
  if (p >= 80) return { texto: 'text-[var(--acc)]', borda: 'border-l-[var(--acc)]', barra: 'bg-[var(--acc)]' }
  return { texto: 'text-[var(--danger)]', borda: 'border-l-[var(--warn)]', barra: 'bg-[var(--warn)]' }
}

const card = 'bg-[var(--surface)] border border-[var(--border)] border-l-4 rounded-xl p-3.5 shadow-[var(--shadow-card)]'

/** Indicadores do mês: meta de contatos, realizado e faturamento de clientes reativados. */
export function CrmKpisStrip({ resumo: r }: { resumo: Resumo }) {
  const pctMeta = r?.percentualMetaContatos
  const pctFat = r?.percentualFatReativados
  const cor = corPct(pctMeta)

  return (
    <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
      <div className={cn(card, 'border-l-[var(--acc)]')}>
        <div className="text-[12px] text-[var(--ink-ghost)] font-medium mb-1">Meta de contatos / mês</div>
        <div className="text-[18px] font-medium text-[var(--acc)]">{r?.metaContatos || '—'}</div>
        {(r?.metaContatos ?? 0) > 0 && (
          <div className="text-[11px] text-[var(--ink-ghost)] mt-0.5">
            ≈ {Number(r?.ritmoDiario ?? 0).toFixed(1)}/dia ({r?.diasUteis ?? 0} dias úteis)
          </div>
        )}
      </div>

      <div className={cn(card, cor.borda)}>
        <div className="text-[12px] text-[var(--ink-ghost)] font-medium mb-1">Contatos no mês</div>
        <div className={cn('text-[18px] font-medium', cor.texto)}>{r?.contatosRealizados ?? 0}</div>
        <div className="text-[11px] text-[var(--ink-ghost)] mt-0.5">
          hoje: {r?.contatosHoje ?? 0}
          {pctMeta != null && ` · ${fmt.number(pctMeta, 0)}% da meta`}
        </div>
      </div>

      <div className={cn(card, cor.borda)}>
        <div className="text-[12px] text-[var(--ink-ghost)] font-medium mb-1">% da meta atingida</div>
        <div className={cn('text-[18px] font-medium', cor.texto)}>
          {pctMeta != null ? `${fmt.number(pctMeta, 0)}%` : '—'}
        </div>
        <div className="mt-1.5 h-1.5 rounded-full bg-[var(--bg-subtle)] overflow-hidden">
          <div className={cn('h-full rounded-full', cor.barra)} style={{ width: `${Math.min(pctMeta ?? 0, 100)}%` }} />
        </div>
      </div>

      <div className={cn(card, 'border-l-[var(--info)]')}>
        <div className="text-[12px] text-[var(--ink-ghost)] font-medium mb-1">Faturamento de reativados</div>
        <div className="text-[18px] font-medium text-[var(--info)]">{fmt.currencyShort(r?.faturamentoReativados ?? 0)}</div>
        <div className="text-[11px] text-[var(--ink-ghost)] mt-0.5">
          {pctFat != null ? `${fmt.number(pctFat, 1)}% do fat.` : '—'}
          {r?.clientesReativados ? ` · ${r.clientesReativados} clientes` : ''}
        </div>
      </div>
    </div>
  )
}
