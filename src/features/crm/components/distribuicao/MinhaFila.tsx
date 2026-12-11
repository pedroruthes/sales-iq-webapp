import { useMemo, useState } from 'react'
import axios from 'axios'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Inbox, MessageSquare, PartyPopper } from 'lucide-react'
import { Card, Spinner } from '@/components/ui'
import { cn } from '@/lib/utils'
import {
  STATUS_ROTULO, type CrmAtribuicao, type CrmStatusAtribuicao, type CrmVendedor,
} from '@/lib/queries/crm'
import { ContatoRow, type CanalContato } from '../ContatoRow'
import { lerVariaveis } from '../../hooks/useCrmVariaveis'

type Loja = { cod: string; nome: string }

type Props = {
  lojas: Loja[]
  /** Códigos de loja do escopo atual (sidebar) */
  filiais: string[]
  /** Gerência escolhe de quem ver a fila; vendedora vê só a própria */
  gerencia: boolean
  nomeUsuario: string
  vendedoresPorLoja: Record<string, CrmVendedor[]>
}

const COR_STATUS: Record<CrmStatusAtribuicao, string> = {
  pendente: 'bg-[var(--bg-subtle)] text-[var(--ink-faint)]',
  contatado: 'bg-[var(--acc-pale)] text-[var(--acc)]',
  respondeu: 'bg-[var(--warn-bg)] text-[var(--warn)]',
  comprou: 'bg-[var(--success-bg)] text-[var(--success)]',
  sem_resposta: 'bg-[var(--bg-subtle)] text-[var(--ink-ghost)]',
  descartado: 'bg-[var(--bg-subtle)] text-[var(--ink-ghost)] line-through',
}

type Aba = 'pendentes' | 'tratados' | 'todos'

const selectCls =
  'h-9 pl-3 pr-8 bg-[var(--surface)] border border-[var(--border)] rounded-[10px] text-[13px] text-[var(--ink)] focus:outline-none focus:border-[var(--acc)]'

export function MinhaFila({ lojas, filiais, gerencia, nomeUsuario, vendedoresPorLoja }: Props) {
  const qc = useQueryClient()
  const [aba, setAba] = useState<Aba>('pendentes')
  const [campanhaId, setCampanhaId] = useState<number>(0)
  // gerência: '' = todos, '__minha' = só os meus
  const [vendedor, setVendedor] = useState<string>('')
  const [obsAberta, setObsAberta] = useState<number | null>(null)
  const [obsTexto, setObsTexto] = useState('')

  const filiaisKey = filiais.join(',')
  const { data, isLoading } = useQuery({
    queryKey: ['crm-fila', filiaisKey, gerencia ? vendedor : 'minha'],
    queryFn: async () => {
      const params: Record<string, string> = { filiais: filiaisKey }
      if (!gerencia || vendedor === '__minha') params.minha = '1'
      else if (vendedor) params.vendedor = vendedor
      const r = await axios.get('/api/crm/atribuicoes', { params })
      return { itens: (r.data.data ?? []) as CrmAtribuicao[], semVinculo: !!r.data.semVinculo }
    },
    enabled: filiais.length > 0,
    staleTime: 30_000,
  })

  const mutacao = useMutation({
    mutationFn: (p: { ids: number[]; status: CrmStatusAtribuicao; canal?: string; observacao?: string; codigoFilial: string }) =>
      axios.patch('/api/crm/atribuicoes', { acao: 'status', ...p }),
    // Atualização otimista: a vendedora vê o resultado na hora
    onMutate: async (p) => {
      await qc.cancelQueries({ queryKey: ['crm-fila'] })
      const anteriores = qc.getQueriesData<{ itens: CrmAtribuicao[] }>({ queryKey: ['crm-fila'] })
      qc.setQueriesData<{ itens: CrmAtribuicao[]; semVinculo: boolean }>({ queryKey: ['crm-fila'] }, (atual) =>
        atual
          ? {
              ...atual,
              itens: atual.itens.map((i) =>
                p.ids.includes(i.id)
                  ? { ...i, status: p.status, canal: p.canal ?? i.canal, observacao: p.observacao ?? i.observacao, contatadoEm: i.contatadoEm ?? new Date().toISOString() }
                  : i
              ),
            }
          : atual
      )
      return { anteriores }
    },
    onError: (_e, _p, ctx) => ctx?.anteriores.forEach(([k, v]) => qc.setQueryData(k, v)),
    onSettled: () => {
      qc.invalidateQueries({ queryKey: ['crm-fila'] })
      qc.invalidateQueries({ queryKey: ['crm-campanhas'] })
    },
  })

  const itens = useMemo(() => data?.itens ?? [], [data])
  const campanhas = useMemo(() => {
    const m = new Map<number, string>()
    itens.forEach((i) => m.set(i.campanhaId, i.campanhaNome ?? `Campanha ${i.campanhaId}`))
    return [...m.entries()]
  }, [itens])

  const doFiltro = itens.filter((i) => !campanhaId || i.campanhaId === campanhaId)
  const pendentes = doFiltro.filter((i) => i.status === 'pendente')
  const tratados = doFiltro.filter((i) => i.status !== 'pendente')
  const visiveis = aba === 'pendentes' ? pendentes : aba === 'tratados' ? tratados : doFiltro
  const pct = doFiltro.length ? Math.round((tratados.length / doFiltro.length) * 100) : 0

  const varsPorLoja = useMemo(() => Object.fromEntries(lojas.map((l) => [l.cod, lerVariaveis(l.cod)])), [lojas])
  const nomeLoja = (cod: string) => lojas.find((l) => l.cod === cod)?.nome ?? cod
  const nomeVendedor = (cod: string | null, filial: string) =>
    cod ? (vendedoresPorLoja[filial]?.find((v) => v.codigo === cod)?.apelido || vendedoresPorLoja[filial]?.find((v) => v.codigo === cod)?.nome || cod) : 'Sem responsável'

  const todosVendedores = useMemo(() => {
    const m = new Map<string, string>()
    Object.values(vendedoresPorLoja).flat().forEach((v) => m.set(v.codigo, v.apelido || v.nome))
    return [...m.entries()].sort((a, b) => a[1].localeCompare(b[1]))
  }, [vendedoresPorLoja])

  if (isLoading) return <div className="py-16 flex justify-center"><Spinner /></div>

  if (data?.semVinculo && !gerencia) {
    return (
      <Card padding="md">
        <div className="text-center py-10 text-[13px] text-[var(--ink-ghost)]">
          Seu usuário ainda não está vinculado a um vendedor, por isso não há contatos atribuídos a você.
          <br />Peça para a gerência vincular seu cadastro em Administração → Usuários.
        </div>
      </Card>
    )
  }

  return (
    <div className="flex flex-col gap-4">
      <Card padding="sm">
        <div className="flex flex-wrap items-center gap-3">
          <div className="flex-1 min-w-[220px]">
            <div className="flex items-baseline gap-2">
              <span className="text-[22px] font-semibold text-[var(--ink)]">{tratados.length}</span>
              <span className="text-[13px] text-[var(--ink-ghost)]">de {doFiltro.length} contatos feitos</span>
              <span className="text-[13px] font-medium text-[var(--acc)] ml-auto">{pct}%</span>
            </div>
            <div className="h-2 rounded-full bg-[var(--bg-subtle)] overflow-hidden mt-1.5">
              <div className="h-full rounded-full bg-[var(--acc)] transition-all" style={{ width: `${pct}%` }} />
            </div>
          </div>
          {campanhas.length > 1 && (
            <select className={selectCls} value={campanhaId} onChange={(e) => setCampanhaId(Number(e.target.value))}>
              <option value={0}>Todas as campanhas</option>
              {campanhas.map(([id, nome]) => <option key={id} value={id}>{nome}</option>)}
            </select>
          )}
          {gerencia && (
            <select className={selectCls} value={vendedor} onChange={(e) => setVendedor(e.target.value)}>
              <option value="">Toda a equipe</option>
              <option value="__minha">Minha fila</option>
              {todosVendedores.map(([cod, nome]) => <option key={cod} value={cod}>{nome}</option>)}
            </select>
          )}
        </div>

        <div className="flex gap-1 mt-3 p-1 bg-[var(--bg-subtle)] rounded-[10px] w-fit">
          {([
            ['pendentes', `Para contatar (${pendentes.length})`],
            ['tratados', `Já tratados (${tratados.length})`],
            ['todos', `Todos (${doFiltro.length})`],
          ] as [Aba, string][]).map(([id, rotulo]) => (
            <button
              key={id}
              type="button"
              onClick={() => setAba(id)}
              className={cn(
                'px-3 h-8 rounded-lg text-[13px] font-medium transition-colors',
                aba === id ? 'bg-[var(--surface)] text-[var(--acc)] shadow-sm' : 'text-[var(--ink-faint)] hover:text-[var(--ink-muted)]'
              )}
            >
              {rotulo}
            </button>
          ))}
        </div>
      </Card>

      {visiveis.length === 0 ? (
        <Card padding="md">
          <div className="flex flex-col items-center gap-2 py-10 text-center">
            {aba === 'pendentes' && doFiltro.length > 0 ? (
              <>
                <PartyPopper className="w-8 h-8 text-[var(--success)]" />
                <div className="text-[14px] font-medium text-[var(--ink)]">Fila zerada — bom trabalho!</div>
                <div className="text-[12px] text-[var(--ink-ghost)]">Todos os contatos desta lista já foram tratados.</div>
              </>
            ) : (
              <>
                <Inbox className="w-8 h-8 text-[var(--ink-ghost)]" />
                <div className="text-[14px] font-medium text-[var(--ink)]">Nenhum contato por aqui</div>
                <div className="text-[12px] text-[var(--ink-ghost)]">
                  {gerencia ? 'Crie uma campanha para dividir os clientes entre a equipe.' : 'Quando a gerência criar uma campanha, seus contatos aparecem nesta lista.'}
                </div>
              </>
            )}
          </div>
        </Card>
      ) : (
        <div className="flex flex-col gap-2">
          {visiveis.map((a) => {
            const d = a.dados
            const status = a.status
            return (
              <Card key={a.id} padding="none" className="overflow-hidden">
                <ContatoRow
                  cliente={{
                    codigo: a.codigoCliente,
                    nome: d.nome ?? a.codigoCliente,
                    ddd: d.ddd,
                    celular: d.celular,
                    email: d.email,
                    diasSemCompra: d.diasSemCompra,
                    conceito: d.conceito,
                    totalGasto: d.totalGasto,
                    aniversario: d.aniversario,
                  }}
                  modelo={a.modeloTexto ?? ''}
                  loja={nomeLoja(a.codigoFilial)}
                  vendedor={(gerencia && vendedor !== '__minha' ? nomeVendedor(a.codigoVendedor, a.codigoFilial) : nomeUsuario).split(' ')[0]}
                  vars={varsPorLoja[a.codigoFilial] ?? lerVariaveis(a.codigoFilial)}
                  jaContatado={status !== 'pendente'}
                  onContato={(canal: CanalContato) => {
                    if (status === 'pendente') mutacao.mutate({ ids: [a.id], status: 'contatado', canal, codigoFilial: a.codigoFilial })
                  }}
                  extra={
                    <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
                      <span className={cn('text-[11px] px-2 py-0.5 rounded-full font-medium', COR_STATUS[status])}>{STATUS_ROTULO[status]}</span>
                      {a.motivo && <span className="text-[11px] text-[var(--ink-ghost)]">{a.motivo}</span>}
                      {gerencia && (
                        <span className="text-[11px] text-[var(--ink-ghost)]">· {nomeVendedor(a.codigoVendedor, a.codigoFilial)}</span>
                      )}
                      {campanhas.length > 1 && <span className="text-[11px] text-[var(--ink-ghost)]">· {a.campanhaNome}</span>}
                      {a.observacao && obsAberta !== a.id && (
                        <span className="text-[11px] text-[var(--ink-faint)] italic truncate max-w-[260px]">“{a.observacao}”</span>
                      )}
                    </div>
                  }
                  acoes={
                    <div className="flex items-center gap-1.5">
                      <select
                        className="h-8 pl-2 pr-6 text-[12px] bg-[var(--surface)] border border-[var(--border)] rounded-lg text-[var(--ink-muted)] focus:outline-none focus:border-[var(--acc)]"
                        value={status}
                        onChange={(e) => mutacao.mutate({ ids: [a.id], status: e.target.value as CrmStatusAtribuicao, codigoFilial: a.codigoFilial })}
                      >
                        {(Object.keys(STATUS_ROTULO) as CrmStatusAtribuicao[]).map((s) => (
                          <option key={s} value={s}>{STATUS_ROTULO[s]}</option>
                        ))}
                      </select>
                      <button
                        type="button"
                        title="Anotação"
                        onClick={() => { setObsAberta(obsAberta === a.id ? null : a.id); setObsTexto(a.observacao ?? '') }}
                        className={cn('w-8 h-8 flex items-center justify-center rounded-lg transition-colors', a.observacao ? 'text-[var(--acc)] bg-[var(--acc-pale)]' : 'text-[var(--ink-ghost)] hover:bg-[var(--bg-subtle)]')}
                      >
                        <MessageSquare className="w-4 h-4" />
                      </button>
                    </div>
                  }
                />
                {obsAberta === a.id && (
                  <div className="px-3.5 pb-3 flex gap-2">
                    <input
                      autoFocus
                      className="flex-1 h-9 px-3 bg-[var(--surface)] border border-[var(--border)] rounded-[10px] text-[13px] focus:outline-none focus:border-[var(--acc)]"
                      placeholder="Ex.: pediu para ligar depois das 18h"
                      value={obsTexto}
                      onChange={(e) => setObsTexto(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          mutacao.mutate({ ids: [a.id], status, observacao: obsTexto, codigoFilial: a.codigoFilial })
                          setObsAberta(null)
                        }
                        if (e.key === 'Escape') setObsAberta(null)
                      }}
                    />
                    <button
                      type="button"
                      className="h-9 px-3 rounded-[10px] bg-[var(--acc)] text-white text-[13px] font-medium"
                      onClick={() => { mutacao.mutate({ ids: [a.id], status, observacao: obsTexto, codigoFilial: a.codigoFilial }); setObsAberta(null) }}
                    >
                      Salvar
                    </button>
                  </div>
                )}
              </Card>
            )
          })}
        </div>
      )}
    </div>
  )
}
