import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import axios from 'axios'
import {
  Cake, CalendarDays, Eye, MessageCircle, Moon, Search, SlidersHorizontal, Users, Send, X,
} from 'lucide-react'
import { Card } from '@/components/ui'
import { cn, fmt, upperNome } from '@/lib/utils'
import {
  DiasSemCompraFilter, DIAS_PRESETS, type DiasRange,
} from '@/features/clientes/components/DiasSemCompraFilter'
import type { ClienteCrm, CrmCtx } from '../types'
import {
  aplicarModelo, linkWhatsapp, MESES, telefoneFormatado,
} from '../lib/crmUi'
import { Avatar, inputCompacto, selectCompacto, SELECT_ARROW_BG, ResultadoBadge, Vazio } from './CrmWidgets'
import { ClienteModal } from './ClienteModal'
import { Paginacao } from './Paginacao'

type Segmento = 'aniversariantes' | 'inativos'
type Periodo = 'hoje' | 'amanha' | 'semana' | 'mes' | 'proximo_mes' | 'mes_especifico'
type FiltroContato = 'todos' | 'pendentes' | 'contatados'
type Ordem = 'padrao' | 'gasto_desc' | 'dias_asc' | 'dias_desc' | 'nome'

const PERIODOS: { id: Periodo; label: string }[] = [
  { id: 'hoje', label: 'Hoje' },
  { id: 'amanha', label: 'Amanhã' },
  { id: 'semana', label: 'Próximos 7 dias' },
  { id: 'mes', label: 'Este mês' },
  { id: 'proximo_mes', label: 'Próximo mês' },
  { id: 'mes_especifico', label: 'Escolher mês' },
]

const ORDENS: Record<Segmento, { id: Ordem; label: string }[]> = {
  aniversariantes: [
    { id: 'padrao', label: 'Data do aniversário' },
    { id: 'gasto_desc', label: 'Maior gasto' },
    { id: 'nome', label: 'Nome (A–Z)' },
  ],
  inativos: [
    { id: 'padrao', label: 'Mais tempo sem comprar' },
    { id: 'dias_asc', label: 'Menos tempo sem comprar' },
    { id: 'gasto_desc', label: 'Maior gasto' },
    { id: 'nome', label: 'Nome (A–Z)' },
  ],
}

function useDebounced<T>(valor: T, ms = 350): T {
  const [v, setV] = useState(valor)
  useEffect(() => {
    const t = setTimeout(() => setV(valor), ms)
    return () => clearTimeout(t)
  }, [valor, ms])
  return v
}

function rangeDoPadrao(dias: number): DiasRange {
  const p = DIAS_PRESETS.find((x) => x.diasMin === dias && x.diasMax >= 9999)
  return p
    ? { presetId: p.id, diasMin: p.diasMin, diasMax: p.diasMax }
    : { presetId: 'custom', diasMin: Math.max(1, dias), diasMax: 9999 }
}

function Tag({ children, className }: { children: React.ReactNode; className?: string }) {
  return (
    <span className={cn('inline-flex items-center text-[11px] px-1.5 py-0.5 rounded-md border whitespace-nowrap', className)}>
      {children}
    </span>
  )
}

export function ClientesTab({ ctx, segmentoInicial }: { ctx: CrmCtx; segmentoInicial?: string }) {
  const [segmento, setSegmento] = useState<Segmento>(segmentoInicial === 'inativos' ? 'inativos' : 'aniversariantes')
  const [periodo, setPeriodo] = useState<Periodo>('mes')
  const [mes, setMes] = useState(new Date().getMonth() + 1)
  const [dias, setDias] = useState<DiasRange>(() => rangeDoPadrao(ctx.config.diasInativoPadrao))
  const [busca, setBusca] = useState('')
  const [contato, setContato] = useState<FiltroContato>('todos')
  const [comContato, setComContato] = useState(false)
  const [ordem, setOrdem] = useState<Ordem>('padrao')
  const [modeloId, setModeloId] = useState('')
  const [page, setPage] = useState(1)
  const [pageSize, setPageSize] = useState(10)

  const [lista, setLista] = useState<ClienteCrm[]>([])
  const [total, setTotal] = useState(0)
  const [carregando, setCarregando] = useState(true)
  const [erro, setErro] = useState(false)
  const [aberto, setAberto] = useState<ClienteCrm | null>(null)

  const buscaDeb = useDebounced(busca)
  const filiaisKey = ctx.filiais.join(',')
  const seq = useRef(0)

  // Padrão de dias sem compra acompanha a configuração
  const cfgDias = ctx.config.diasInativoPadrao
  useEffect(() => { setDias(rangeDoPadrao(cfgDias)) }, [cfgDias])

  // Volta para a primeira página quando qualquer filtro muda
  useEffect(() => {
    setPage(1)
  }, [segmento, periodo, mes, dias.diasMin, dias.diasMax, buscaDeb, contato, comContato, ordem, pageSize, filiaisKey])

  useEffect(() => { setOrdem('padrao') }, [segmento])

  const carregar = useCallback(async () => {
    if (!filiaisKey) { setLista([]); setTotal(0); setCarregando(false); return }
    const id = ++seq.current
    setCarregando(true)
    setErro(false)
    try {
      const { data } = await axios.get('/api/crm/clientes', {
        params: {
          filiais: filiaisKey,
          segmento, periodo, mes,
          diasMin: dias.diasMin, diasMax: dias.diasMax,
          busca: buscaDeb || undefined,
          contato, ordem,
          comContato: comContato ? 1 : 0,
          page, pageSize,
        },
      })
      if (id !== seq.current) return
      setLista(data.data ?? [])
      setTotal(Number(data.total ?? 0))
    } catch {
      if (id !== seq.current) return
      setLista([])
      setTotal(0)
      setErro(true)
    }
    setCarregando(false)
  }, [filiaisKey, segmento, periodo, mes, dias.diasMin, dias.diasMax, buscaDeb, contato, ordem, comContato, page, pageSize])

  useEffect(() => { void carregar() }, [carregar])

  // Modelos sugeridos pelo tipo de campanha (somente WhatsApp)
  const tipoModelo = segmento === 'aniversariantes' ? 'aniversario' : 'reativacao'
  const modelosWhats = useMemo(
    () => ctx.modelos.filter((m) => m.canal === 'whatsapp' && m.tipo !== 'vip'),
    [ctx.modelos]
  )
  useEffect(() => {
    const sug = modelosWhats.find((m) => m.tipo === tipoModelo)
      ?? modelosWhats[0]
    setModeloId(sug ? String(sug.id) : '')
  }, [tipoModelo, modelosWhats])
  const modelo = modelosWhats.find((m) => String(m.id) === modeloId)

  // Envio rápido (abre o WhatsApp e registra o contato; o resultado é informado depois, no detalhe)
  const enviarRapido = async (c: ClienteCrm) => {
    const texto = aplicarModelo(modelo?.texto ?? '', {
      nome: c.nome, loja: ctx.lojaNome, dias: c.diasSemCompra,
      desconto: ctx.config.descontoPadrao, telefoneLoja: ctx.config.telefoneLoja,
    })
    const link = linkWhatsapp(c, texto)
    if (!link) return
    window.open(link, '_blank')
    try {
      await axios.post('/api/crm/contatos', {
        codigoFilial: c.codigoFilial, codigoCliente: c.codigoCliente, canal: 'whatsapp', origem: segmento,
      })
      setLista((prev) => prev.map((x) => x.codigoCliente === c.codigoCliente && x.codigoFilial === c.codigoFilial
        ? { ...x, ultimoContatoEm: new Date().toISOString() } : x))
      ctx.onContatoRegistrado()
    } catch { /* não bloqueia o contato */ }
  }

  const segmentos: {
    id: Segmento
    label: string
    desc: string
    Icon: React.ComponentType<{ className?: string }>
    ativoCard: string
    ativoIcon: string
    ativoTexto: string
    idleHover: string
  }[] = [
    {
      id: 'aniversariantes',
      label: 'Aniversariantes',
      desc: 'Parabenizar no período',
      Icon: Cake,
      ativoCard: 'border-rose-300 bg-rose-50 shadow-[var(--shadow-card)]',
      ativoIcon: 'bg-rose-500 text-white',
      ativoTexto: 'text-rose-700',
      idleHover: 'hover:border-rose-200 hover:bg-rose-50/40',
    },
    {
      id: 'inativos',
      label: 'Inativos',
      desc: 'Recuperar quem parou de comprar',
      Icon: Moon,
      ativoCard: 'border-slate-300 bg-slate-100 shadow-[var(--shadow-card)]',
      ativoIcon: 'bg-slate-700 text-white',
      ativoTexto: 'text-slate-800',
      idleHover: 'hover:border-slate-300 hover:bg-slate-50',
    },
  ]

  return (
    <div className="flex flex-col gap-4">
      <Card padding="sm">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 mb-4">
          {segmentos.map(({ id, label, desc, Icon, ativoCard, ativoIcon, ativoTexto, idleHover }) => {
            const ativo = segmento === id
            return (
              <button
                key={id}
                type="button"
                onClick={() => setSegmento(id)}
                className={cn(
                  'flex items-start gap-3 p-3 rounded-xl border text-left transition-all',
                  ativo
                    ? ativoCard
                    : cn('border-[var(--border)] bg-[var(--surface)]', idleHover)
                )}
              >
                <span className={cn(
                  'w-9 h-9 rounded-lg flex items-center justify-center shrink-0',
                  ativo ? ativoIcon : 'bg-[var(--bg-subtle)] text-[var(--ink-ghost)]'
                )}>
                  <Icon className="w-4 h-4" />
                </span>
                <span className="min-w-0">
                  <span className={cn('block text-[13px] font-semibold', ativo ? ativoTexto : 'text-[var(--ink)]')}>{label}</span>
                  <span className="block text-[12px] text-[var(--ink-ghost)] mt-0.5">{desc}</span>
                </span>
              </button>
            )
          })}
        </div>

        <div className="flex flex-col gap-3">
          <div className="relative w-full">
            <Search className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-[var(--ink-ghost)]" />
            <input
              value={busca}
              onChange={(e) => setBusca(e.target.value)}
              placeholder="Buscar por nome, telefone ou código"
              className={cn(inputCompacto, 'pl-10 !h-11 !text-[14px] w-full')}
            />
            {busca && (
              <button type="button" onClick={() => setBusca('')} className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-[var(--ink-ghost)] hover:text-[var(--ink)]" aria-label="Limpar busca">
                <X className="w-4 h-4" />
              </button>
            )}
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            {segmento === 'aniversariantes' ? (
              <>
                <select
                  value={periodo}
                  onChange={(e) => setPeriodo(e.target.value as Periodo)}
                  className={cn(selectCompacto, '!w-auto min-w-[160px]')}
                  style={{ backgroundImage: SELECT_ARROW_BG }}
                  aria-label="Período do aniversário"
                >
                  {PERIODOS.map((p) => <option key={p.id} value={p.id}>{p.label}</option>)}
                </select>
                {periodo === 'mes_especifico' && (
                  <select
                    value={mes}
                    onChange={(e) => setMes(Number(e.target.value))}
                    className={cn(selectCompacto, '!w-auto min-w-[120px]')}
                    style={{ backgroundImage: SELECT_ARROW_BG }}
                    aria-label="Mês"
                  >
                    {MESES.map((m, i) => <option key={m} value={i + 1}>{m}</option>)}
                  </select>
                )}
              </>
            ) : (
              <DiasSemCompraFilter value={dias} onChange={setDias} compact />
            )}
            <select
              value={contato}
              onChange={(e) => setContato(e.target.value as FiltroContato)}
              className={cn(selectCompacto, '!w-auto min-w-[160px]')}
              style={{ backgroundImage: SELECT_ARROW_BG }}
            >
              <option value="todos">Todos os clientes</option>
              <option value="pendentes">Ainda não contatados</option>
              <option value="contatados">Já contatados</option>
            </select>
            <select
              value={ordem}
              onChange={(e) => setOrdem(e.target.value as Ordem)}
              className={cn(selectCompacto, '!w-auto min-w-[180px]')}
              style={{ backgroundImage: SELECT_ARROW_BG }}
            >
              {ORDENS[segmento].map((o) => <option key={o.id} value={o.id}>{o.label}</option>)}
            </select>
            <label className="flex items-center gap-2 text-[12px] text-[var(--ink-muted)] h-9 px-3 border border-[var(--border)] rounded-[10px] cursor-pointer bg-[var(--surface)]">
              <input type="checkbox" checked={comContato} onChange={(e) => setComContato(e.target.checked)} className="accent-[var(--acc)]" />
              Só com celular
            </label>
          </div>
        </div>
      </Card>

      <Card padding="sm">
        <div className="flex items-center gap-3 flex-wrap mb-3">
          <div className="flex items-center gap-2 text-[13px] font-medium text-[var(--ink)]">
            <Users className="w-4 h-4 text-[var(--acc)]" />
            {fmt.number(total)} {total === 1 ? 'cliente' : 'clientes'}
          </div>
          <div className="flex-1" />
          {/* Modelo usado nos botões rápidos */}
          <div className="flex items-center gap-2">
            <Send className="w-3.5 h-3.5 text-[var(--ink-ghost)]" />
            <span className="text-[12px] text-[var(--ink-ghost)]">Mensagem rápida</span>
            {modelosWhats.length ? (
              <select
                value={modeloId}
                onChange={(e) => setModeloId(e.target.value)}
                className={cn(selectCompacto, '!w-auto max-w-[240px]')}
                style={{ backgroundImage: SELECT_ARROW_BG }}
              >
                {modelosWhats.map((m) => <option key={String(m.id)} value={String(m.id)}>{m.nome}</option>)}
              </select>
            ) : (
              <button type="button" className="text-[12px] text-[var(--acc)] hover:underline" onClick={() => ctx.irPara('config', 'modelos')}>
                Cadastrar modelos
              </button>
            )}
          </div>
        </div>

        {carregando && lista.length === 0 ? (
          <div className="py-12 text-center text-[13px] text-[var(--ink-ghost)]">Carregando clientes…</div>
        ) : erro ? (
          <Vazio icon={SlidersHorizontal} titulo="Não foi possível carregar os clientes" texto="Tente novamente em instantes." />
        ) : lista.length === 0 ? (
          <Vazio
            icon={segmento === 'aniversariantes' ? CalendarDays : Moon}
            titulo="Nenhum cliente encontrado"
            texto="Ajuste o período, o filtro de contato ou a busca."
          />
        ) : (
          <div className={cn('transition-opacity', carregando && 'opacity-50 pointer-events-none')}>
            {lista.map((c) => {
              const sev = (c.diasSemCompra ?? 0) > 180 ? 'text-[var(--danger)]' : (c.diasSemCompra ?? 0) > 90 ? 'text-[var(--warn)]' : ''
              const tel = telefoneFormatado(c)
              return (
                <div
                  key={`${c.codigoFilial}-${c.codigoCliente}`}
                  className="flex items-center gap-3 py-2.5 px-2 -mx-2 border-b border-[var(--border)] last:border-0 hover:bg-[var(--bg-subtle)] rounded-lg transition-colors"
                >
                  <Avatar nome={c.nome} />
                  <button type="button" onClick={() => setAberto(c)} className="flex-1 min-w-0 text-left">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="text-[13px] font-medium text-[var(--ink)] truncate">{upperNome(c.nome)}</span>
                      {c.filaId && (
                        <Tag className="bg-[var(--acc-pale)] text-[var(--acc)] border-[var(--acc-border)]">
                          Fila: {upperNome(c.filaVendedorNome ?? c.filaVendedor ?? '')}
                        </Tag>
                      )}
                      {c.ultimoResultado
                        ? <ResultadoBadge resultado={c.ultimoResultado} />
                        : c.ultimoContatoEm && (
                          <Tag className="bg-green-50 text-green-700 border-green-200">já contatado</Tag>
                        )}
                    </div>
                    <div className="text-[12px] text-[var(--ink-ghost)] flex items-center gap-x-2 gap-y-0.5 flex-wrap mt-0.5">
                      {segmento === 'aniversariantes' && c.aniversario && <span className="text-rose-600">Aniv. {c.aniversario}</span>}
                      {c.diasSemCompra != null && <span className={sev}>{c.diasSemCompra}d sem comprar</span>}
                      {c.totalGasto > 0 && <span>· {fmt.currencyShort(c.totalGasto)}</span>}
                      {c.conceito && <span>· {c.conceito}</span>}
                      <span>· {tel || 'sem celular'}</span>
                    </div>
                  </button>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      disabled={!telefoneFormatado(c) || !modelo}
                      onClick={() => void enviarRapido(c)}
                      title="Enviar WhatsApp com a mensagem rápida"
                      className="w-8 h-8 flex items-center justify-center rounded-lg bg-green-100 hover:bg-green-200 text-green-700 transition-colors disabled:opacity-35 disabled:pointer-events-none"
                    >
                      <MessageCircle className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setAberto(c)}
                      className="h-8 px-3 flex items-center gap-1.5 rounded-lg border border-[var(--border)] text-[12px] font-medium text-[var(--ink-muted)] hover:border-[var(--acc-border)] hover:text-[var(--acc)] transition-colors"
                    >
                      <Eye className="w-3.5 h-3.5" /> Detalhes
                    </button>
                  </div>
                </div>
              )
            })}
          </div>
        )}

        {total > 0 && (
          <Paginacao total={total} page={page} pageSize={pageSize} onPage={setPage} onPageSize={setPageSize} />
        )}
      </Card>

      <ClienteModal
        open={!!aberto}
        onClose={() => setAberto(null)}
        ctx={ctx}
        cliente={aberto}
        codigoFilial={aberto?.codigoFilial ?? ''}
        origem={segmento}
        tipoSugerido={tipoModelo}
        onChanged={() => void carregar()}
      />
    </div>
  )
}
