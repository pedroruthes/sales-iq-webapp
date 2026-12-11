import { useEffect, useMemo, useRef, useState } from 'react'
import axios from 'axios'
import {
  Cake, Moon, Crown, Users, Scale, Shuffle, Heart, Hand, Loader2, Rocket, AlertTriangle, RefreshCw,
} from 'lucide-react'
import { Button, Card, SectionTitle } from '@/components/ui'
import { cn, fmt, upperNome } from '@/lib/utils'
import {
  DISTRIBUICAO_INICIAL, FILTROS_INICIAIS, SEGMENTO_ROTULO,
  type CrmDistribuicao, type CrmFiltros, type CrmPrevia, type CrmSegmento, type CrmVendedor,
} from '@/lib/queries/crm'
import type { CrmModelo } from '../CrmModelosPanel'

export type PreenchimentoInicial = Partial<{
  filial: string
  segmento: CrmSegmento
  janela: CrmFiltros['aniversarioJanela']
  diasMin: number
  diasMax: number
  modelo: number
}>

type Loja = { cod: string; nome: string }

type Props = {
  lojas: Loja[]
  inicial?: PreenchimentoInicial
  onCriada: (id: number) => void
  onCancelar: () => void
}

const inputCls =
  'w-full h-10 px-3 bg-[var(--surface)] border border-[var(--border)] rounded-[10px] text-[13px] text-[var(--ink)] focus:outline-none focus:border-[var(--acc)] disabled:opacity-50'
const labelCls = 'text-[12px] font-medium text-[var(--ink-faint)] mb-1 block'

const SEGMENTOS: { id: CrmSegmento; icon: typeof Cake; titulo: string; desc: string }[] = [
  { id: 'aniversariantes', icon: Cake, titulo: 'Aniversariantes', desc: 'Quem faz aniversário no período' },
  { id: 'dormentes', icon: Moon, titulo: 'Inativos', desc: 'Há muito tempo sem comprar' },
  { id: 'vip', icon: Crown, titulo: 'Clientes VIP', desc: 'Os maiores compradores da loja' },
  { id: 'todos', icon: Users, titulo: 'Toda a carteira', desc: 'Filtre do seu jeito' },
]

const MODOS: { id: CrmDistribuicao['modo']; icon: typeof Scale; titulo: string; desc: string }[] = [
  { id: 'igual', icon: Scale, titulo: 'Igual para todos', desc: 'Mesma quantidade para cada vendedor' },
  { id: 'ponderado', icon: Shuffle, titulo: 'Por peso', desc: 'Quem tem peso maior recebe mais clientes' },
  { id: 'afinidade', icon: Heart, titulo: 'Por afinidade', desc: 'Cliente vai para quem já o atendeu' },
  { id: 'manual', icon: Hand, titulo: 'Manual', desc: 'Cria a lista; você escolhe quem atende' },
]

const PRIORIDADES: { id: CrmDistribuicao['prioridade']; label: string }[] = [
  { id: 'maior_gasto', label: 'Quem mais gastou' },
  { id: 'mais_dias', label: 'Mais tempo sem comprar' },
  { id: 'mais_recentes', label: 'Compraram há menos tempo' },
  { id: 'aniversario', label: 'Aniversário mais próximo' },
  { id: 'aleatorio', label: 'Aleatória' },
]

const numOuNull = (v: string): number | null => {
  if (v.trim() === '') return null
  const n = Number(v.replace(',', '.'))
  return Number.isFinite(n) && n >= 0 ? n : null
}

function nomeSugerido(seg: CrmSegmento, janela: CrmFiltros['aniversarioJanela']) {
  const hoje = new Date()
  const mes = hoje.toLocaleDateString('pt-BR', { month: 'long' })
  if (seg === 'aniversariantes') {
    if (janela === 'hoje') return `Aniversariantes de hoje (${hoje.toLocaleDateString('pt-BR')})`
    if (janela === 'semana') return 'Aniversariantes da semana'
    if (janela === 'proximo_mes') {
      const prox = new Date(hoje.getFullYear(), hoje.getMonth() + 1, 1).toLocaleDateString('pt-BR', { month: 'long' })
      return `Aniversariantes de ${prox}`
    }
    return `Aniversariantes de ${mes}`
  }
  if (seg === 'dormentes') return `Reativação — ${mes}`
  if (seg === 'vip') return `Clientes VIP — ${mes}`
  return `Campanha de ${mes}`
}

export function NovaCampanha({ lojas, inicial, onCriada, onCancelar }: Props) {
  const [codigoFilial, setCodigoFilial] = useState(inicial?.filial && lojas.some((l) => l.cod === inicial.filial) ? inicial.filial : lojas[0]?.cod ?? '')
  const [filtros, setFiltros] = useState<CrmFiltros>({
    ...FILTROS_INICIAIS,
    segmento: inicial?.segmento ?? FILTROS_INICIAIS.segmento,
    aniversarioJanela: inicial?.janela ?? FILTROS_INICIAIS.aniversarioJanela,
    diasMin: inicial?.diasMin ?? (inicial?.segmento === 'dormentes' ? 90 : null),
    diasMax: inicial?.diasMax ?? null,
  })
  const [dist, setDist] = useState<CrmDistribuicao>({ ...DISTRIBUICAO_INICIAL })
  const [nome, setNome] = useState('')
  const [nomeEditado, setNomeEditado] = useState(false)
  const [descricao, setDescricao] = useState('')
  const [canal, setCanal] = useState('whatsapp')
  const [dataInicio, setDataInicio] = useState('')
  const [dataFim, setDataFim] = useState('')
  const [modelos, setModelos] = useState<CrmModelo[]>([])
  const [modeloId, setModeloId] = useState<string>(inicial?.modelo ? String(inicial.modelo) : '')
  const [equipe, setEquipe] = useState<CrmVendedor[]>([])
  const [carregandoEquipe, setCarregandoEquipe] = useState(false)
  // Vendedores marcados e seus ajustes (peso/limite)
  const [escolhidos, setEscolhidos] = useState<Record<string, { peso: number; limite: number | null }>>({})

  const [previa, setPrevia] = useState<CrmPrevia | null>(null)
  const [calculando, setCalculando] = useState(false)
  const [erroPrevia, setErroPrevia] = useState<string | null>(null)
  const sementeRef = useRef<number | undefined>(undefined)
  const [sorteios, setSorteios] = useState(0)
  const [salvando, setSalvando] = useState(false)
  const [erro, setErro] = useState<string | null>(null)

  const nomeLoja = lojas.find((l) => l.cod === codigoFilial)?.nome ?? codigoFilial

  // Nome automático, enquanto o usuário não escrever o próprio
  useEffect(() => {
    if (!nomeEditado) setNome(nomeSugerido(filtros.segmento, filtros.aniversarioJanela))
  }, [filtros.segmento, filtros.aniversarioJanela, nomeEditado])

  // Equipe e modelos da loja escolhida
  useEffect(() => {
    if (!codigoFilial) return
    setCarregandoEquipe(true)
    axios
      .get('/api/crm/vendedores', { params: { filial: codigoFilial } })
      .then((r) => {
        const lista: CrmVendedor[] = r.data.data ?? []
        setEquipe(lista)
        setEscolhidos(Object.fromEntries(lista.map((v) => [v.codigo, { peso: 1, limite: null }])))
      })
      .catch(() => setEquipe([]))
      .finally(() => setCarregandoEquipe(false))
    axios
      .get('/api/crm/modelos', { params: { filiais: codigoFilial } })
      .then((r) => setModelos(r.data.data ?? []))
      .catch(() => setModelos([]))
    setPrevia(null)
    sementeRef.current = undefined
  }, [codigoFilial])

  // Modelo sugerido pelo tipo do segmento, se o usuário ainda não escolheu
  useEffect(() => {
    if (modeloId || !modelos.length) return
    const tipo = filtros.segmento === 'aniversariantes' ? 'aniversario' : filtros.segmento === 'dormentes' ? 'reativacao' : filtros.segmento === 'vip' ? 'vip' : ''
    const m = modelos.find((x) => x.tipo === tipo)
    if (m) setModeloId(String(m.id))
  }, [modelos, filtros.segmento, modeloId])

  const distribuicaoEnvio = useMemo<CrmDistribuicao>(
    () => ({
      ...dist,
      vendedores: equipe
        .filter((v) => escolhidos[v.codigo])
        .map((v) => ({
          codigo: v.codigo,
          nome: v.apelido || v.nome,
          peso: escolhidos[v.codigo].peso,
          limite: escolhidos[v.codigo].limite,
        })),
    }),
    [dist, equipe, escolhidos]
  )

  // Prévia ao vivo (com atraso, para não calcular a cada tecla)
  const chaveConfig = JSON.stringify({ codigoFilial, filtros, distribuicaoEnvio, sorteios })
  const reqId = useRef(0)
  useEffect(() => {
    if (!codigoFilial || carregandoEquipe) return
    const id = ++reqId.current
    setCalculando(true)
    const t = setTimeout(() => {
      axios
        .post('/api/crm/campanhas/preview', { codigoFilial, filtros, distribuicao: { ...distribuicaoEnvio, seed: sementeRef.current } })
        .then((r) => {
          if (id !== reqId.current) return
          setPrevia(r.data)
          sementeRef.current = r.data.semente
          setErroPrevia(null)
        })
        .catch((e) => {
          if (id !== reqId.current) return
          setErroPrevia(e?.response?.data?.error ?? 'Não foi possível calcular a prévia')
        })
        .finally(() => {
          if (id === reqId.current) setCalculando(false)
        })
    }, 600)
    return () => clearTimeout(t)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [chaveConfig, carregandoEquipe])

  const setF = (parcial: Partial<CrmFiltros>) => setFiltros((f) => ({ ...f, ...parcial }))
  const setD = (parcial: Partial<CrmDistribuicao>) => setDist((d) => ({ ...d, ...parcial }))

  const marcados = equipe.filter((v) => escolhidos[v.codigo])
  const manual = dist.modo === 'manual'
  const semEquipe = !manual && marcados.length === 0
  const nomePorCodigo = useMemo(() => new Map(equipe.map((v) => [v.codigo, v.apelido || v.nome || v.codigo])), [equipe])

  const criar = async () => {
    setErro(null)
    if (!nome.trim()) return setErro('Dê um nome para a campanha')
    if (semEquipe) return setErro('Escolha ao menos um vendedor ou use a distribuição manual')
    if (!previa?.totalPublico) return setErro('Nenhum cliente atende aos filtros escolhidos')
    setSalvando(true)
    try {
      const modelo = modelos.find((m) => String(m.id) === modeloId)
      const r = await axios.post('/api/crm/campanhas', {
        codigoFilial,
        nome: nome.trim(),
        descricao: descricao.trim() || null,
        canal,
        modeloId: modelo && typeof modelo.id === 'number' ? modelo.id : null,
        modeloTexto: modelo?.texto ?? null,
        dataInicio: dataInicio || null,
        dataFim: dataFim || null,
        filtros,
        distribuicao: { ...distribuicaoEnvio, seed: sementeRef.current },
      })
      onCriada(r.data.id)
    } catch (e: any) {
      setErro(e?.response?.data?.error ?? 'Não foi possível criar a campanha')
    } finally {
      setSalvando(false)
    }
  }

  const maxQtd = Math.max(1, ...(previa?.vendedores.map((v) => v.quantidade) ?? [1]))

  return (
    <div className="grid grid-cols-1 xl:grid-cols-[1fr_380px] gap-4 items-start">
      <div className="flex flex-col gap-4">
        {/* 1. Identificação */}
        <Card padding="sm">
          <SectionTitle label="1. Campanha" />
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <div>
              <label className={labelCls}>Loja</label>
              <select className={inputCls} value={codigoFilial} onChange={(e) => setCodigoFilial(e.target.value)}>
                {lojas.map((l) => <option key={l.cod} value={l.cod}>{l.nome}</option>)}
              </select>
            </div>
            <div>
              <label className={labelCls}>Nome</label>
              <input className={inputCls} value={nome} onChange={(e) => { setNome(e.target.value); setNomeEditado(true) }} />
            </div>
            <div>
              <label className={labelCls}>Canal principal</label>
              <select className={inputCls} value={canal} onChange={(e) => setCanal(e.target.value)}>
                <option value="whatsapp">WhatsApp</option>
                <option value="email">E-mail</option>
                <option value="telefone">Ligação</option>
              </select>
            </div>
            <div>
              <label className={labelCls}>Mensagem padrão</label>
              <select className={inputCls} value={modeloId} onChange={(e) => setModeloId(e.target.value)}>
                <option value="">Sem mensagem pronta</option>
                {modelos.map((m) => <option key={String(m.id)} value={String(m.id)}>{m.emoji ?? '💬'} {m.nome}</option>)}
              </select>
            </div>
            <div>
              <label className={labelCls}>Início (opcional)</label>
              <input type="date" className={inputCls} value={dataInicio} onChange={(e) => setDataInicio(e.target.value)} />
            </div>
            <div>
              <label className={labelCls}>Prazo final (opcional)</label>
              <input type="date" className={inputCls} value={dataFim} min={dataInicio || undefined} onChange={(e) => setDataFim(e.target.value)} />
            </div>
            <div className="md:col-span-2">
              <label className={labelCls}>Observações para a equipe (opcional)</label>
              <input className={inputCls} value={descricao} onChange={(e) => setDescricao(e.target.value)} placeholder="Ex.: oferecer 15% e brinde para quem vier até sexta" />
            </div>
          </div>
        </Card>

        {/* 2. Público */}
        <Card padding="sm">
          <SectionTitle label="2. Quem será contatado" />
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-2 mb-4">
            {SEGMENTOS.map((s) => {
              const Icon = s.icon
              const ativo = filtros.segmento === s.id
              return (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => setF({ segmento: s.id })}
                  className={cn(
                    'flex flex-col items-start gap-1.5 p-3 rounded-[12px] border text-left transition-all',
                    ativo ? 'bg-[var(--acc-pale)] border-[var(--acc-border)]' : 'bg-[var(--surface)] border-[var(--border)] hover:border-[var(--acc-border)]'
                  )}
                >
                  <Icon className={cn('w-4 h-4', ativo ? 'text-[var(--acc)]' : 'text-[var(--ink-ghost)]')} />
                  <div className={cn('text-[13px] font-medium', ativo ? 'text-[var(--acc)]' : 'text-[var(--ink)]')}>{s.titulo}</div>
                  <div className="text-[11px] text-[var(--ink-ghost)] leading-snug">{s.desc}</div>
                </button>
              )
            })}
          </div>

          <div className="grid grid-cols-2 md:grid-cols-3 gap-3">
            {filtros.segmento === 'aniversariantes' && (
              <div>
                <label className={labelCls}>Aniversário</label>
                <select className={inputCls} value={filtros.aniversarioJanela} onChange={(e) => setF({ aniversarioJanela: e.target.value as CrmFiltros['aniversarioJanela'] })}>
                  <option value="hoje">Hoje</option>
                  <option value="semana">Próximos 7 dias</option>
                  <option value="mes">Neste mês</option>
                  <option value="proximo_mes">No próximo mês</option>
                </select>
              </div>
            )}
            <div>
              <label className={labelCls}>Dias sem comprar — mínimo</label>
              <input className={inputCls} inputMode="numeric" placeholder="Qualquer" value={filtros.diasMin ?? ''} onChange={(e) => setF({ diasMin: numOuNull(e.target.value) })} />
            </div>
            <div>
              <label className={labelCls}>Dias sem comprar — máximo</label>
              <input className={inputCls} inputMode="numeric" placeholder="Qualquer" value={filtros.diasMax ?? ''} onChange={(e) => setF({ diasMax: numOuNull(e.target.value) })} />
            </div>
            <div>
              <label className={labelCls}>Gasto mínimo no ano (R$)</label>
              <input className={inputCls} inputMode="decimal" placeholder="Qualquer" value={filtros.valorMin ?? ''} onChange={(e) => setF({ valorMin: numOuNull(e.target.value) })} />
            </div>
            <div>
              <label className={labelCls}>Mínimo de compras no ano</label>
              <input className={inputCls} inputMode="numeric" placeholder="Qualquer" value={filtros.comprasMin ?? ''} onChange={(e) => setF({ comprasMin: numOuNull(e.target.value) })} />
            </div>
            <div>
              <label className={labelCls}>Precisa ter</label>
              <select className={inputCls} value={filtros.contato} onChange={(e) => setF({ contato: e.target.value as CrmFiltros['contato'] })}>
                <option value="qualquer">Telefone ou e-mail (qualquer)</option>
                <option value="telefone">Telefone / WhatsApp</option>
                <option value="email">E-mail</option>
              </select>
            </div>
          </div>

          <div className="mt-4 flex flex-col gap-2 text-[13px] text-[var(--ink-muted)]">
            <label className="inline-flex items-center gap-2">
              Ignorar quem já foi contatado nos últimos
              <input
                className="w-16 h-8 px-2 text-center bg-[var(--surface)] border border-[var(--border)] rounded-lg"
                inputMode="numeric"
                value={filtros.excluirContatadosDias}
                onChange={(e) => setF({ excluirContatadosDias: Math.min(365, Math.max(0, Number(e.target.value.replace(/\D/g, '')) || 0)) })}
              />
              dias <span className="text-[11px] text-[var(--ink-ghost)]">(0 = não ignorar)</span>
            </label>
            <label className="inline-flex items-center gap-2 cursor-pointer">
              <input type="checkbox" className="accent-[var(--acc)]" checked={filtros.excluirEmOutrasCampanhas} onChange={(e) => setF({ excluirEmOutrasCampanhas: e.target.checked })} />
              Não incluir quem ainda está pendente em outra campanha ativa desta loja
            </label>
          </div>
        </Card>

        {/* 3. Distribuição */}
        <Card padding="sm">
          <SectionTitle label="3. Como dividir entre os vendedores" />
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-2 mb-4">
            {MODOS.map((m) => {
              const Icon = m.icon
              const ativo = dist.modo === m.id
              return (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => setD({ modo: m.id })}
                  className={cn(
                    'flex flex-col items-start gap-1.5 p-3 rounded-[12px] border text-left transition-all',
                    ativo ? 'bg-[var(--acc-pale)] border-[var(--acc-border)]' : 'bg-[var(--surface)] border-[var(--border)] hover:border-[var(--acc-border)]'
                  )}
                >
                  <Icon className={cn('w-4 h-4', ativo ? 'text-[var(--acc)]' : 'text-[var(--ink-ghost)]')} />
                  <div className={cn('text-[13px] font-medium', ativo ? 'text-[var(--acc)]' : 'text-[var(--ink)]')}>{m.titulo}</div>
                  <div className="text-[11px] text-[var(--ink-ghost)] leading-snug">{m.desc}</div>
                </button>
              )
            })}
          </div>

          <div className="grid grid-cols-2 md:grid-cols-3 gap-3 mb-4">
            <div>
              <label className={labelCls}>Quem entra primeiro na fila</label>
              <div className="flex gap-1.5">
                <select className={inputCls} value={dist.prioridade} onChange={(e) => setD({ prioridade: e.target.value as CrmDistribuicao['prioridade'] })}>
                  {PRIORIDADES.map((p) => <option key={p.id} value={p.id}>{p.label}</option>)}
                </select>
                {dist.prioridade === 'aleatorio' && (
                  <button type="button" title="Sortear de novo" onClick={() => { sementeRef.current = Math.floor(Math.random() * 2147483000) + 1; setSorteios((n) => n + 1) }} className="h-10 w-10 shrink-0 inline-flex items-center justify-center rounded-[10px] border border-[var(--border)] text-[var(--ink-faint)] hover:text-[var(--acc)] hover:border-[var(--acc-border)]">
                    <RefreshCw className="w-4 h-4" />
                  </button>
                )}
              </div>
            </div>
            <div>
              <label className={labelCls}>Limite total de clientes</label>
              <input className={inputCls} inputMode="numeric" placeholder="Todos" value={dist.limiteTotal ?? ''} onChange={(e) => setD({ limiteTotal: numOuNull(e.target.value) })} />
            </div>
            <div>
              <label className={labelCls}>Limite por vendedor</label>
              <input className={inputCls} inputMode="numeric" placeholder="Sem limite" value={dist.limitePorVendedor ?? ''} onChange={(e) => setD({ limitePorVendedor: numOuNull(e.target.value) })} />
            </div>
          </div>

          {manual ? (
            <div className="text-[12px] text-[var(--ink-ghost)] bg-[var(--bg-subtle)] rounded-lg px-3 py-2.5">
              No modo manual a campanha é criada sem responsáveis. Depois você seleciona os clientes e escolhe o vendedor de cada um.
            </div>
          ) : carregandoEquipe ? (
            <div className="text-[12px] text-[var(--ink-ghost)] py-3 flex items-center gap-2"><Loader2 className="w-3.5 h-3.5 animate-spin" /> Carregando equipe…</div>
          ) : equipe.length === 0 ? (
            <div className="text-[12px] text-[var(--warn)] bg-[var(--warn-bg)] rounded-lg px-3 py-2.5">
              Nenhum vendedor ativo encontrado em {nomeLoja}. Use a distribuição manual.
            </div>
          ) : (
            <div className="border border-[var(--border)] rounded-[12px] overflow-hidden">
              <div className="flex items-center justify-between px-3 py-2 bg-[var(--bg-subtle)] text-[12px] text-[var(--ink-faint)]">
                <span>{marcados.length} de {equipe.length} vendedores participam</span>
                <span className="flex gap-3">
                  <button type="button" className="text-[var(--acc)] hover:underline" onClick={() => setEscolhidos(Object.fromEntries(equipe.map((v) => [v.codigo, escolhidos[v.codigo] ?? { peso: 1, limite: null }])))}>Marcar todos</button>
                  <button type="button" className="text-[var(--ink-faint)] hover:underline" onClick={() => setEscolhidos({})}>Limpar</button>
                </span>
              </div>
              <div className="max-h-[260px] overflow-y-auto divide-y divide-[var(--border)]">
                {equipe.map((v) => {
                  const sel = escolhidos[v.codigo]
                  return (
                    <div key={v.codigo} className={cn('flex items-center gap-3 px-3 py-2', !sel && 'opacity-60')}>
                      <input
                        type="checkbox"
                        className="accent-[var(--acc)] w-4 h-4"
                        checked={!!sel}
                        onChange={(e) =>
                          setEscolhidos((atual) => {
                            const novo = { ...atual }
                            if (e.target.checked) novo[v.codigo] = { peso: 1, limite: null }
                            else delete novo[v.codigo]
                            return novo
                          })
                        }
                      />
                      <div className="flex-1 min-w-0">
                        <div className="text-[13px] font-medium text-[var(--ink)] truncate">{upperNome(v.apelido || v.nome)}</div>
                        {v.cargo && <div className="text-[11px] text-[var(--ink-ghost)] truncate">{v.cargo}</div>}
                      </div>
                      {sel && dist.modo === 'ponderado' && (
                        <label className="text-[11px] text-[var(--ink-ghost)] flex items-center gap-1">
                          Peso
                          <input
                            className="w-14 h-8 px-2 text-center bg-[var(--surface)] border border-[var(--border)] rounded-lg text-[13px]"
                            inputMode="decimal"
                            value={sel.peso}
                            onChange={(e) => setEscolhidos((a) => ({ ...a, [v.codigo]: { ...a[v.codigo], peso: Math.max(0.1, Number(e.target.value.replace(',', '.')) || 1) } }))}
                          />
                        </label>
                      )}
                      {sel && (
                        <label className="text-[11px] text-[var(--ink-ghost)] flex items-center gap-1">
                          Máx.
                          <input
                            className="w-16 h-8 px-2 text-center bg-[var(--surface)] border border-[var(--border)] rounded-lg text-[13px]"
                            inputMode="numeric"
                            placeholder="—"
                            value={sel.limite ?? ''}
                            onChange={(e) => setEscolhidos((a) => ({ ...a, [v.codigo]: { ...a[v.codigo], limite: numOuNull(e.target.value) } }))}
                          />
                        </label>
                      )}
                    </div>
                  )
                })}
              </div>
            </div>
          )}
        </Card>
      </div>

      {/* Prévia */}
      <div className="xl:sticky xl:top-4 flex flex-col gap-4">
        <Card padding="sm">
          <SectionTitle
            label="Prévia da divisão"
            action={calculando ? <Loader2 className="w-4 h-4 animate-spin text-[var(--acc)]" /> : undefined}
          />

          {erroPrevia && <div className="text-[12px] text-[var(--danger)] mb-2">{erroPrevia}</div>}

          {!previa ? (
            <div className="py-8 text-center text-[13px] text-[var(--ink-ghost)]">Calculando…</div>
          ) : (
            <div className={cn('flex flex-col gap-3 transition-opacity', calculando && 'opacity-60')}>
              <div className="flex items-end gap-2">
                <div className="text-[28px] leading-none font-semibold text-[var(--ink)]">{fmt.number(previa.totalPublico)}</div>
                <div className="text-[12px] text-[var(--ink-ghost)] pb-0.5">
                  clientes · {SEGMENTO_ROTULO[filtros.segmento]}
                  <br />de {fmt.number(previa.totalCarteira)} na carteira de {nomeLoja}
                </div>
              </div>

              {previa.totalPublico === 0 && (
                <div className="text-[12px] text-[var(--warn)] bg-[var(--warn-bg)] rounded-lg px-3 py-2 flex gap-2">
                  <AlertTriangle className="w-4 h-4 shrink-0 mt-px" />
                  Nenhum cliente atende aos filtros. Tente ampliar o período ou reduzir as exigências.
                </div>
              )}

              {previa.vendedores.length > 0 && (
                <div className="flex flex-col gap-1.5">
                  {previa.vendedores.map((v) => (
                    <div key={v.codigo}>
                      <div className="flex justify-between text-[12px]">
                        <span className="text-[var(--ink-muted)] truncate">{upperNome(v.nome)}</span>
                        <span className="font-medium text-[var(--ink)]">{v.quantidade}</span>
                      </div>
                      <div className="h-1.5 rounded-full bg-[var(--bg-subtle)] overflow-hidden">
                        <div className="h-full rounded-full bg-[var(--acc)]" style={{ width: `${(v.quantidade / maxQtd) * 100}%` }} />
                      </div>
                    </div>
                  ))}
                </div>
              )}

              {previa.semVendedor > 0 && (
                <div className="text-[12px] text-[var(--ink-faint)] bg-[var(--bg-subtle)] rounded-lg px-3 py-2">
                  {previa.semVendedor} cliente{previa.semVendedor > 1 ? 's' : ''} ficará{previa.semVendedor > 1 ? 'ão' : ''} sem responsável
                  {manual ? ' (modo manual)' : ' (limites atingidos)'}.
                </div>
              )}

              {previa.amostra.length > 0 && (
                <details className="group">
                  <summary className="text-[12px] text-[var(--acc)] cursor-pointer select-none">Ver clientes e responsáveis</summary>
                  <div className="mt-2 max-h-[280px] overflow-y-auto border border-[var(--border)] rounded-lg divide-y divide-[var(--border)]">
                    {previa.amostra.map((a) => (
                      <div key={a.codigoCliente} className="px-2.5 py-1.5 text-[12px] flex items-center gap-2">
                        <span className="w-5 text-[var(--ink-ghost)] text-right">{a.prioridade}</span>
                        <span className="flex-1 min-w-0">
                          <span className="block truncate text-[var(--ink)]">{upperNome(a.nome)}</span>
                          <span className="block truncate text-[11px] text-[var(--ink-ghost)]">{a.motivo}</span>
                        </span>
                        <span className="text-[11px] text-[var(--acc)] shrink-0 max-w-[90px] truncate">
                          {a.codigoVendedor ? nomePorCodigo.get(a.codigoVendedor) ?? a.codigoVendedor : '—'}
                        </span>
                      </div>
                    ))}
                    {previa.truncado && <div className="px-2.5 py-1.5 text-[11px] text-[var(--ink-ghost)]">Mostrando os primeiros {previa.amostra.length}…</div>}
                  </div>
                </details>
              )}
            </div>
          )}
        </Card>

        {erro && <div className="text-[13px] text-[var(--danger)] bg-[var(--danger-bg)] rounded-lg px-3 py-2">{erro}</div>}

        <div className="flex gap-2">
          <Button variant="secondary" onClick={onCancelar} className="flex-1">Cancelar</Button>
          <Button onClick={criar} loading={salvando} disabled={calculando || !previa?.totalPublico} className="flex-[2]">
            <Rocket className="w-4 h-4" /> Criar e distribuir
          </Button>
        </div>
      </div>
    </div>
  )
}
