import { useEffect, useMemo, useState } from 'react'
import axios from 'axios'
import { useQueries, useQueryClient } from '@tanstack/react-query'
import { Inbox, Megaphone, PlusCircle } from 'lucide-react'
import { DashboardLayout } from '@/components/layout'
import { Button } from '@/components/ui'
import { useContentLoading, useCurrentUser } from '@/hooks/useSession'
import { useFiliais } from '@/hooks/useFiliais'
import { useFiliaisAtivas } from '@/hooks/useFiliaisAtivas'
import { useSearchParams, useRouter } from '@/lib/navigation'
import { cn } from '@/lib/utils'
import { pode } from '@/lib/permissoes'
import type { CrmVendedor, CrmSegmento, CrmFiltros } from '@/lib/queries/crm'
import { MinhaFila } from '@/features/crm/components/distribuicao/MinhaFila'
import { CampanhasPanel } from '@/features/crm/components/distribuicao/CampanhasPanel'
import { NovaCampanha, type PreenchimentoInicial } from '@/features/crm/components/distribuicao/NovaCampanha'

type Aba = 'fila' | 'campanhas' | 'nova'

const SEGMENTOS_VALIDOS: CrmSegmento[] = ['aniversariantes', 'dormentes', 'vip', 'todos']
const JANELAS_VALIDAS = ['hoje', 'semana', 'mes', 'proximo_mes']

function lerPreenchimento(sp: URLSearchParams): PreenchimentoInicial {
  const seg = sp.get('segmento') as CrmSegmento | null
  const janela = sp.get('janela')
  const n = (k: string) => {
    const v = sp.get(k)
    return v != null && v !== '' && Number.isFinite(Number(v)) ? Number(v) : undefined
  }
  return {
    filial: sp.get('filial') ?? undefined,
    segmento: seg && SEGMENTOS_VALIDOS.includes(seg) ? seg : undefined,
    janela: janela && JANELAS_VALIDAS.includes(janela) ? (janela as CrmFiltros['aniversarioJanela']) : undefined,
    diasMin: n('diasMin'),
    diasMax: n('diasMax'),
    modelo: n('modelo'),
  }
}

export default function CrmDistribuicaoPage() {
  const user = useCurrentUser()
  const router = useRouter()
  const qc = useQueryClient()
  const sp = useSearchParams()
  const { data: filiais, isLoading: lFiliais } = useFiliais()
  const { filiaisAtivas } = useFiliaisAtivas()

  const gerencia = !!user.perfil && !user.isVendedora && (user.isAdmin || pode(user.perfil, 'crm', 'editar'))

  const [aba, setAba] = useState<Aba>(sp.get('nova') === '1' && gerencia ? 'nova' : gerencia ? 'campanhas' : 'fila')
  const [inicial] = useState<PreenchimentoInicial>(() => lerPreenchimento(sp))

  // Quando o perfil carrega depois da primeira renderização
  useEffect(() => {
    if (!user.ready) return
    if (!gerencia && aba !== 'fila') setAba('fila')
  }, [user.ready, gerencia, aba])

  const lojas = useMemo(() => {
    const meus = user.filiais.map((x) => x.trim())
    return (filiais ?? [])
      .filter((f) => user.isAdmin || meus.includes(String(f.COD_FILIAL).trim()))
      .map((f) => ({ cod: String(f.COD_FILIAL).trim(), nome: String(f.FILIAL ?? f.COD_FILIAL) }))
  }, [filiais, user.filiais, user.isAdmin])

  // Equipe de cada loja do escopo (para mostrar o nome do responsável)
  const equipes = useQueries({
    queries: filiaisAtivas.map((cod) => ({
      queryKey: ['crm-vendedores', cod],
      queryFn: async () => (await axios.get('/api/crm/vendedores', { params: { filial: cod } })).data.data as CrmVendedor[],
      enabled: gerencia,
      staleTime: 5 * 60_000,
    })),
  })
  const vendedoresPorLoja = useMemo(
    () => Object.fromEntries(filiaisAtivas.map((cod, i) => [cod, equipes[i]?.data ?? []])),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [filiaisAtivas.join(','), equipes.map((e) => e.dataUpdatedAt).join(',')]
  )

  const pageLoading = useContentLoading({ filiaisLoading: lFiliais, filiaisQuery: filiaisAtivas, waiting: [] })

  const abas: { id: Aba; label: string; icon: typeof Inbox; so?: 'gerencia' }[] = [
    { id: 'fila', label: 'Minha fila', icon: Inbox },
    { id: 'campanhas', label: 'Campanhas', icon: Megaphone, so: 'gerencia' },
    { id: 'nova', label: 'Nova campanha', icon: PlusCircle, so: 'gerencia' },
  ]

  return (
    <DashboardLayout
      titulo="Distribuição de contatos"
      subtitulo="Divida automaticamente os clientes entre os vendedores, sem repetir contatos"
      loading={pageLoading}
      actions={
        gerencia && aba !== 'nova' ? (
          <Button size="sm" onClick={() => setAba('nova')}>
            <PlusCircle className="w-4 h-4" /> Nova campanha
          </Button>
        ) : undefined
      }
    >
      <div className="flex items-center gap-1.5 flex-wrap p-1 rounded-[14px] bg-[var(--bg-subtle)] border border-[var(--border)] w-fit max-w-full">
        {abas.filter((a) => !a.so || gerencia).map((a) => {
          const Icon = a.icon
          const ativo = aba === a.id
          return (
            <button
              key={a.id}
              type="button"
              onClick={() => setAba(a.id)}
              className={cn(
                'inline-flex items-center gap-2 h-9 px-3.5 rounded-[10px] text-[13px] font-medium transition-all',
                ativo ? 'bg-[var(--surface)] text-[var(--acc)] shadow-[var(--shadow-card)]' : 'text-[var(--ink-faint)] hover:text-[var(--ink)]'
              )}
            >
              <Icon className="w-4 h-4" />
              {a.label}
            </button>
          )
        })}
      </div>

      {aba === 'fila' && (
        <MinhaFila
          lojas={lojas}
          filiais={filiaisAtivas}
          gerencia={gerencia}
          nomeUsuario={user.nome}
          vendedoresPorLoja={vendedoresPorLoja}
        />
      )}

      {aba === 'campanhas' && gerencia && (
        <CampanhasPanel lojas={lojas} filiais={filiaisAtivas} onNova={() => setAba('nova')} />
      )}

      {aba === 'nova' && gerencia && (
        <NovaCampanha
          lojas={lojas.length ? lojas : filiaisAtivas.map((c) => ({ cod: c, nome: c }))}
          inicial={{ ...inicial, filial: inicial.filial ?? (filiaisAtivas.length === 1 ? filiaisAtivas[0] : undefined) }}
          onCancelar={() => setAba('campanhas')}
          onCriada={() => {
            qc.invalidateQueries({ queryKey: ['crm-campanhas'] })
            qc.invalidateQueries({ queryKey: ['crm-fila'] })
            router.replace('/dashboard/crm/distribuicao')
            setAba('campanhas')
          }}
        />
      )}
    </DashboardLayout>
  )
}
