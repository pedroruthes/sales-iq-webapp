import { useState } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import axios from 'axios'
import { DashboardLayout } from '@/components/layout'
import { Button, Modal } from '@/components/ui'
import { useContentLoading, useCurrentUser } from '@/hooks/useSession'
import { fmt, cn } from '@/lib/utils'
import {
  ArrowRightLeft, Sparkles, RefreshCw, CheckCircle,
  Package, Truck, X, FileText, Settings2,
} from 'lucide-react'
import { RegrasTransferencia } from '@/features/transferencias/components/RegrasTransferencia'

type Status = 'sugerida' | 'aprovada' | 'em_execucao' | 'enviada' | 'concluida' | 'cancelada'

const STATUS_CONFIG: Record<Status, { label: string; cor: string; icon: any }> = {
  sugerida:     { label: 'Sugerida pela IA', cor: 'bg-purple-100 text-purple-700 border-purple-200', icon: Sparkles },
  aprovada:     { label: 'Aprovada',          cor: 'bg-blue-100 text-blue-700 border-blue-200',       icon: CheckCircle },
  em_execucao:  { label: 'Em execução',       cor: 'bg-amber-100 text-amber-700 border-amber-200',    icon: Package },
  enviada:      { label: 'Enviada',           cor: 'bg-cyan-100 text-cyan-700 border-cyan-200',       icon: Truck },
  concluida:    { label: 'Concluída',         cor: 'bg-green-100 text-green-700 border-green-200',    icon: CheckCircle },
  cancelada:    { label: 'Cancelada',         cor: 'bg-gray-100 text-gray-500 border-gray-200',       icon: X },
}

const ABAS = [
  { id: '',            label: 'Todas' },
  { id: 'sugerida',   label: 'Sugestões IA' },
  { id: 'aprovada',   label: 'Aprovadas' },
  { id: 'em_execucao',label: 'Em execução' },
  { id: 'enviada',    label: 'Enviadas' },
  { id: 'concluida',  label: 'Concluídas' },
]

function acoesDa(t: any, perfil: string) {
  const status = t.STATUS as Status
  const podeAprovar = ['supervisora', 'dono_grupo', 'proprietario', 'admin', 'gerente_grupo', 'gerente_loja'].includes(perfil) && status === 'sugerida'
  return {
    podeAprovar,
    podeIniciar: status === 'aprovada',
    podeEnviar: status === 'em_execucao',
    podeReceber: status === 'enviada',
    podeCancelar: ['sugerida', 'aprovada'].includes(status),
  }
}

function LinhaTransferencia({ t, onOpen }: { t: any; onOpen: (t: any) => void }) {
  const status = t.STATUS as Status
  const cfg = STATUS_CONFIG[status] ?? STATUS_CONFIG.sugerida
  return (
    <button
      type="button"
      onClick={() => onOpen(t)}
      className="w-full text-left bg-[var(--surface)] border border-[var(--border)] rounded-xl px-4 py-3 hover:border-[var(--acc-border)] transition-colors flex items-center gap-3"
    >
      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-2 flex-wrap">
          <span className="text-[13px] font-medium text-[var(--ink)] truncate">
            {t.NOME_ORIGEM ?? t.FILIAL_ORIGEM}
          </span>
          <ArrowRightLeft className="w-3.5 h-3.5 text-[var(--ink-ghost)] shrink-0" />
          <span className="text-[13px] font-medium text-[var(--ink)] truncate">
            {t.NOME_DESTINO ?? t.FILIAL_DESTINO}
          </span>
          {t.SCORE_URGENCIA >= 8 && (
            <span className="text-[11px] font-medium px-1.5 py-0.5 rounded-full bg-red-100 text-red-700">Urgente</span>
          )}
        </div>
        <div className="mt-0.5 text-[12px] text-[var(--ink-ghost)]">
          {t.PROTOCOLO} · {t.QTD_ITENS ?? 0} itens · {fmt.currencyShort(t.VALOR_TOTAL ?? 0)}
        </div>
      </div>
      <span className={cn('shrink-0 text-[12px] font-medium px-2 py-0.5 rounded-full border', cfg.cor)}>
        {cfg.label}
      </span>
    </button>
  )
}

function ModalTransferencia({
  t, perfil, onClose, onAction,
}: {
  t: any
  perfil: string
  onClose: () => void
  onAction: (id: number, action: string) => void
}) {
  const status = t.STATUS as Status
  const cfg = STATUS_CONFIG[status] ?? STATUS_CONFIG.sugerida
  const acoes = acoesDa(t, perfil)
  const agir = (action: string) => {
    onAction(t.ID, action)
    if (action !== 'ver_documento') onClose()
  }

  return (
    <Modal
      open
      onClose={onClose}
      size="lg"
      title={`${t.NOME_ORIGEM ?? t.FILIAL_ORIGEM} → ${t.NOME_DESTINO ?? t.FILIAL_DESTINO}`}
      subtitle={t.PROTOCOLO}
      footer={
        <>
          {acoes.podeCancelar && (
            <Button variant="secondary" size="md" onClick={() => agir('cancelar')}>
              <X className="w-3.5 h-3.5" /> Cancelar
            </Button>
          )}
          <Button variant="secondary" size="md" onClick={() => agir('ver_documento')}>
            <FileText className="w-3.5 h-3.5" /> Documento
          </Button>
          {acoes.podeAprovar && (
            <Button variant="primary" size="md" onClick={() => agir('aprovar')}>
              <CheckCircle className="w-3.5 h-3.5" /> Aprovar
            </Button>
          )}
          {acoes.podeIniciar && (
            <Button variant="primary" size="md" onClick={() => agir('iniciar_execucao')}>
              <Package className="w-3.5 h-3.5" /> Separar
            </Button>
          )}
          {acoes.podeEnviar && (
            <Button variant="primary" size="md" onClick={() => agir('confirmar_envio')}>
              <Truck className="w-3.5 h-3.5" /> Enviar
            </Button>
          )}
          {acoes.podeReceber && (
            <Button variant="primary" size="md" onClick={() => agir('confirmar_recebimento')}>
              <CheckCircle className="w-3.5 h-3.5" /> Receber
            </Button>
          )}
        </>
      }
    >
      <div className="flex flex-col gap-4">
        <div className="flex items-center gap-2 flex-wrap">
          <span className={cn('text-[12px] font-medium px-2 py-0.5 rounded-full border', cfg.cor)}>{cfg.label}</span>
          <span className="text-[13px] text-[var(--ink-muted)]">
            Urgência {t.SCORE_URGENCIA ?? 0}/10
          </span>
          <span className="text-[13px] text-[var(--success)] font-medium">
            +{fmt.currencyShort(t.PREVISAO_RECEITA ?? 0)} previstos
          </span>
        </div>
        {t.MOTIVO && (
          <p className="text-[13px] text-[var(--ink-muted)] leading-relaxed bg-[var(--bg-subtle)] rounded-xl px-3 py-2.5">
            {t.MOTIVO}
          </p>
        )}
        <div>
          <div className="text-[12px] font-medium text-[var(--ink-ghost)] mb-2">Itens ({t.QTD_ITENS ?? 0})</div>
          <ItensTransferencia idTransferencia={t.ID} />
        </div>
      </div>
    </Modal>
  )
}

function ItensTransferencia({ idTransferencia }: { idTransferencia: number }) {
  const { data, isLoading, isError, error, refetch } = useQuery({
    queryKey: ['transf-itens', idTransferencia],
    queryFn: async () => {
      const { data } = await axios.get(`/api/transferencias/${idTransferencia}/itens`)
      return data.data ?? []
    },
    staleTime: 1000 * 60 * 5,
    retry: 1,
  })

  if (isLoading) return <div className="text-[12px] text-[var(--ink-ghost)] py-2">Carregando itens...</div>
  if (isError) {
    return (
      <div className="flex items-center justify-between gap-2 py-2">
        <span className="text-[12px] text-[var(--danger)]">
          Erro ao carregar itens{(error as any)?.response?.data?.error ? `: ${(error as any).response.data.error}` : ''}
        </span>
        <button type="button" onClick={() => void refetch()} className="text-[12px] text-[var(--acc)] font-medium">
          Tentar de novo
        </button>
      </div>
    )
  }
  if (!data?.length) return <div className="text-[12px] text-[var(--ink-ghost)] py-2">Nenhum item nesta ocorrência.</div>

  return (
    <div className="flex flex-col gap-1">
      {data.map((item: any, idx: number) => (
        <div key={item.ID ?? `${item.PRODUTO}-${item.COR_PRODUTO}-${item.POSICAO_GRADE}-${idx}`}
          className="flex items-center gap-3 bg-[var(--surface)] border border-[var(--border)] rounded-lg px-3 py-2">
          <div className="flex-1 min-w-0">
            <span className="text-[13px] font-medium text-[var(--ink)]">{item.PRODUTO}</span>
            <span className="text-[12px] text-[var(--ink-ghost)] ml-2">Cor: {item.COR_PRODUTO}</span>
            <span className="text-[12px] text-[var(--ink-ghost)] ml-2">
              Tam. {item.NOME_TAMANHO ?? item.POSICAO_GRADE}
            </span>
          </div>
          <div className="text-right shrink-0">
            <div className="text-[13px] font-medium text-[var(--ink)]">
              {item.QTDE_APROVADA ?? item.QTDE_SUGERIDA} peças
            </div>
            <div className="text-[13px] text-[var(--ink-ghost)]">{fmt.currencyShort(item.VALOR_TOTAL ?? 0)}</div>
          </div>
        </div>
      ))}
    </div>
  )
}

export default function TransferenciasPage() {
  const user        = useCurrentUser()
  const qc          = useQueryClient()
  const [aba, setAba]           = useState('')
  const [modo, setModo]         = useState<'lista' | 'regras'>('lista')
  const [gerandoIA, setGerandoIA] = useState(false)
  const [toast, setToast]       = useState('')
  const [aberta, setAberta]     = useState<any>(null)

  const { data, isFetching, error } = useQuery({
    queryKey: ['transferencias', aba],
    queryFn: async () => {
      const { data } = await axios.get('/api/transferencias', { params: aba ? { status: aba } : {} })
      return data.data ?? []
    },
    staleTime: 1000 * 60 * 2,
  })

  const loading = useContentLoading({
    waiting: [data === undefined || isFetching],
  })

  if (error) {
    return (
      <DashboardLayout titulo="Transferências">
        <div className="text-[13px] text-[var(--danger)]">Erro ao carregar transferências.</div>
      </DashboardLayout>
    )
  }

  const showToast = (msg: string) => {
    setToast(msg)
    setTimeout(() => setToast(''), 3000)
  }

  const gerarSugestoes = async () => {
    setGerandoIA(true)
    try {
      const { data } = await axios.post('/api/transferencias/gerar')
      showToast(data.message ?? (data.geradas ? `${data.geradas} gerada(s)` : 'Concluído'))
      qc.invalidateQueries({ queryKey: ['transferencias'] })
    } catch (e: unknown) {
      const err = e as { response?: { data?: { error?: string } } }
      const detalhe = err?.response?.data?.error
      showToast(detalhe ? `Erro: ${detalhe}` : 'Erro ao gerar sugestões. Tente novamente.')
    } finally {
      setGerandoIA(false)
    }
  }

  const handleAction = async (id: number, action: string) => {
    if (action === 'ver_documento') {
      window.open(`/api/transferencias/${id}/documento`, '_blank')
      return
    }
    try {
      await axios.patch('/api/transferencias', { id, action })
      showToast('Atualizado com sucesso!')
      qc.invalidateQueries({ queryKey: ['transferencias'] })
    } catch (e: any) {
      showToast('Erro: ' + (e?.response?.data?.error ?? 'tente novamente'))
    }
  }

  const contadores = {
    sugerida:    data?.filter((t: any) => t.STATUS === 'sugerida').length ?? 0,
    aprovada:    data?.filter((t: any) => t.STATUS === 'aprovada').length ?? 0,
    em_execucao: data?.filter((t: any) => t.STATUS === 'em_execucao').length ?? 0,
    enviada:     data?.filter((t: any) => t.STATUS === 'enviada').length ?? 0,
  }

  const lista = aba ? data?.filter((t: any) => t.STATUS === aba) : data

  const podeGerar = ['supervisora', 'dono_grupo', 'proprietario', 'admin', 'gerente_grupo', 'gerente_loja'].includes(user.perfil ?? '')
  const podeRegras = ['supervisora', 'dono_grupo', 'proprietario', 'admin', 'gerente_grupo'].includes(user.perfil ?? '')

  return (
    <DashboardLayout
      titulo="Transferências"
      subtitulo="Sugestões de transferência entre lojas"
      loading={modo === 'lista' ? loading : false}
      actions={
        <div className="flex items-center gap-2">
          {podeRegras && (
            <button
              type="button"
              onClick={() => setModo(modo === 'regras' ? 'lista' : 'regras')}
              className={cn(
                'flex items-center gap-2 px-3 h-9 rounded-xl text-[13px] font-medium border transition-all',
                modo === 'regras'
                  ? 'bg-[var(--acc-pale)] border-[var(--acc-border)] text-[var(--acc)]'
                  : 'bg-[var(--surface)] border-[var(--border)] text-[var(--ink-muted)] hover:border-[var(--acc-border)]'
              )}
            >
              <Settings2 className="w-3.5 h-3.5" />
              Regras
            </button>
          )}
          {podeGerar && modo === 'lista' && (
            <button onClick={gerarSugestoes} disabled={gerandoIA}
              className="flex items-center gap-2 px-4 h-9 bg-[var(--acc)] hover:opacity-90 disabled:opacity-50 rounded-xl text-[13px] text-white font-medium transition-all shadow-[var(--shadow-card)]">
              {gerandoIA
                ? <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                : <Sparkles className="w-3.5 h-3.5" />}
              {gerandoIA ? 'Analisando...' : 'Gerar sugestões com IA'}
            </button>
          )}
        </div>
      }
    >
        {/* Toast */}
        {toast && (
          <div className="fixed top-4 right-4 z-50 px-4 py-2 rounded-xl shadow-lg text-[12px] text-white bg-[var(--acc)]">
            {toast}
          </div>
        )}

        {modo === 'regras' && podeRegras && (
          <RegrasTransferencia />
        )}

        {modo === 'lista' && (
        <>
        {/* Abas */}
        <div className="flex gap-1 bg-[var(--bg-subtle)] p-1 rounded-xl w-fit">
          {ABAS.map(a => (
            <button key={a.id} onClick={() => setAba(a.id)}
              className={cn('flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-[13px] font-medium transition-all',
                aba === a.id ? 'bg-[var(--surface)] text-[var(--acc)] shadow-[var(--shadow-card)]' : 'text-[var(--ink-ghost)] hover:text-[var(--ink-muted)]')}>
              {a.label}
              {a.id && (contadores as any)[a.id] > 0 && (
                <span className="bg-[var(--acc)] text-white text-[13px] font-bold px-1.5 py-px rounded-full">
                  {(contadores as any)[a.id]}
                </span>
              )}
            </button>
          ))}
        </div>

        {/* Lista */}
        {!lista?.length ? (
          <div className="flex flex-col items-center justify-center py-16 text-center">
            <ArrowRightLeft className="w-10 h-10 text-[var(--ink-ghost)] opacity-30 mb-3" />
            <div className="text-[13px] font-medium text-[var(--ink-muted)] mb-1">
              {aba ? 'Nenhuma transferência neste status' : 'Nenhuma transferência encontrada'}
            </div>
            {podeGerar && !aba && (
              <div className="text-[13px] text-[var(--ink-ghost)]">
                Clique em "Gerar sugestões com IA" para analisar o estoque das lojas
              </div>
            )}
          </div>
        ) : (
          <>
            <div className="flex flex-col gap-2">
              {lista.map((t: any) => (
                <LinhaTransferencia key={t.ID} t={t} onOpen={setAberta} />
              ))}
            </div>
            {aberta && (
              <ModalTransferencia
                t={aberta}
                perfil={user.perfil ?? ''}
                onClose={() => setAberta(null)}
                onAction={handleAction}
              />
            )}
          </>
        )}
        </>
        )}
    </DashboardLayout>
  )
}
