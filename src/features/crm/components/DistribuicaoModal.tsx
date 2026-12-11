import { useEffect, useMemo, useRef, useState } from 'react'
import axios from 'axios'
import { Equal, Layers, Scale, Shuffle, Hash, Users, TriangleAlert } from 'lucide-react'
import { Button, Modal } from '@/components/ui'
import { cn, fmt, upperNome } from '@/lib/utils'
import {
  DiasSemCompraFilter, DIAS_PRESETS, type DiasRange,
} from '@/features/clientes/components/DiasSemCompraFilter'
import type { CrmCtx, PreviaDistribuicao, VendedorLoja } from '../types'
import { MESES } from '../lib/crmUi'
import { Campo, Chips, inputCompacto } from './CrmWidgets'

type Segmento = 'aniversariantes' | 'inativos'
type Modo = 'igual' | 'peso' | 'quantidade'
type Estrategia = 'intercalada' | 'bloco'

const MODOS: { id: Modo; label: string; descricao: string; icon: React.ComponentType<{ className?: string }> }[] = [
  { id: 'igual', label: 'Igual para todos', descricao: 'Cada vendedor recebe a mesma quantidade (a sobra vai de 1 em 1).', icon: Equal },
  { id: 'peso', label: 'Por proporção', descricao: 'Defina um peso: quem tem peso maior recebe mais clientes.', icon: Scale },
  { id: 'quantidade', label: 'Quantidade fixa', descricao: 'Defina exatamente quantos clientes cada vendedor recebe.', icon: Hash },
]

const PERIODOS_ANIV = [
  { id: 'hoje', label: 'Hoje' },
  { id: 'amanha', label: 'Amanhã' },
  { id: 'semana', label: '7 dias' },
  { id: 'mes', label: 'Este mês' },
  { id: 'proximo_mes', label: 'Próx. mês' },
  { id: 'mes_especifico', label: 'Escolher mês' },
] as const

type PeriodoId = (typeof PERIODOS_ANIV)[number]['id']

function rangeDoPadrao(dias: number): DiasRange {
  const p = DIAS_PRESETS.find((x) => x.diasMin === dias && x.diasMax >= 9999)
  return p
    ? { presetId: p.id, diasMin: p.diasMin, diasMax: p.diasMax }
    : { presetId: 'custom', diasMin: Math.max(1, dias), diasMax: 9999 }
}

function Passo({ n, titulo, children }: { n: number; titulo: string; children: React.ReactNode }) {
  return (
    <section className="border border-[var(--border)] rounded-xl p-4 bg-[var(--surface)]">
      <div className="flex items-center gap-2 mb-3">
        <span className="w-5 h-5 rounded-full bg-[var(--acc)] text-white text-[11px] font-semibold flex items-center justify-center">{n}</span>
        <h3 className="text-[13px] font-semibold text-[var(--ink)]">{titulo}</h3>
      </div>
      {children}
    </section>
  )
}

type Props = {
  open: boolean
  onClose: () => void
  ctx: CrmCtx
  onCriada: () => void
}

export function DistribuicaoModal({ open, onClose, ctx, onCriada }: Props) {
  const [nome, setNome] = useState('')
  const [segmento, setSegmento] = useState<Segmento>('aniversariantes')
  const [periodo, setPeriodo] = useState<PeriodoId>('mes')
  const [mes, setMes] = useState(new Date().getMonth() + 1)
  const [dias, setDias] = useState<DiasRange>(() => rangeDoPadrao(ctx.config.diasInativoPadrao))
  const [ordem, setOrdem] = useState('padrao')
  const [comContato, setComContato] = useState(true)
  const [ignorarEmFila, setIgnorarEmFila] = useState(true)
  const [ignorarContatados, setIgnorarContatados] = useState(true)
  const [limite, setLimite] = useState('')

  const [vendedores, setVendedores] = useState<VendedorLoja[]>([])
  const [carregandoV, setCarregandoV] = useState(false)
  const [sel, setSel] = useState<Record<string, boolean>>({})
  const [pesos, setPesos] = useState<Record<string, string>>({})
  const [qtds, setQtds] = useState<Record<string, string>>({})
  const [modo, setModo] = useState<Modo>('igual')
  const [estrategia, setEstrategia] = useState<Estrategia>('intercalada')

  const [previa, setPrevia] = useState<PreviaDistribuicao | null>(null)
  const [calculando, setCalculando] = useState(false)
  const [salvando, setSalvando] = useState(false)
  const [erro, setErro] = useState('')
  const seq = useRef(0)

  // Abre limpo
  useEffect(() => {
    if (!open) return
    setNome(''); setErro(''); setPrevia(null); setLimite('')
    setDias(rangeDoPadrao(ctx.config.diasInativoPadrao))
    setCarregandoV(true)
    axios.get('/api/crm/vendedores', { params: { filial: ctx.lojaId } })
      .then((r) => {
        const v: VendedorLoja[] = r.data.data ?? []
        setVendedores(v)
        setSel(Object.fromEntries(v.map((x) => [x.codigo, true])))
        setPesos(Object.fromEntries(v.map((x) => [x.codigo, '1'])))
        setQtds(Object.fromEntries(v.map((x) => [x.codigo, ''])))
      })
      .catch(() => setVendedores([]))
      .finally(() => setCarregandoV(false))
  }, [open, ctx.lojaId, ctx.config.diasInativoPadrao])

  const escolhidos = useMemo(() => vendedores.filter((v) => sel[v.codigo]), [vendedores, sel])

  const payload = useMemo(() => ({
    codigoFilial: ctx.lojaId,
    nome: nome.trim() || undefined,
    modo,
    estrategia,
    vendedores: escolhidos.map((v) => ({
      codigo: v.codigo,
      peso: modo === 'peso' ? Math.max(Number(pesos[v.codigo]) || 0, 0) : undefined,
      quantidade: modo === 'quantidade' ? Math.max(Math.round(Number(qtds[v.codigo]) || 0), 0) : undefined,
    })),
    limiteTotal: Number(limite) > 0 ? Math.round(Number(limite)) : undefined,
    ignorarEmFila,
    ignorarContatados,
    filtro: {
      segmento, periodo, mes,
      diasMin: dias.diasMin, diasMax: dias.diasMax,
      comContato, ordem,
    },
  }), [ctx.lojaId, nome, modo, estrategia, escolhidos, pesos, qtds, limite, ignorarEmFila, ignorarContatados,
    segmento, periodo, mes, dias.diasMin, dias.diasMax, comContato, ordem])

  // Prévia ao vivo (debounce)
  useEffect(() => {
    if (!open || !escolhidos.length) { setPrevia(null); return }
    const id = ++seq.current
    setCalculando(true)
    const t = setTimeout(async () => {
      try {
        const { data } = await axios.post('/api/crm/distribuicoes', { ...payload, previa: true })
        if (id === seq.current) { setPrevia(data.previa ?? null); setErro('') }
      } catch {
        if (id === seq.current) setPrevia(null)
      }
      if (id === seq.current) setCalculando(false)
    }, 450)
    return () => clearTimeout(t)
  }, [open, payload, escolhidos.length])

  const todosMarcados = vendedores.length > 0 && vendedores.every((v) => sel[v.codigo])
  const alternarTodos = () => setSel(Object.fromEntries(vendedores.map((v) => [v.codigo, !todosMarcados])))

  const qtdPrevia = (codigo: string) => previa?.porVendedor.find((p) => p.codigo === codigo)

  const invalidoModo =
    (modo === 'peso' && escolhidos.some((v) => !(Number(pesos[v.codigo]) > 0))) ||
    (modo === 'quantidade' && escolhidos.every((v) => !(Number(qtds[v.codigo]) > 0)))

  const podeCriar = escolhidos.length > 0 && !invalidoModo && !calculando && !!previa && previa.aDistribuir > 0

  const criar = async () => {
    setSalvando(true)
    setErro('')
    try {
      await axios.post('/api/crm/distribuicoes', payload)
      onCriada()
      onClose()
    } catch (e) {
      setErro(axios.isAxiosError(e) ? (e.response?.data?.error ?? 'Não foi possível criar a distribuição.') : 'Não foi possível criar a distribuição.')
    }
    setSalvando(false)
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      size="xl"
      zIndex={60}
      title="Distribuir clientes entre vendedores"
      subtitle={`Loja: ${ctx.lojaNome}. Cada cliente vai para um único vendedor, sem repetição.`}
      bodyClassName="!py-4 bg-[var(--bg-subtle)]"
      footer={
        <>
          {erro && <span className="text-[12px] text-[var(--danger)] mr-auto">{erro}</span>}
          <Button variant="secondary" size="md" onClick={onClose} disabled={salvando}>Cancelar</Button>
          <Button variant="primary" size="md" onClick={() => void criar()} disabled={!podeCriar} loading={salvando}>
            Distribuir {previa?.aDistribuir ? `${fmt.number(previa.aDistribuir)} clientes` : ''}
          </Button>
        </>
      }
    >
      <div className="flex flex-col gap-3">
        <Passo n={1} titulo="Quais clientes serão distribuídos">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <Campo label="Nome da distribuição (opcional)">
              <input value={nome} onChange={(e) => setNome(e.target.value)} placeholder="Ex.: Aniversariantes de dezembro" className={inputCompacto} />
            </Campo>
            <Campo label="Ordem de distribuição">
              <select value={ordem} onChange={(e) => setOrdem(e.target.value)} className={inputCompacto}>
                <option value="padrao">Padrão (data / mais tempo sem comprar)</option>
                <option value="gasto_desc">Maior gasto primeiro</option>
                <option value="dias_asc">Compraram mais recentemente primeiro</option>
                <option value="dias_desc">Mais tempo sem comprar primeiro</option>
              </select>
            </Campo>
          </div>

          <div className="mt-3 flex flex-col gap-2.5">
            <Chips
              value={segmento}
              onChange={setSegmento}
              opcoes={[
                { id: 'aniversariantes', label: 'Aniversariantes' },
                { id: 'inativos', label: 'Inativos e recuperação' },
              ]}
            />
            {segmento === 'aniversariantes' ? (
              <div className="flex items-center gap-2 flex-wrap">
                <Chips value={periodo} onChange={setPeriodo} opcoes={PERIODOS_ANIV.map((p) => ({ id: p.id, label: p.label }))} />
                {periodo === 'mes_especifico' && (
                  <select value={mes} onChange={(e) => setMes(Number(e.target.value))} className={cn(inputCompacto, '!w-auto')}>
                    {MESES.map((m, i) => <option key={m} value={i + 1}>{m}</option>)}
                  </select>
                )}
              </div>
            ) : (
              <div className="flex items-center gap-2">
                <span className="text-[12px] text-[var(--ink-ghost)]">Sem comprar há</span>
                <DiasSemCompraFilter value={dias} onChange={setDias} />
              </div>
            )}
          </div>

          <div className="mt-3 grid grid-cols-1 sm:grid-cols-2 gap-x-4 gap-y-1.5">
            {[
              [comContato, setComContato, 'Só clientes com celular ou e-mail'],
              [ignorarEmFila, setIgnorarEmFila, 'Pular quem já está na fila de outro vendedor'],
              [ignorarContatados, setIgnorarContatados, `Pular quem foi contatado nos últimos ${ctx.config.diasRecontato} dias`],
            ].map(([v, set, label]) => (
              <label key={label as string} className="flex items-center gap-2 text-[12px] text-[var(--ink-muted)] cursor-pointer">
                <input
                  type="checkbox"
                  checked={v as boolean}
                  onChange={(e) => (set as (b: boolean) => void)(e.target.checked)}
                  className="accent-[var(--acc)]"
                />
                {label as string}
              </label>
            ))}
            <label className="flex items-center gap-2 text-[12px] text-[var(--ink-muted)]">
              Limitar a
              <input
                type="number" min={1} value={limite} onChange={(e) => setLimite(e.target.value)}
                placeholder="todos" className="w-20 h-8 px-2 text-[12px] border border-[var(--border)] rounded-lg bg-[var(--surface)]"
              />
              clientes
            </label>
          </div>
        </Passo>

        <Passo n={2} titulo="Para quais vendedores">
          {carregandoV ? (
            <div className="text-[13px] text-[var(--ink-ghost)] py-4 text-center">Carregando vendedores…</div>
          ) : vendedores.length === 0 ? (
            <div className="text-[13px] text-[var(--ink-ghost)] py-4 text-center">Nenhum vendedor ativo encontrado nesta loja.</div>
          ) : (
            <>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-2 mb-3">
                {MODOS.map((m) => {
                  const Icon = m.icon
                  const ativo = modo === m.id
                  return (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => setModo(m.id)}
                      className={cn(
                        'text-left p-3 rounded-xl border transition-colors',
                        ativo ? 'bg-[var(--acc-pale)] border-[var(--acc-border)]' : 'bg-[var(--surface)] border-[var(--border)] hover:border-[var(--acc-border)]'
                      )}
                    >
                      <div className={cn('flex items-center gap-2 text-[13px] font-semibold', ativo ? 'text-[var(--acc)]' : 'text-[var(--ink)]')}>
                        <Icon className="w-4 h-4" /> {m.label}
                      </div>
                      <div className="text-[11px] text-[var(--ink-ghost)] mt-1 leading-snug">{m.descricao}</div>
                    </button>
                  )
                })}
              </div>

              <div className="border border-[var(--border)] rounded-xl overflow-hidden">
                <div className="flex items-center gap-3 px-3 py-2 bg-[var(--bg-subtle)] text-[11px] uppercase tracking-wide text-[var(--ink-ghost)] font-medium">
                  <label className="flex items-center gap-2 flex-1 cursor-pointer">
                    <input type="checkbox" checked={todosMarcados} onChange={alternarTodos} className="accent-[var(--acc)]" />
                    Vendedor ({escolhidos.length}/{vendedores.length})
                  </label>
                  {modo === 'peso' && <span className="w-20 text-center">Peso</span>}
                  {modo === 'quantidade' && <span className="w-24 text-center">Quantidade</span>}
                  <span className="w-28 text-right">Receberá</span>
                </div>
                {vendedores.map((v) => {
                  const marcado = !!sel[v.codigo]
                  const p = qtdPrevia(v.codigo)
                  return (
                    <div key={v.codigo} className={cn('flex items-center gap-3 px-3 py-2 border-t border-[var(--border)]', !marcado && 'opacity-50')}>
                      <label className="flex items-center gap-2 flex-1 min-w-0 cursor-pointer">
                        <input
                          type="checkbox" checked={marcado}
                          onChange={(e) => setSel((s) => ({ ...s, [v.codigo]: e.target.checked }))}
                          className="accent-[var(--acc)]"
                        />
                        <span className="min-w-0">
                          <span className="block text-[13px] text-[var(--ink)] truncate">{upperNome(v.nome)}</span>
                          {v.pendentes > 0 && <span className="block text-[11px] text-[var(--ink-ghost)]">{v.pendentes} pendente(s) na fila</span>}
                        </span>
                      </label>
                      {modo === 'peso' && (
                        <input
                          type="number" min={0} step="0.5" disabled={!marcado} value={pesos[v.codigo] ?? ''}
                          onChange={(e) => setPesos((s) => ({ ...s, [v.codigo]: e.target.value }))}
                          className="w-20 h-8 px-2 text-center text-[13px] border border-[var(--border)] rounded-lg bg-[var(--surface)]"
                        />
                      )}
                      {modo === 'quantidade' && (
                        <input
                          type="number" min={0} disabled={!marcado} value={qtds[v.codigo] ?? ''}
                          onChange={(e) => setQtds((s) => ({ ...s, [v.codigo]: e.target.value }))}
                          className="w-24 h-8 px-2 text-center text-[13px] border border-[var(--border)] rounded-lg bg-[var(--surface)]"
                        />
                      )}
                      <div className="w-28 text-right">
                        {marcado && p ? (
                          <>
                            <div className="text-[13px] font-semibold text-[var(--acc)]">{fmt.number(p.quantidade)}</div>
                            <div className="text-[11px] text-[var(--ink-ghost)]">{fmt.number(p.percentual, 0)}%</div>
                          </>
                        ) : <span className="text-[12px] text-[var(--ink-ghost)]">—</span>}
                      </div>
                    </div>
                  )
                })}
              </div>

              <div className="mt-3 flex items-center gap-3 flex-wrap">
                <span className="text-[12px] text-[var(--ink-faint)] font-medium">Como entregar:</span>
                <div className="inline-flex gap-1 bg-[var(--bg-subtle)] p-1 rounded-lg">
                  {([
                    ['intercalada', 'Intercalada', Shuffle, 'Mistura os clientes: todos recebem de cada faixa'],
                    ['bloco', 'Em blocos', Layers, 'Cada vendedor recebe um bloco seguido da lista'],
                  ] as const).map(([id, label, Icon, hint]) => (
                    <button
                      key={id} type="button" title={hint} onClick={() => setEstrategia(id)}
                      className={cn(
                        'inline-flex items-center gap-1.5 px-3 h-8 rounded-md text-[12px] font-medium',
                        estrategia === id ? 'bg-[var(--surface)] text-[var(--acc)] shadow-[var(--shadow-card)]' : 'text-[var(--ink-ghost)]'
                      )}
                    >
                      <Icon className="w-3.5 h-3.5" /> {label}
                    </button>
                  ))}
                </div>
              </div>
            </>
          )}
        </Passo>

        <Passo n={3} titulo="Resumo">
          {!previa ? (
            <div className="text-[13px] text-[var(--ink-ghost)]">
              {escolhidos.length ? (calculando ? 'Calculando…' : 'Não foi possível calcular a prévia.') : 'Escolha ao menos um vendedor.'}
            </div>
          ) : (
            <div className="flex flex-col gap-2">
              <div className="grid grid-cols-2 md:grid-cols-4 gap-2">
                {[
                  ['Clientes encontrados', previa.disponiveis],
                  ['Já em fila / contatados', previa.ignorados],
                  ['Serão distribuídos', previa.aDistribuir],
                  ['Ficam de fora', previa.naoDistribuidos],
                ].map(([k, v]) => (
                  <div key={k as string} className="bg-[var(--bg-subtle)] rounded-lg px-3 py-2">
                    <div className="text-[11px] text-[var(--ink-ghost)]">{k}</div>
                    <div className="text-[16px] font-semibold text-[var(--ink)]">{fmt.number(v as number)}</div>
                  </div>
                ))}
              </div>
              {previa.aDistribuir === 0 && (
                <div className="flex items-center gap-2 text-[12px] text-[var(--warn)]">
                  <TriangleAlert className="w-3.5 h-3.5" /> Nenhum cliente disponível com esses filtros.
                </div>
              )}
              {previa.naoDistribuidos > 0 && modo === 'quantidade' && (
                <div className="text-[12px] text-[var(--ink-ghost)]">
                  <Users className="w-3 h-3 inline mr-1" />
                  As quantidades somam menos que os clientes encontrados; o restante continua livre para outra distribuição.
                </div>
              )}
            </div>
          )}
        </Passo>
      </div>
    </Modal>
  )
}
