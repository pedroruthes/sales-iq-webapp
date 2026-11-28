import { useState } from 'react'
import { DashboardLayout }          from '@/components/layout'
import { ErrorBox, FiltroBar, type Periodo } from '@/components/ui'
import { Aniversariantes }          from '@/features/clientes/components/Aniversariantes'
import { ClientesDormentes }        from '@/features/clientes/components/ClientesDormentes'
import { RankingClientes }          from '@/features/clientes/components/RankingClientes'
import { SemVinculoChart }          from '@/features/clientes/components/SemVinculoChart'
import {
  DiasSemCompraFilter,
  DEFAULT_DIAS_RANGE,
  labelDiasRange,
  type DiasRange,
} from '@/features/clientes/components/DiasSemCompraFilter'
import {
  useClientesResumo,
  useClientesDormentes, useRankingClientes, useSemVinculo,
} from '@/features/clientes/hooks/useClientesData'
import { useFiltroFilial }          from '@/hooks/useFiltroFilial'
import { useContentLoading }        from '@/hooks/useSession'
import { getMesAtual, fmt, cn }     from '@/lib/utils'
import { Users, UserPlus, Unlink, Moon } from 'lucide-react'

function KPIMini({ label, valor, cor, icon: Icon }: {
  label: string; valor: string | number; cor?: string; icon?: any
}) {
  return (
    <div className="bg-[var(--surface)] border border-[var(--border)] rounded-xl p-3 shadow-[var(--shadow-card)]">
      <div className="flex items-center gap-2 mb-1.5">
        {Icon && <Icon className="w-3 h-3 text-[var(--ink-ghost)]" />}
        <span className="text-[9px] text-[var(--ink-ghost)] uppercase tracking-wide font-medium">{label}</span>
      </div>
      <div className={cn('text-[22px] font-medium leading-none', cor ?? 'text-[var(--ink)]')}>
        {typeof valor === 'number' ? valor.toLocaleString('pt-BR') : valor}
      </div>
    </div>
  )
}

export default function ClientesPage() {
  const { filiaisAtivas } = useFiltroFilial()
  const [periodo, setPeriodo] = useState<Periodo>({ label: 'Mês atual', ...getMesAtual() })
  const [diasRange, setDiasRange] = useState<DiasRange>(DEFAULT_DIAS_RANGE)

  const filiaisQuery = filiaisAtivas

  const { data: resumo, isFetching: fetchingResumo, error } = useClientesResumo(
    filiaisQuery, periodo.inicio, periodo.fim
  )
  const { data: dormentes, isFetching: fetchingDormentes } = useClientesDormentes(
    filiaisQuery,
    diasRange.diasMin,
    diasRange.diasMax
  )
  const { data: ranking }       = useRankingClientes(filiaisQuery, periodo.inicio, periodo.fim)
  const { data: semVin }        = useSemVinculo(filiaisQuery, periodo.inicio, periodo.fim)

  const hasScope = filiaisQuery.length > 0
  const loading = useContentLoading({
    filiaisQuery,
    waiting: hasScope
      ? [resumo === undefined || fetchingResumo || fetchingDormentes]
      : [],
  })

  if (error) return <DashboardLayout titulo="Clientes"><ErrorBox /></DashboardLayout>

  return (
    <DashboardLayout
      titulo="Clientes"
      subtitulo="Análise da carteira de clientes"
      loading={loading}
      actions={
        <>
          <FiltroBar periodo={periodo} onPeriodoChange={setPeriodo} />
          <DiasSemCompraFilter value={diasRange} onChange={setDiasRange} />
        </>
      }
    >
      {/* KPIs */}
      <div className="grid grid-cols-5 gap-3">
        <KPIMini label="Carteira (12 meses)" valor={resumo?.totalCarteira ?? 0} icon={Users} />
        <KPIMini label="Sem vínculo"
          valor={resumo ? `${fmt.number(isNaN(resumo.semVinculoPct) ? 0 : resumo.semVinculoPct, 1)}%` : '—'}
          cor={(resumo?.semVinculoPct ?? 0) > 20 ? 'text-[var(--danger)]' : (resumo?.semVinculoPct ?? 0) > 10 ? 'text-[var(--warn)]' : 'text-[var(--success)]'}
          icon={Unlink} />
        <KPIMini label="Dormentes 60–89d"
          valor={resumo?.dormentes60 ?? 0}
          cor={(resumo?.dormentes60 ?? 0) > 50 ? 'text-[var(--warn)]' : 'text-[var(--ink)]'}
          icon={Moon} />
        <KPIMini label="Dormentes 90–365d"
          valor={resumo?.dormentes90 ?? 0}
          cor={(resumo?.dormentes90 ?? 0) > 30 ? 'text-[var(--danger)]' : 'text-[var(--warn)]'}
          icon={Moon} />
        <KPIMini label="Sem compra no período"
          valor={resumo ? `${fmt.number(((resumo.semCompraPeriodoQtd ?? 0) / Math.max(resumo.totalCarteira, 1)) * 100, 1)}%` : '—'}
          icon={UserPlus} />
      </div>

      {/* Aniversariantes + Dormentes lado a lado */}
      <div className="grid grid-cols-2 gap-4">
        <Aniversariantes filiais={filiaisQuery} />
        <ClientesDormentes
          dados={dormentes ?? []}
          titulo={`Clientes inativos (${labelDiasRange(diasRange)})`}
        />
      </div>

      {/* Ranking + Sem vínculo */}
      <div className="grid grid-cols-[1.2fr_1fr] gap-4">
        <RankingClientes dados={ranking ?? []} />
        <SemVinculoChart dados={semVin ?? []} />
      </div>
    </DashboardLayout>
  )
}
