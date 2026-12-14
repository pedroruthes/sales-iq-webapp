import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import { Card, SectionTitle } from '@/components/ui'
import { Store } from 'lucide-react'
import { fmt, cn } from '@/lib/utils'
import { num } from '@/lib/num'
import { KPIsFilial } from '@/types'

interface Props {
  kpisAtual: KPIsFilial[]
  kpisAnterior: KPIsFilial[]
}

type Row = {
  nome: string
  nomeCurto: string
  atual: number
  anterior: number
  variacao: number
}

function FatTooltip({ active, payload }: any) {
  if (!active || !payload?.length) return null
  const row = payload[0]?.payload as Row | undefined
  if (!row) return null
  return (
    <div className="bg-[var(--surface)] border border-[var(--border)] rounded-xl px-3.5 py-3 text-[12px] shadow-[var(--shadow-card2)] min-w-[180px]">
      <div className="font-semibold text-[var(--ink)] mb-2">{row.nome}</div>
      <div className="flex flex-col gap-1">
        <div className="flex justify-between gap-4">
          <span className="text-[var(--ink-ghost)]">Atual</span>
          <span className="font-medium text-[var(--acc)] tabular-nums">{fmt.currencyShort(row.atual)}</span>
        </div>
        <div className="flex justify-between gap-4">
          <span className="text-[var(--ink-ghost)]">Anterior</span>
          <span className="font-medium text-[var(--ink-muted)] tabular-nums">{fmt.currencyShort(row.anterior)}</span>
        </div>
        <div className="flex justify-between gap-4 pt-1 border-t border-[var(--border)]">
          <span className="text-[var(--ink-ghost)]">vs anterior</span>
          <span
            className={cn(
              'font-semibold tabular-nums',
              row.variacao >= 0 ? 'text-[var(--success)]' : 'text-[var(--danger)]'
            )}
          >
            {row.variacao >= 0 ? '+' : ''}
            {fmt.percent(row.variacao, 1)}
          </span>
        </div>
      </div>
    </div>
  )
}

export function FaturamentoPorLoja({ kpisAtual, kpisAnterior }: Props) {
  if (!kpisAtual.length) return null

  const data: Row[] = [...kpisAtual]
    .sort((a, b) => num(b.faturamento) - num(a.faturamento))
    .slice(0, 8)
    .map((k) => {
      const ant = kpisAnterior.find((a) => a.codigoFilial === k.codigoFilial)
      const atual = num(k.faturamento)
      const anterior = num(ant?.faturamento)
      const nome = k.nomeFilial || k.codigoFilial
      const variacao = anterior > 0 ? ((atual - anterior) / anterior) * 100 : atual > 0 ? 100 : 0
      return {
        nome,
        nomeCurto: nome.length > 12 ? `${nome.slice(0, 10)}…` : nome,
        atual,
        anterior,
        variacao,
      }
    })

  const chartH = Math.max(220, data.length * 42)

  return (
    <Card padding="sm" className="flex flex-col">
      <div className="mb-2">
        <SectionTitle label="Faturamento por loja" icon={Store} className="mb-1" />
        <p className="text-[12px] text-[var(--ink-ghost)]">
          Do maior para o menor no período
        </p>
      </div>

      <ResponsiveContainer width="100%" height={chartH}>
        <BarChart
          data={data}
          layout="vertical"
          margin={{ top: 4, right: 12, left: 4, bottom: 4 }}
          barCategoryGap={14}
          barGap={2}
        >
          <CartesianGrid strokeDasharray="3 3" horizontal={false} stroke="rgba(22,21,29,0.06)" />
          <XAxis
            type="number"
            tickFormatter={(v) => fmt.currencyShort(v)}
            axisLine={false}
            tickLine={false}
            tick={{ fill: 'var(--ink-ghost)', fontSize: 10 }}
          />
          <YAxis
            type="category"
            dataKey="nomeCurto"
            width={92}
            axisLine={false}
            tickLine={false}
            tick={{ fill: 'var(--ink-muted)', fontSize: 11 }}
          />
          <Tooltip content={<FatTooltip />} cursor={{ fill: 'var(--bg-subtle)' }} />
          <Legend
            verticalAlign="top"
            align="right"
            iconType="circle"
            iconSize={8}
            wrapperStyle={{ fontSize: 11, color: 'var(--ink-ghost)', paddingBottom: 6 }}
          />
          <Bar dataKey="anterior" name="Anterior" fill="#cfc9e8" radius={[0, 4, 4, 0]} barSize={9} />
          <Bar dataKey="atual" name="Atual" fill="#6c5ce7" radius={[0, 4, 4, 0]} barSize={9} />
        </BarChart>
      </ResponsiveContainer>
    </Card>
  )
}
