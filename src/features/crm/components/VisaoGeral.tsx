import { useEffect, useState } from 'react'
import axios from 'axios'
import { Cake, ClipboardList, Moon, Settings2 } from 'lucide-react'
import { cn, fmt } from '@/lib/utils'
import type { CrmCtx } from '../types'
import { MetaContatoRetorno } from './MetaContatoRetorno'

type Resumo = {
  metaContatos?: number
  ritmoDiario?: number
  diasUteis?: number
  contatosRealizados?: number
  contatosHoje?: number
  percentualMetaContatos?: number | null
  percentualFatReativados?: number | null
  faturamentoReativados?: number
  clientesReativados?: number
}

const corPct = (p?: number | null) =>
  p == null ? 'text-[var(--ink)]' : p >= 100 ? 'text-[var(--success)]' : p >= 80 ? 'text-[var(--acc)]' : 'text-[var(--danger)]'
const bordaPct = (p?: number | null) =>
  p != null && p >= 100 ? 'border-l-[var(--success)]' : p != null && p >= 80 ? 'border-l-[var(--acc)]' : 'border-l-[var(--warn)]'

function Kpi({ titulo, valor, sub, borda, cor }: { titulo: string; valor: React.ReactNode; sub?: React.ReactNode; borda: string; cor?: string }) {
  return (
    <div className={cn('bg-[var(--surface)] border border-[var(--border)] border-l-4 rounded-xl p-3.5 shadow-[var(--shadow-card)]', borda)}>
      <div className="text-[12px] text-[var(--ink-ghost)] font-medium mb-1">{titulo}</div>
      <div className={cn('text-[18px] font-medium', cor ?? 'text-[var(--ink)]')}>{valor}</div>
      {sub && <div className="text-[11px] text-[var(--ink-ghost)] mt-0.5">{sub}</div>}
    </div>
  )
}

export function VisaoGeral({ ctx, versao, onPronto }: { ctx: CrmCtx; versao: number; onPronto?: () => void }) {
  const [r, setR] = useState<Resumo | null>(null)
  const chave = ctx.filiais.join(',')

  useEffect(() => {
    if (!chave) { setR(null); onPronto?.(); return }
    axios.get('/api/crm/kpis', { params: { filiais: chave } })
      .then((res) => setR(res.data?.resumo ?? null))
      .catch(() => setR(null))
      .finally(() => onPronto?.())
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [chave, versao])

  const pct = r?.percentualMetaContatos
  const podeConfigurar = ctx.perm.metasLoja || ctx.perm.metasVendedor

  const atalhos = [
    { icon: Cake, titulo: 'Aniversariantes', texto: 'Parabenize e ofereça algo especial', cor: 'bg-rose-50 text-rose-600', onClick: () => ctx.irPara('clientes', 'aniversariantes') },
    { icon: Moon, titulo: 'Inativos e recuperação', texto: 'Traga de volta quem parou de comprar', cor: 'bg-amber-50 text-amber-600', onClick: () => ctx.irPara('clientes', 'inativos') },
    { icon: ClipboardList, titulo: ctx.perm.somenteProprios ? 'Sua fila de contatos' : 'Fila de contatos', texto: ctx.perm.somenteProprios ? 'Clientes separados para você' : 'Distribua clientes entre os vendedores', cor: 'bg-[var(--acc-pale)] text-[var(--acc)]', onClick: () => ctx.irPara('fila') },
  ]

  return (
    <div className="flex flex-col gap-4">
      <div className="grid grid-cols-2 xl:grid-cols-4 gap-3">
        <Kpi
          titulo="Meta contatos / mês" borda="border-l-[var(--acc)]" cor="text-[var(--acc)]"
          valor={r?.metaContatos || '—'}
          sub={(r?.metaContatos ?? 0) > 0 ? `≈ ${Number(r?.ritmoDiario ?? 0).toFixed(1)}/dia (${r?.diasUteis ?? 0} dias úteis)` : undefined}
        />
        <Kpi
          titulo="Contatos no mês" borda={bordaPct(pct)} cor={corPct(pct)}
          valor={r?.contatosRealizados ?? 0}
          sub={<>hoje: {r?.contatosHoje ?? 0}{pct != null && ` · ${fmt.number(pct, 0)}% da meta`}</>}
        />
        <div className={cn('bg-[var(--surface)] border border-[var(--border)] border-l-4 rounded-xl p-3.5 shadow-[var(--shadow-card)]', bordaPct(pct))}>
          <div className="text-[12px] text-[var(--ink-ghost)] font-medium mb-1">% meta atingida</div>
          <div className={cn('text-[18px] font-medium', corPct(pct))}>{pct != null ? `${fmt.number(pct, 0)}%` : '—'}</div>
          <div className="mt-1.5 h-1.5 rounded-full bg-[var(--bg-subtle)] overflow-hidden">
            <div
              className={cn('h-full rounded-full', pct != null && pct >= 100 ? 'bg-[var(--success)]' : pct != null && pct >= 80 ? 'bg-[var(--acc)]' : 'bg-[var(--warn)]')}
              style={{ width: `${Math.min(pct ?? 0, 100)}%` }}
            />
          </div>
        </div>
        <Kpi
          titulo="Fat. reativados" borda="border-l-[var(--info)]" cor="text-[var(--info)]"
          valor={fmt.currencyShort(r?.faturamentoReativados ?? 0)}
          sub={<>{r?.percentualFatReativados != null ? `${fmt.number(r.percentualFatReativados, 1)}% do fat.` : '—'}{r?.clientesReativados ? ` · ${r.clientesReativados} clientes` : ''}</>}
        />
      </div>

      <MetaContatoRetorno
        filiais={ctx.filiais}
        versao={versao}
        onConfigurarMetas={podeConfigurar ? () => ctx.irPara('config', 'metas') : undefined}
      />

      <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
        {atalhos.map((a) => {
          const Icon = a.icon
          return (
            <button
              key={a.titulo}
              type="button"
              onClick={a.onClick}
              className="flex items-center gap-3 p-3.5 rounded-[14px] border border-[var(--border)] bg-[var(--surface)] hover:border-[var(--acc-border)] shadow-[var(--shadow-card)] text-left transition-all"
            >
              <div className={cn('w-10 h-10 rounded-xl flex items-center justify-center shrink-0', a.cor)}><Icon className="w-5 h-5" /></div>
              <div className="min-w-0">
                <div className="text-[13px] font-medium text-[var(--ink)]">{a.titulo}</div>
                <div className="text-[12px] text-[var(--ink-ghost)]">{a.texto}</div>
              </div>
            </button>
          )
        })}
      </div>

      {(ctx.perm.editarConfig || ctx.perm.editarModelos || podeConfigurar) && (
        <div className="flex items-center gap-2 text-[12px] text-[var(--ink-ghost)]">
          <Settings2 className="w-3.5 h-3.5" />
          Metas, modelos de mensagem e parâmetros ficam em{' '}
          <button type="button" onClick={() => ctx.irPara('config')} className="text-[var(--acc)] hover:underline">Configurações</button>.
        </div>
      )}
    </div>
  )
}
