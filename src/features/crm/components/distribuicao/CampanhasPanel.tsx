import { useMemo, useState } from 'react'
import axios from 'axios'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import {
  ArrowLeft, Archive, Download, Lock, Play, RefreshCw, Shuffle, UserPlus, Megaphone, Save, Trash2,
} from 'lucide-react'
import { Button, Card, SectionTitle, Spinner } from '@/components/ui'
import { cn, fmt, upperNome } from '@/lib/utils'
import {
  SEGMENTO_ROTULO, STATUS_ROTULO,
  type CrmAtribuicao, type CrmCampanha, type CrmDistribuicao, type CrmStatusAtribuicao, type CrmVendedor,
} from '@/lib/queries/crm'
import { CHIPS_VARIAVEIS, baixarCsv, formatarTelefone } from '../../lib/mensagem'

type Loja = { cod: string; nome: string }

type Props = {
  lojas: Loja[]
  filiais: string[]
  onNova: () => void
}

const selectCls =
  'h-9 pl-3 pr-8 bg-[var(--surface)] border border-[var(--border)] rounded-[10px] text-[13px] text-[var(--ink)] focus:outline-none focus:border-[var(--acc)]'

function Progresso({ c }: { c: CrmCampanha }) {
  const pct = c.total ? Math.round((c.tratados / c.total) * 100) : 0
  return (
    <div>
      <div className="flex justify-between text-[11px] text-[var(--ink-ghost)] mb-1">
        <span>{c.tratados} de {c.total} tratados</span>
        <span className="font-medium text-[var(--acc)]">{pct}%</span>
      </div>
      <div className="h-1.5 rounded-full bg-[var(--bg-subtle)] overflow-hidden">
        <div className="h-full bg-[var(--acc)] rounded-full" style={{ width: `${pct}%` }} />
      </div>
    </div>
  )
}

function fmtData(iso?: string | null) {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(iso ?? '')
  return m ? `${m[3]}/${m[2]}/${m[1]}` : ''
}

export function CampanhasPanel({ lojas, filiais, onNova }: Props) {
  const [aberta, setAberta] = useState<number | null>(null)
  const [mostrarEncerradas, setMostrarEncerradas] = useState(true)
  const filiaisKey = filiais.join(',')

  const { data, isLoading } = useQuery({
    queryKey: ['crm-campanhas', filiaisKey],
    queryFn: async () => (await axios.get('/api/crm/campanhas', { params: { filiais: filiaisKey } })).data.data as CrmCampanha[],
    enabled: filiais.length > 0,
    staleTime: 30_000,
  })

  const nomeLoja = (cod: string) => lojas.find((l) => l.cod === cod)?.nome ?? cod

  if (aberta != null) {
    return <CampanhaDetalhe id={aberta} filiais={filiais} nomeLoja={nomeLoja} onVoltar={() => setAberta(null)} />
  }

  if (isLoading) return <div className="py-16 flex justify-center"><Spinner /></div>

  const lista = (data ?? []).filter((c) => mostrarEncerradas || c.status === 'ativa')

  if (!(data ?? []).length) {
    return (
      <Card padding="md">
        <div className="flex flex-col items-center gap-3 py-12 text-center">
          <Megaphone className="w-9 h-9 text-[var(--ink-ghost)]" />
          <div className="text-[15px] font-medium text-[var(--ink)]">Nenhuma campanha ainda</div>
          <div className="text-[13px] text-[var(--ink-ghost)] max-w-md">
            Escolha um público (aniversariantes, inativos, VIP...) e o sistema divide os clientes entre os vendedores, sem repetir contatos.
          </div>
          <Button onClick={onNova}><Play className="w-4 h-4" /> Criar primeira campanha</Button>
        </div>
      </Card>
    )
  }

  return (
    <div className="flex flex-col gap-3">
      <div className="flex items-center justify-between">
        <label className="inline-flex items-center gap-2 text-[13px] text-[var(--ink-muted)] cursor-pointer">
          <input type="checkbox" className="accent-[var(--acc)]" checked={mostrarEncerradas} onChange={(e) => setMostrarEncerradas(e.target.checked)} />
          Mostrar encerradas
        </label>
        <Button size="sm" onClick={onNova}><Play className="w-3.5 h-3.5" /> Nova campanha</Button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
        {lista.map((c) => (
          <button
            key={c.id}
            type="button"
            onClick={() => setAberta(c.id)}
            className="text-left bg-[var(--surface)] border border-[var(--border)] rounded-[14px] p-4 hover:border-[var(--acc-border)] transition-colors shadow-[var(--shadow-card)]"
          >
            <div className="flex items-start gap-2 mb-2">
              <div className="flex-1 min-w-0">
                <div className="text-[14px] font-semibold text-[var(--ink)] truncate">{c.nome}</div>
                <div className="text-[12px] text-[var(--ink-ghost)] truncate">
                  {SEGMENTO_ROTULO[c.segmento] ?? c.segmento} · {nomeLoja(c.codigoFilial)}
                  {c.dataFim && ` · até ${fmtData(c.dataFim)}`}
                </div>
              </div>
              <span className={cn('text-[11px] px-2 py-0.5 rounded-full font-medium shrink-0', c.status === 'ativa' ? 'bg-[var(--success-bg)] text-[var(--success)]' : 'bg-[var(--bg-subtle)] text-[var(--ink-ghost)]')}>
                {c.status === 'ativa' ? 'Ativa' : 'Encerrada'}
              </span>
            </div>
            <Progresso c={c} />
            <div className="flex gap-4 mt-3 text-[12px] text-[var(--ink-ghost)]">
              <span><b className="text-[var(--ink)]">{c.pendentes}</b> pendentes</span>
              <span><b className="text-[var(--ink)]">{c.respondeu}</b> responderam</span>
              <span><b className="text-[var(--success)]">{c.comprou}</b> compraram</span>
              {c.semVendedor > 0 && <span className="text-[var(--warn)]"><b>{c.semVendedor}</b> sem responsável</span>}
            </div>
          </button>
        ))}
      </div>
    </div>
  )
}

// ── Detalhe ─────────────────────────────────────────────────────────

type Detalhe = { campanha: CrmCampanha; atribuicoes: CrmAtribuicao[]; vendedores: CrmVendedor[] }

function CampanhaDetalhe({ id, filiais, nomeLoja, onVoltar }: {
  id: number
  filiais: string[]
  nomeLoja: (c: string) => string
  onVoltar: () => void
}) {
  const qc = useQueryClient()
  const filiaisKey = filiais.join(',')
  const [filtroVendedor, setFiltroVendedor] = useState('')
  const [filtroStatus, setFiltroStatus] = useState('')
  const [busca, setBusca] = useState('')
  const [marcados, setMarcados] = useState<Set<number>>(new Set())
  const [destino, setDestino] = useState('')
  const [msg, setMsg] = useState<string | null>(null)
  const [editandoTexto, setEditandoTexto] = useState(false)
  const [texto, setTexto] = useState('')
  const [modoRedist, setModoRedist] = useState<CrmDistribuicao['modo']>('igual')

  const { data, isLoading } = useQuery({
    queryKey: ['crm-campanha', id, filiaisKey],
    queryFn: async () => (await axios.get('/api/crm/campanhas', { params: { id, filiais: filiaisKey } })).data as Detalhe,
    staleTime: 15_000,
  })

  const refresh = () => {
    qc.invalidateQueries({ queryKey: ['crm-campanha', id] })
    qc.invalidateQueries({ queryKey: ['crm-campanhas'] })
    qc.invalidateQueries({ queryKey: ['crm-fila'] })
  }
  const aviso = (t: string) => { setMsg(t); setTimeout(() => setMsg(null), 4000) }

  const acaoCampanha = useMutation({
    mutationFn: (corpo: Record<string, unknown>) => axios.put('/api/crm/campanhas', { id, codigoFilial: data?.campanha.codigoFilial, ...corpo }),
    onSuccess: (r) => {
      refresh()
      const d = r.data
      if (d.movidos != null) aviso(`${d.movidos} contato(s) redistribuído(s)`)
      else if (d.adicionados != null) aviso(d.adicionados ? `${d.adicionados} novo(s) cliente(s) incluído(s)` : 'Nenhum cliente novo para incluir')
      else aviso('Salvo')
    },
    onError: (e: any) => aviso(e?.response?.data?.error ?? 'Não foi possível concluir'),
  })

  const arquivar = useMutation({
    mutationFn: () => axios.delete('/api/crm/campanhas', { data: { id, codigoFilial: data?.campanha.codigoFilial } }),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['crm-campanhas'] }); qc.invalidateQueries({ queryKey: ['crm-fila'] }); onVoltar() },
  })

  const reatribuir = useMutation({
    mutationFn: (p: { ids: number[]; codigoVendedor: string | null }) =>
      axios.patch('/api/crm/atribuicoes', { acao: 'reatribuir', codigoFilial: data?.campanha.codigoFilial, ...p }),
    onSuccess: (r) => { setMarcados(new Set()); refresh(); aviso(`${r.data.atualizados} cliente(s) transferido(s)`) },
    onError: (e: any) => aviso(e?.response?.data?.error ?? 'Não foi possível transferir'),
  })

  const nomeVend = useMemo(() => new Map((data?.vendedores ?? []).map((v) => [v.codigo, v.apelido || v.nome])), [data])

  const atribuicoes = useMemo(() => data?.atribuicoes ?? [], [data])
  const porVendedor = useMemo(() => {
    const m = new Map<string, { total: number; tratados: number; comprou: number }>()
    atribuicoes.forEach((a) => {
      const k = a.codigoVendedor ?? ''
      const x = m.get(k) ?? { total: 0, tratados: 0, comprou: 0 }
      x.total++
      if (a.status !== 'pendente') x.tratados++
      if (a.status === 'comprou') x.comprou++
      m.set(k, x)
    })
    return [...m.entries()].sort((a, b) => b[1].total - a[1].total)
  }, [atribuicoes])

  const visiveis = atribuicoes.filter((a) => {
    if (filtroVendedor === '__sem' ? a.codigoVendedor : filtroVendedor && a.codigoVendedor !== filtroVendedor) return false
    if (filtroStatus && a.status !== filtroStatus) return false
    if (busca && !(a.dados.nome ?? '').toLowerCase().includes(busca.toLowerCase())) return false
    return true
  })

  if (isLoading || !data) return <div className="py-16 flex justify-center"><Spinner /></div>
  const c = data.campanha
  const ativa = c.status === 'ativa'

  const toggle = (i: number) =>
    setMarcados((s) => { const n = new Set(s); if (n.has(i)) n.delete(i); else n.add(i); return n })
  const todosMarcados = visiveis.length > 0 && visiveis.every((a) => marcados.has(a.id))

  const exportar = () =>
    baixarCsv(
      `campanha-${c.nome.replace(/[^\w]+/g, '-').toLowerCase()}.csv`,
      ['Cliente', 'Telefone', 'E-mail', 'Vendedor', 'Status', 'Motivo', 'Dias sem comprar', 'Total gasto', 'Observação'],
      visiveis.map((a) => [
        a.dados.nome, formatarTelefone(a.dados.ddd, a.dados.celular), a.dados.email,
        a.codigoVendedor ? nomeVend.get(a.codigoVendedor) ?? a.codigoVendedor : '',
        STATUS_ROTULO[a.status], a.motivo, a.dados.diasSemCompra, a.dados.totalGasto, a.observacao,
      ])
    )

  const confirmar = (m: string) => window.confirm(m)

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center gap-2">
        <button type="button" onClick={onVoltar} className="inline-flex items-center gap-1.5 text-[13px] text-[var(--ink-faint)] hover:text-[var(--acc)]">
          <ArrowLeft className="w-4 h-4" /> Campanhas
        </button>
        <div className="flex-1" />
        <Button size="sm" variant="secondary" onClick={exportar}><Download className="w-3.5 h-3.5" /> Exportar</Button>
        {ativa ? (
          <>
            <Button size="sm" variant="secondary" loading={acaoCampanha.isPending} onClick={() => acaoCampanha.mutate({ acao: 'atualizar_publico' })}>
              <UserPlus className="w-3.5 h-3.5" /> Incluir novos clientes
            </Button>
            <Button size="sm" variant="secondary" onClick={() => confirmar('Encerrar a campanha? Os contatos pendentes saem da fila dos vendedores.') && acaoCampanha.mutate({ acao: 'encerrar' })}>
              <Lock className="w-3.5 h-3.5" /> Encerrar
            </Button>
          </>
        ) : (
          <Button size="sm" variant="secondary" onClick={() => acaoCampanha.mutate({ acao: 'reabrir' })}>
            <RefreshCw className="w-3.5 h-3.5" /> Reabrir
          </Button>
        )}
        <Button size="sm" variant="ghost" onClick={() => confirmar('Arquivar esta campanha? Ela some da lista, mas o histórico de contatos é mantido.') && arquivar.mutate()}>
          <Archive className="w-3.5 h-3.5" />
        </Button>
      </div>

      {msg && <div className="text-[13px] text-[var(--acc)] bg-[var(--acc-pale)] rounded-lg px-3 py-2">{msg}</div>}

      <Card padding="sm">
        <div className="flex items-start gap-3 mb-3">
          <div className="flex-1 min-w-0">
            <h2 className="text-[16px] font-semibold text-[var(--ink)]">{c.nome}</h2>
            <div className="text-[12px] text-[var(--ink-ghost)]">
              {SEGMENTO_ROTULO[c.segmento] ?? c.segmento} · {nomeLoja(c.codigoFilial)} · criada em {fmtData(c.criadoEm)}
              {c.dataFim && ` · prazo ${fmtData(c.dataFim)}`}
            </div>
            {c.descricao && <div className="text-[13px] text-[var(--ink-muted)] mt-1">{c.descricao}</div>}
          </div>
          <span className={cn('text-[11px] px-2 py-0.5 rounded-full font-medium', ativa ? 'bg-[var(--success-bg)] text-[var(--success)]' : 'bg-[var(--bg-subtle)] text-[var(--ink-ghost)]')}>
            {ativa ? 'Ativa' : 'Encerrada'}
          </span>
        </div>
        <Progresso c={c} />
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mt-4 text-center">
          {[
            ['Clientes', c.total, 'text-[var(--ink)]'],
            ['Pendentes', c.pendentes, 'text-[var(--warn)]'],
            ['Responderam', c.respondeu, 'text-[var(--acc)]'],
            ['Compraram', c.comprou, 'text-[var(--success)]'],
          ].map(([r, v, cor]) => (
            <div key={r as string} className="bg-[var(--bg-subtle)] rounded-xl py-2.5">
              <div className={cn('text-[20px] font-semibold', cor as string)}>{fmt.number(v as number)}</div>
              <div className="text-[11px] text-[var(--ink-ghost)]">{r}</div>
            </div>
          ))}
        </div>
      </Card>

      <Card padding="sm">
        <SectionTitle label="Por vendedor" />
        <div className="grid grid-cols-1 md:grid-cols-2 gap-x-6 gap-y-3">
          {porVendedor.map(([cod, v]) => {
            const pct = v.total ? Math.round((v.tratados / v.total) * 100) : 0
            return (
              <button
                key={cod || 'sem'}
                type="button"
                onClick={() => setFiltroVendedor(filtroVendedor === (cod || '__sem') ? '' : cod || '__sem')}
                className={cn('text-left rounded-lg p-2 -m-2 transition-colors', filtroVendedor === (cod || '__sem') ? 'bg-[var(--acc-pale)]' : 'hover:bg-[var(--bg-subtle)]')}
              >
                <div className="flex justify-between text-[13px]">
                  <span className="font-medium text-[var(--ink)] truncate">{cod ? upperNome(nomeVend.get(cod) ?? cod) : 'SEM RESPONSÁVEL'}</span>
                  <span className="text-[var(--ink-ghost)]">{v.tratados}/{v.total}{v.comprou > 0 && ` · ${v.comprou} compra(s)`}</span>
                </div>
                <div className="h-1.5 mt-1 rounded-full bg-[var(--bg-subtle)] overflow-hidden">
                  <div className={cn('h-full rounded-full', cod ? 'bg-[var(--acc)]' : 'bg-[var(--warn)]')} style={{ width: `${pct}%` }} />
                </div>
              </button>
            )
          })}
        </div>

        {ativa && c.pendentes > 0 && (
          <div className="mt-4 pt-3 border-t border-[var(--border)] flex flex-wrap items-center gap-2 text-[13px] text-[var(--ink-muted)]">
            <Shuffle className="w-4 h-4 text-[var(--ink-ghost)]" />
            Redistribuir os {c.pendentes} pendentes entre a equipe:
            <select className={selectCls} value={modoRedist} onChange={(e) => setModoRedist(e.target.value as CrmDistribuicao['modo'])}>
              <option value="igual">Igualmente</option>
              <option value="ponderado">Mantendo os pesos da campanha</option>
              <option value="afinidade">Por afinidade</option>
            </select>
            <Button
              size="sm"
              variant="secondary"
              loading={acaoCampanha.isPending}
              onClick={() =>
                confirmar('Redistribuir apenas os contatos ainda pendentes? Quem já foi contatado não muda de responsável.') &&
                acaoCampanha.mutate({ acao: 'redistribuir', distribuicao: { ...c.distribuicao, modo: modoRedist } })
              }
            >
              Redistribuir
            </Button>
          </div>
        )}
      </Card>

      <Card padding="sm">
        <SectionTitle label="Mensagem da campanha" />
        {editandoTexto ? (
          <div className="flex flex-col gap-2">
            <textarea
              className="w-full min-h-[120px] p-3 bg-[var(--surface)] border border-[var(--border)] rounded-[10px] text-[13px] focus:outline-none focus:border-[var(--acc)]"
              value={texto}
              onChange={(e) => setTexto(e.target.value)}
            />
            <div className="flex flex-wrap gap-1">
              {CHIPS_VARIAVEIS.map((v) => (
                <button key={v.chave} type="button" title={v.rotulo} onClick={() => setTexto((t) => `${t}${v.chave}`)} className="text-[11px] px-2 py-0.5 rounded-full bg-[var(--bg-subtle)] text-[var(--ink-muted)] hover:bg-[var(--acc-pale)] hover:text-[var(--acc)]">
                  {v.chave}
                </button>
              ))}
            </div>
            <div className="flex gap-2 justify-end">
              <Button size="sm" variant="ghost" onClick={() => setEditandoTexto(false)}>Cancelar</Button>
              <Button size="sm" loading={acaoCampanha.isPending} onClick={() => acaoCampanha.mutate({ acao: 'editar', modeloTexto: texto }, { onSuccess: () => setEditandoTexto(false) })}>
                <Save className="w-3.5 h-3.5" /> Salvar
              </Button>
            </div>
          </div>
        ) : (
          <div className="flex items-start gap-3">
            <div className="flex-1 text-[13px] text-[var(--ink-muted)] whitespace-pre-wrap bg-[var(--bg-subtle)] rounded-lg px-3 py-2.5">
              {c.modeloTexto || 'Sem mensagem pronta — os vendedores abrem a conversa em branco.'}
            </div>
            <Button size="sm" variant="secondary" onClick={() => { setTexto(c.modeloTexto ?? ''); setEditandoTexto(true) }}>Editar</Button>
          </div>
        )}
      </Card>

      <Card padding="none" className="overflow-hidden">
        <div className="p-3 flex flex-wrap items-center gap-2 border-b border-[var(--border)]">
          <input
            className="h-9 px-3 w-[200px] bg-[var(--surface)] border border-[var(--border)] rounded-[10px] text-[13px] focus:outline-none focus:border-[var(--acc)]"
            placeholder="Buscar cliente…"
            value={busca}
            onChange={(e) => setBusca(e.target.value)}
          />
          <select className={selectCls} value={filtroVendedor} onChange={(e) => setFiltroVendedor(e.target.value)}>
            <option value="">Todos os vendedores</option>
            <option value="__sem">Sem responsável</option>
            {data.vendedores.map((v) => <option key={v.codigo} value={v.codigo}>{v.apelido || v.nome}</option>)}
          </select>
          <select className={selectCls} value={filtroStatus} onChange={(e) => setFiltroStatus(e.target.value)}>
            <option value="">Todos os status</option>
            {(Object.keys(STATUS_ROTULO) as CrmStatusAtribuicao[]).map((s) => <option key={s} value={s}>{STATUS_ROTULO[s]}</option>)}
          </select>
          <span className="text-[12px] text-[var(--ink-ghost)] ml-auto">{visiveis.length} cliente(s)</span>
        </div>

        {marcados.size > 0 && (
          <div className="px-3 py-2 bg-[var(--acc-pale)] flex flex-wrap items-center gap-2 text-[13px]">
            <b className="text-[var(--acc)]">{marcados.size} selecionado(s)</b>
            <span className="text-[var(--ink-muted)]">Transferir para</span>
            <select className={selectCls} value={destino} onChange={(e) => setDestino(e.target.value)}>
              <option value="">Escolha…</option>
              <option value="__nenhum">Sem responsável</option>
              {data.vendedores.map((v) => <option key={v.codigo} value={v.codigo}>{v.apelido || v.nome}</option>)}
            </select>
            <Button
              size="sm"
              disabled={!destino}
              loading={reatribuir.isPending}
              onClick={() => reatribuir.mutate({ ids: [...marcados], codigoVendedor: destino === '__nenhum' ? null : destino })}
            >
              Transferir
            </Button>
            <button type="button" className="text-[12px] text-[var(--ink-faint)] hover:underline ml-auto" onClick={() => setMarcados(new Set())}>
              <Trash2 className="w-3 h-3 inline mr-1" />Limpar seleção
            </button>
          </div>
        )}

        <div className="overflow-x-auto">
          <table className="w-full text-[13px]">
            <thead>
              <tr className="text-left text-[11px] uppercase tracking-wide text-[var(--ink-ghost)] bg-[var(--bg-subtle)]">
                <th className="px-3 py-2 w-8">
                  <input type="checkbox" className="accent-[var(--acc)]" checked={todosMarcados} onChange={() => setMarcados(todosMarcados ? new Set() : new Set(visiveis.map((a) => a.id)))} />
                </th>
                <th className="px-2 py-2 w-10">#</th>
                <th className="px-2 py-2">Cliente</th>
                <th className="px-2 py-2">Vendedor</th>
                <th className="px-2 py-2">Status</th>
                <th className="px-2 py-2 hidden md:table-cell">Motivo</th>
                <th className="px-2 py-2 hidden lg:table-cell text-right">Gasto</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border)]">
              {visiveis.slice(0, 500).map((a) => (
                <tr key={a.id} className={cn(marcados.has(a.id) && 'bg-[var(--acc-pale)]/50')}>
                  <td className="px-3 py-2"><input type="checkbox" className="accent-[var(--acc)]" checked={marcados.has(a.id)} onChange={() => toggle(a.id)} /></td>
                  <td className="px-2 py-2 text-[var(--ink-ghost)]">{a.prioridade}</td>
                  <td className="px-2 py-2">
                    <div className="font-medium text-[var(--ink)]">{upperNome(a.dados.nome ?? a.codigoCliente)}</div>
                    <div className="text-[11px] text-[var(--ink-ghost)]">{formatarTelefone(a.dados.ddd, a.dados.celular) || a.dados.email || 'sem contato'}</div>
                  </td>
                  <td className="px-2 py-2 text-[var(--ink-muted)]">{a.codigoVendedor ? nomeVend.get(a.codigoVendedor) ?? a.codigoVendedor : <span className="text-[var(--warn)]">—</span>}</td>
                  <td className="px-2 py-2">
                    <span className={cn('text-[11px] px-2 py-0.5 rounded-full font-medium', a.status === 'comprou' ? 'bg-[var(--success-bg)] text-[var(--success)]' : a.status === 'pendente' ? 'bg-[var(--bg-subtle)] text-[var(--ink-faint)]' : 'bg-[var(--acc-pale)] text-[var(--acc)]')}>
                      {STATUS_ROTULO[a.status]}
                    </span>
                    {a.observacao && <div className="text-[11px] text-[var(--ink-ghost)] italic truncate max-w-[200px]">“{a.observacao}”</div>}
                  </td>
                  <td className="px-2 py-2 hidden md:table-cell text-[12px] text-[var(--ink-ghost)]">{a.motivo}</td>
                  <td className="px-2 py-2 hidden lg:table-cell text-right text-[var(--ink-muted)]">{a.dados.totalGasto ? fmt.currencyShort(a.dados.totalGasto) : '—'}</td>
                </tr>
              ))}
            </tbody>
          </table>
          {visiveis.length > 500 && <div className="p-3 text-center text-[12px] text-[var(--ink-ghost)]">Mostrando 500 de {visiveis.length}. Use os filtros ou exporte para ver todos.</div>}
          {visiveis.length === 0 && <div className="p-8 text-center text-[13px] text-[var(--ink-ghost)]">Nenhum cliente com esses filtros.</div>}
        </div>
      </Card>
    </div>
  )
}
