import { useCallback, useEffect, useRef, useState } from 'react'
import axios from 'axios'
import {
  CalendarClock, ChevronDown, ChevronUp, ClipboardList, History, Inbox, PhoneCall, Plus, Search, Share2, StopCircle, X,
} from 'lucide-react'
import { Button, Card } from '@/components/ui'
import { cn, fmt, upperNome } from '@/lib/utils'
import type { DistribuicaoResumo, ItemFila, ResumoFilaVendedor, CrmCtx } from '../types'
import { dataBr, dataHoraBr, telefoneFormatado } from '../lib/crmUi'
import { Avatar, Chips, ConfirmModal, inputCompacto, selectCompacto, SELECT_ARROW_BG, ResultadoBadge, Vazio } from './CrmWidgets'
import { ClienteModal } from './ClienteModal'
import { DistribuicaoModal } from './DistribuicaoModal'
import { Paginacao } from './Paginacao'

type Situacao =
  | 'todos' | 'pendentes' | 'contatados'
  | 'positivo' | 'com_retorno' | 'sem_retorno' | 'sem_interesse' | 'invalido' | 'comprou'

const somar = (resumo: ResumoFilaVendedor[], k: keyof ResumoFilaVendedor) =>
  resumo.reduce((s, r) => s + (Number(r[k]) || 0), 0)

function BarraProgresso({ feito, total }: { feito: number; total: number }) {
  const p = total > 0 ? (feito / total) * 100 : 0
  return (
    <div className="h-1.5 rounded-full bg-[var(--bg-subtle)] overflow-hidden">
      <div className="h-full rounded-full bg-[var(--acc)]" style={{ width: `${Math.min(p, 100)}%` }} />
    </div>
  )
}

export function FilaTab({ ctx }: { ctx: CrmCtx }) {
  const somenteProprios = ctx.perm.somenteProprios
  const [situacao, setSituacao] = useState<Situacao>('pendentes')
  const [vendedor, setVendedor] = useState<string>('')
  const [distribuicaoId, setDistribuicaoId] = useState<string>('')
  const [busca, setBusca] = useState('')
  const [buscaDeb, setBuscaDeb] = useState('')
  const [page, setPage] = useState(1)
  const [pageSize, setPageSize] = useState(10)

  const [itens, setItens] = useState<ItemFila[]>([])
  const [total, setTotal] = useState(0)
  const [resumo, setResumo] = useState<ResumoFilaVendedor[]>([])
  const [dist, setDist] = useState<DistribuicaoResumo[]>([])
  const [carregando, setCarregando] = useState(true)

  const [aberto, setAberto] = useState<ItemFila | null>(null)
  const [novaDist, setNovaDist] = useState(false)
  const [mostrarHist, setMostrarHist] = useState(false)
  const [encerrar, setEncerrar] = useState<DistribuicaoResumo | null>(null)
  const [encerrando, setEncerrando] = useState(false)
  const seq = useRef(0)

  useEffect(() => {
    const t = setTimeout(() => setBuscaDeb(busca), 350)
    return () => clearTimeout(t)
  }, [busca])

  useEffect(() => { setPage(1) }, [situacao, vendedor, distribuicaoId, buscaDeb, pageSize, ctx.lojaId])
  useEffect(() => { setVendedor(''); setDistribuicaoId('') }, [ctx.lojaId])

  const carregarDist = useCallback(async () => {
    if (!ctx.lojaId) { setDist([]); return }
    try {
      const { data } = await axios.get('/api/crm/distribuicoes', { params: { filial: ctx.lojaId } })
      setDist(data.data ?? [])
    } catch { setDist([]) }
  }, [ctx.lojaId])

  const carregar = useCallback(async () => {
    if (!ctx.lojaId) { setItens([]); setTotal(0); setResumo([]); setCarregando(false); return }
    const id = ++seq.current
    setCarregando(true)
    try {
      const { data } = await axios.get('/api/crm/fila', {
        params: {
          filial: ctx.lojaId, situacao,
          vendedor: vendedor || undefined,
          distribuicaoId: distribuicaoId || undefined,
          busca: buscaDeb || undefined,
          page, pageSize,
        },
      })
      if (id !== seq.current) return
      setItens(data.data ?? [])
      setTotal(Number(data.total ?? 0))
      setResumo(data.resumo ?? [])
    } catch {
      if (id !== seq.current) return
      setItens([]); setTotal(0); setResumo([])
    }
    setCarregando(false)
  }, [ctx.lojaId, situacao, vendedor, distribuicaoId, buscaDeb, page, pageSize])

  useEffect(() => { void carregar() }, [carregar])
  useEffect(() => { void carregarDist() }, [carregarDist])

  const recarregarTudo = () => { void carregar(); void carregarDist() }

  const confirmarEncerrar = async () => {
    if (!encerrar) return
    setEncerrando(true)
    try {
      await axios.delete('/api/crm/distribuicoes', { data: { id: encerrar.id, codigoFilial: ctx.lojaId } })
      if (String(encerrar.id) === distribuicaoId) setDistribuicaoId('')
      setEncerrar(null)
      recarregarTudo()
    } catch { /* mantém o modal aberto */ }
    setEncerrando(false)
  }

  const totais = {
    total: somar(resumo, 'total'),
    pendentes: somar(resumo, 'pendentes'),
    contatados: somar(resumo, 'contatados'),
  }

  const opcoes: { id: Situacao; label: string; count?: number }[] = [
    { id: 'pendentes', label: 'A contatar', count: totais.pendentes },
    { id: 'contatados', label: 'Contatados', count: totais.contatados },
    { id: 'positivo', label: 'Positivos', count: somar(resumo, 'positivos') },
    { id: 'com_retorno', label: 'Com retorno', count: somar(resumo, 'comRetorno') },
    { id: 'sem_retorno', label: 'Sem retorno', count: somar(resumo, 'semRetorno') },
    { id: 'comprou', label: 'Compraram', count: somar(resumo, 'comprou') },
    { id: 'sem_interesse', label: 'Sem interesse', count: somar(resumo, 'semInteresse') },
    { id: 'invalido', label: 'Inválidos', count: somar(resumo, 'invalidos') },
    { id: 'todos', label: 'Todos', count: totais.total },
  ]

  const ativas = dist.filter((d) => d.status === 'ativa')
  const semFila = !carregando && totais.total === 0 && !distribuicaoId && !buscaDeb

  return (
    <div className="flex flex-col gap-4">
      {/* Cabeçalho */}
      <Card padding="sm">
        <div className="flex items-start gap-3 flex-wrap">
          <div className="w-10 h-10 rounded-xl bg-[var(--acc-pale)] text-[var(--acc)] flex items-center justify-center shrink-0">
            <ClipboardList className="w-5 h-5" />
          </div>
          <div className="flex-1 min-w-[240px]">
            <h2 className="text-[15px] font-semibold text-[var(--ink)]">
              {somenteProprios ? 'Sua fila de contatos' : 'Fila de contatos da equipe'}
            </h2>
            <p className="text-[12px] text-[var(--ink-ghost)] mt-0.5">
              {somenteProprios
                ? 'Clientes que o gestor separou para você. Contate e registre o resultado de cada um.'
                : 'Distribua clientes entre os vendedores sem repetir ninguém e acompanhe o resultado dos contatos.'}
            </p>
          </div>
          {ctx.perm.distribuir && (
            <Button variant="primary" size="sm" onClick={() => setNovaDist(true)}>
              <Plus className="w-4 h-4" /> Nova distribuição
            </Button>
          )}
        </div>

        {/* Cartões por vendedor */}
        {resumo.length > 0 && (
          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-3 mt-4">
            {resumo.map((r) => {
              const ativo = vendedor === r.codigoVendedor
              const feito = r.total - r.pendentes
              return (
                <button
                  key={r.codigoVendedor}
                  type="button"
                  disabled={somenteProprios}
                  onClick={() => setVendedor(ativo ? '' : r.codigoVendedor)}
                  className={cn(
                    'text-left border rounded-xl p-3 transition-colors',
                    ativo ? 'border-[var(--acc)] bg-[var(--acc-pale)]' : 'border-[var(--border)] bg-[var(--surface)]',
                    !somenteProprios && !ativo && 'hover:border-[var(--acc-border)]'
                  )}
                >
                  <div className="flex items-center gap-2 mb-2">
                    <Avatar nome={r.nomeVendedor} className="w-7 h-7 text-[11px]" />
                    <div className="min-w-0 flex-1">
                      <div className="text-[13px] font-medium text-[var(--ink)] truncate">{upperNome(r.nomeVendedor)}</div>
                      <div className="text-[11px] text-[var(--ink-ghost)]">{fmt.number(feito)} de {fmt.number(r.total)} contatados</div>
                    </div>
                    <div className="text-[15px] font-semibold text-[var(--acc)]">{r.total > 0 ? fmt.number((feito / r.total) * 100, 0) : 0}%</div>
                  </div>
                  <BarraProgresso feito={feito} total={r.total} />
                  <div className="flex gap-1.5 flex-wrap mt-2 text-[11px]">
                    <span className="px-1.5 py-0.5 rounded-md bg-[var(--bg-subtle)] text-[var(--ink-muted)]">{r.pendentes} a contatar</span>
                    {r.positivos > 0 && <span className="px-1.5 py-0.5 rounded-md bg-green-50 text-green-700">{r.positivos} positivos</span>}
                    {r.comRetorno > 0 && <span className="px-1.5 py-0.5 rounded-md bg-blue-50 text-blue-700">{r.comRetorno} com retorno</span>}
                    {r.comprou > 0 && <span className="px-1.5 py-0.5 rounded-md bg-teal-50 text-teal-700">{r.comprou} compraram</span>}
                    {r.semRetorno > 0 && <span className="px-1.5 py-0.5 rounded-md bg-amber-50 text-amber-700">{r.semRetorno} sem retorno</span>}
                  </div>
                </button>
              )
            })}
          </div>
        )}
      </Card>

      {semFila ? (
        <Card padding="sm">
          <Vazio
            icon={Inbox}
            titulo={somenteProprios ? 'Você não tem clientes na fila' : 'Nenhuma distribuição ativa'}
            texto={somenteProprios
              ? 'Quando o gestor distribuir clientes, eles aparecerão aqui.'
              : 'Crie uma distribuição para separar aniversariantes ou inativos entre os vendedores da loja.'}
            acao={ctx.perm.distribuir && (
              <Button variant="primary" size="sm" onClick={() => setNovaDist(true)}>
                <Share2 className="w-4 h-4" /> Distribuir clientes
              </Button>
            )}
          />
        </Card>
      ) : (
        <Card padding="sm">
          <div className="flex items-center gap-2 flex-wrap mb-3">
            <Chips value={situacao} onChange={setSituacao} opcoes={opcoes} />
          </div>
          <div className="flex items-center gap-2 flex-wrap mb-3">
            <div className="relative flex-1 min-w-[200px] max-w-[300px]">
              <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-[var(--ink-ghost)]" />
              <input value={busca} onChange={(e) => setBusca(e.target.value)} placeholder="Buscar cliente" className={cn(inputCompacto, 'pl-9')} />
              {busca && (
                <button type="button" onClick={() => setBusca('')} className="absolute right-2 top-1/2 -translate-y-1/2 p-1 text-[var(--ink-ghost)]" aria-label="Limpar">
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
            {dist.length > 1 && (
              <select
                value={distribuicaoId}
                onChange={(e) => setDistribuicaoId(e.target.value)}
                className={cn(selectCompacto, '!w-auto max-w-[260px]')}
                style={{ backgroundImage: SELECT_ARROW_BG }}
              >
                <option value="">Todas as distribuições</option>
                {dist.map((d) => <option key={d.id} value={d.id}>{d.nome}{d.status !== 'ativa' ? ' (encerrada)' : ''}</option>)}
              </select>
            )}
            {vendedor && !somenteProprios && (
              <button type="button" onClick={() => setVendedor('')} className="text-[12px] text-[var(--acc)] hover:underline">
                Limpar filtro de vendedor
              </button>
            )}
          </div>

          {carregando && itens.length === 0 ? (
            <div className="py-12 text-center text-[13px] text-[var(--ink-ghost)]">Carregando fila…</div>
          ) : itens.length === 0 ? (
            <Vazio icon={PhoneCall} titulo="Nenhum cliente nesta situação" texto="Escolha outra situação ou ajuste a busca." />
          ) : (
            <div className={cn('transition-opacity', carregando && 'opacity-50 pointer-events-none')}>
              {itens.map((it) => (
                <div
                  key={it.id}
                  className="flex items-center gap-3 py-2.5 px-2 -mx-2 border-b border-[var(--border)] last:border-0 hover:bg-[var(--bg-subtle)] rounded-lg transition-colors"
                >
                  <Avatar nome={it.nome} />
                  <button type="button" onClick={() => setAberto(it)} className="flex-1 min-w-0 text-left">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="text-[13px] font-medium text-[var(--ink)] truncate">{upperNome(it.nome)}</span>
                      {it.ultimoResultado
                        ? <ResultadoBadge resultado={it.ultimoResultado} />
                        : <span className="text-[11px] px-1.5 py-0.5 rounded-md bg-[var(--bg-subtle)] text-[var(--ink-ghost)] border border-[var(--border)]">a contatar</span>}
                      {it.dataRetorno && (
                        <span className="inline-flex items-center gap-1 text-[11px] text-[var(--info)]">
                          <CalendarClock className="w-3 h-3" /> retornar {dataBr(it.dataRetorno)}
                        </span>
                      )}
                    </div>
                    <div className="text-[12px] text-[var(--ink-ghost)] flex items-center gap-x-2 flex-wrap mt-0.5">
                      {!somenteProprios && <span>{upperNome(it.nomeVendedor)} ·</span>}
                      {it.diasSemCompra != null && <span>{it.diasSemCompra}d sem comprar</span>}
                      {it.aniversario && <span className="text-rose-600">· aniv. {it.aniversario}</span>}
                      {it.totalGasto > 0 && <span>· {fmt.currencyShort(it.totalGasto)}</span>}
                      <span>· {telefoneFormatado(it) || 'sem celular'}</span>
                      {it.ultimoContatoEm && <span>· contato em {dataHoraBr(it.ultimoContatoEm)}</span>}
                    </div>
                    {it.observacao && <div className="text-[12px] text-[var(--ink-muted)] mt-0.5 truncate">“{it.observacao}”</div>}
                  </button>
                  <Button size="sm" variant={it.status === 'pendente' ? 'primary' : 'secondary'} onClick={() => setAberto(it)}>
                    <PhoneCall className="w-3.5 h-3.5" /> {it.status === 'pendente' ? 'Contatar' : 'Abrir'}
                  </Button>
                </div>
              ))}
            </div>
          )}

          {total > 0 && (
            <Paginacao total={total} page={page} pageSize={pageSize} onPage={setPage} onPageSize={setPageSize} />
          )}
        </Card>
      )}

      {/* Histórico de distribuições */}
      {dist.length > 0 && (
        <Card padding="sm">
          <button type="button" onClick={() => setMostrarHist((v) => !v)} className="w-full flex items-center gap-2 text-left">
            <History className="w-4 h-4 text-[var(--acc)]" />
            <span className="text-[13px] font-semibold text-[var(--ink)] flex-1">
              Distribuições {ativas.length > 0 && <span className="font-normal text-[var(--ink-ghost)]">({ativas.length} ativa{ativas.length > 1 ? 's' : ''})</span>}
            </span>
            {mostrarHist ? <ChevronUp className="w-4 h-4 text-[var(--ink-ghost)]" /> : <ChevronDown className="w-4 h-4 text-[var(--ink-ghost)]" />}
          </button>
          {mostrarHist && (
            <div className="mt-3 flex flex-col divide-y divide-[var(--border)]">
              {dist.map((d) => (
                <div key={d.id} className="py-2.5 flex items-center gap-3 flex-wrap">
                  <div className="flex-1 min-w-[200px]">
                    <div className="flex items-center gap-2">
                      <span className="text-[13px] font-medium text-[var(--ink)]">{d.nome}</span>
                      <span className={cn(
                        'text-[11px] px-1.5 py-0.5 rounded-md border',
                        d.status === 'ativa' ? 'bg-green-50 text-green-700 border-green-200' : 'bg-[var(--bg-subtle)] text-[var(--ink-ghost)] border-[var(--border)]'
                      )}>
                        {d.status === 'ativa' ? 'Ativa' : 'Encerrada'}
                      </span>
                    </div>
                    <div className="text-[11px] text-[var(--ink-ghost)] mt-0.5">
                      {dataHoraBr(d.criadoEm)} · {fmt.number(d.total)} clientes · {fmt.number(d.contatados)} contatados · {fmt.number(d.positivos)} positivos
                    </div>
                    <div className="mt-1.5 max-w-[320px]"><BarraProgresso feito={d.contatados} total={d.total} /></div>
                  </div>
                  <Button size="sm" variant="ghost" onClick={() => setDistribuicaoId(String(d.id))}>Ver clientes</Button>
                  {ctx.perm.distribuir && d.status === 'ativa' && (
                    <Button size="sm" variant="secondary" onClick={() => setEncerrar(d)}>
                      <StopCircle className="w-3.5 h-3.5" /> Encerrar
                    </Button>
                  )}
                </div>
              ))}
            </div>
          )}
        </Card>
      )}

      <ClienteModal
        open={!!aberto}
        onClose={() => setAberto(null)}
        ctx={ctx}
        cliente={aberto}
        codigoFilial={aberto?.codigoFilial ?? ctx.lojaId}
        filaId={aberto?.id ?? null}
        origem="fila"
        tipoSugerido={aberto?.aniversario ? 'aniversario' : 'reativacao'}
        fecharAoSalvar
        onChanged={recarregarTudo}
      />

      {ctx.perm.distribuir && (
        <DistribuicaoModal open={novaDist} onClose={() => setNovaDist(false)} ctx={ctx} onCriada={recarregarTudo} />
      )}

      <ConfirmModal
        open={!!encerrar}
        titulo="Encerrar distribuição"
        confirmar="Encerrar"
        carregando={encerrando}
        onClose={() => setEncerrar(null)}
        onConfirm={() => void confirmarEncerrar()}
        descricao={
          <>
            Os clientes de <strong>{encerrar?.nome}</strong> que ainda não foram contatados saem da fila dos vendedores.
            Os contatos já registrados são mantidos.
          </>
        }
      />
    </div>
  )
}
