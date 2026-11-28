import { useState } from 'react'
import { BarChart2, ArrowLeftRight, Lightbulb } from 'lucide-react'
import { DashboardLayout }      from '@/components/layout'
import { ErrorBox, FiltroBar, Card, SectionTitle, type Periodo } from '@/components/ui'
import { LineChart, PAChart, HoraChart, Heatmap } from '@/components/charts'
import { VendasKPIStrip }       from '@/features/vendas/components/VendasKPIStrip'
import { TabelaComparativo }    from '@/features/vendas/components/TabelaComparativo'
import { InsightsVendas }       from '@/features/vendas/components/InsightsVendas'
import {
  useKPIsFilial, useFaturamentoDiario, useComparativo,
  useDistribuicaoPA, useVolumePorHora, useHeatmap,
} from '@/features/vendas/hooks/useVendasData'
import { useFiltroFilial } from '@/hooks/useFiltroFilial'
import { useContentLoading } from '@/hooks/useSession'
import { getMesAtual } from '@/lib/utils'
import { calcularPeriodoAnterior } from '@/lib/comparacao'

export default function VendasPage() {
  const { filiaisAtivas } = useFiltroFilial()
  const [periodo, setPeriodo] = useState<Periodo>({ label: 'Mês atual', ...getMesAtual() })

  const filiaisQuery = filiaisAtivas

  const periodoAnt = calcularPeriodoAnterior(periodo.inicio, periodo.fim, 'mesmo_periodo')
  const { data: kpis, isFetching: fetchingKpis, error } = useKPIsFilial(
    filiaisQuery, periodo.inicio, periodo.fim
  )
  const { data: fatDiario }      = useFaturamentoDiario(filiaisQuery, periodo.inicio, periodo.fim)
  const { data: comparativo }    = useComparativo(
    filiaisQuery, periodo.inicio, periodo.fim, periodoAnt.inicio, periodoAnt.fim
  )
  const { data: distPA }         = useDistribuicaoPA(filiaisQuery, periodo.inicio, periodo.fim)
  const { data: volHora }        = useVolumePorHora(filiaisQuery, periodo.inicio, periodo.fim)
  const { data: heatmap }        = useHeatmap(filiaisQuery, periodo.inicio, periodo.fim)

  const hasScope = filiaisQuery.length > 0
  const loading = useContentLoading({
    filiaisQuery,
    waiting: hasScope ? [kpis === undefined || fetchingKpis] : [],
  })

  if (error) return <DashboardLayout titulo="Vendas"><ErrorBox /></DashboardLayout>

  // Consolida KPIs para insights
  const tv = kpis?.reduce((a, k) => a + k.totalVendas, 0) || 1
  const kpiNorm = kpis?.length ? {
    faturamento:      kpis.reduce((a, k) => a + k.faturamento, 0),
    ticketMedio:      kpis.reduce((a, k) => a + k.faturamento, 0) / tv,
    pecasAtendimento: kpis.reduce((a, k) => a + k.pecasAtendimento * k.totalVendas, 0) / tv,
    precoMedio:       kpis.reduce((a, k) => a + k.precoMedio * k.totalVendas, 0) / tv,
    percentualPA1:    kpis.reduce((a, k) => a + k.percentualPA1 * k.totalVendas, 0) / tv,
    totalVendas:      tv,
  } : null

  const comMeta    = kpis?.filter(k => k.percentualMeta !== null) ?? []
  const metaMedia  = comMeta.length > 0
    ? comMeta.reduce((a, k) => a + (k.percentualMeta ?? 0), 0) / comMeta.length
    : undefined

  return (
    <DashboardLayout
      titulo="Vendas"
      subtitulo="Comparando com o período anterior equivalente"
      loading={loading}
      actions={
        <FiltroBar periodo={periodo} onPeriodoChange={setPeriodo} />
      }
    >
      {/* KPIs — todos respeitam o filtro de período */}
      <VendasKPIStrip kpis={kpis ?? []} comparativo={comparativo ?? []} />

      {/* Insights + Gráfico */}
      <div className="grid grid-cols-[1fr_1.8fr] gap-4">
        <div>
          <SectionTitle label="Pontos de atenção" icon={Lightbulb} />
          {kpiNorm && (
            <InsightsVendas
              kpis={kpiNorm}
              comparativo={comparativo ?? []}
              metaPct={metaMedia}
            />
          )}
        </div>

        <div>
          <div className="flex items-center justify-between mb-2">
            <div className="flex items-center gap-2">
              <BarChart2 className="w-3.5 h-3.5 text-[var(--acc)]" />
              <span className="text-[12px] font-medium text-[var(--ink-muted)]">Faturamento diário</span>
            </div>
            <span className="text-[10px] text-[var(--ink-ghost)] capitalize">{periodo.label}</span>
          </div>
          <Card padding="sm">
            <LineChart dados={fatDiario ?? []} altura={120} />
          </Card>
          <div className="mt-3">
            <div className="flex items-center gap-2 mb-2">
              <ArrowLeftRight className="w-3.5 h-3.5 text-[var(--acc)]" />
              <span className="text-[12px] font-medium text-[var(--ink-muted)]">Comparativo de período</span>
            </div>
            {(comparativo ?? []).length > 0 ? (
              <TabelaComparativo dados={comparativo ?? []} />
            ) : (
              <Card padding="sm">
                <div className="text-[13px] text-[var(--ink-ghost)] py-4 text-center">
                  Sem dados para comparar no período
                </div>
              </Card>
            )}
          </div>
        </div>
      </div>

      {/* PA / Hora / Heatmap — todos respeitam o filtro */}
      <div className="grid grid-cols-3 gap-4">
        <Card padding="sm">
          <SectionTitle label="Distribuição de PA" />
          <PAChart dados={distPA ?? []} />
        </Card>
        <Card padding="sm">
          <SectionTitle label="Volume por hora" />
          <HoraChart dados={volHora ?? []} />
        </Card>
        <Card padding="sm">
          <SectionTitle label="Mapa de calor — hora × dia" />
          <Heatmap dados={heatmap ?? []} />
        </Card>
      </div>
    </DashboardLayout>
  )
}
