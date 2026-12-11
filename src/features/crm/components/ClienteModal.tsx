import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import axios from 'axios'
import {
  AtSign, CalendarDays, Cake, CheckCircle2, History, Mail, MapPin, MessageCircle, Phone,
  Save, ShoppingBag, Sparkles, UserRound, TriangleAlert,
} from 'lucide-react'
import { Button, Modal } from '@/components/ui'
import { cn, fmt, upperNome } from '@/lib/utils'
import type {
  CanalContato, ClienteCrm, CrmCtx, CrmModelo, DetalheCliente, ResultadoId, VendedorLoja,
} from '../types'
import {
  aplicarModelo, CANAIS, corDe, dataBr, dataHoraBr, linkEmail, linkWhatsapp, RESULTADOS,
  rotuloCanal, separarAssunto, telefoneFormatado, variaveisPendentes,
} from '../lib/crmUi'
import { Avatar, ResultadoBadge, inputCompacto } from './CrmWidgets'

type ClienteBase = Pick<ClienteCrm, 'codigoCliente' | 'nome' | 'ddd' | 'celular' | 'email' | 'diasSemCompra'>

type Props = {
  open: boolean
  onClose: () => void
  ctx: CrmCtx
  cliente: ClienteBase | null
  codigoFilial: string
  /** Item da fila (quando aberto pela fila de contatos) */
  filaId?: number | null
  origem: string
  /** Tipo de modelo preferido para a mensagem (aniversario | reativacao) */
  tipoSugerido?: string | null
  fecharAoSalvar?: boolean
  onChanged?: () => void
}

type Aviso = { tipo: 'ok' | 'erro'; texto: string } | null

function Secao({ titulo, icon: Icon, children, acao }: {
  titulo: string
  icon: React.ComponentType<{ className?: string }>
  children: React.ReactNode
  acao?: React.ReactNode
}) {
  return (
    <section className="border border-[var(--border)] rounded-xl p-3.5 bg-[var(--surface)]">
      <div className="flex items-center gap-2 mb-2.5">
        <Icon className="w-3.5 h-3.5 text-[var(--acc)]" />
        <h3 className="text-[12px] font-semibold uppercase tracking-wide text-[var(--ink-faint)] flex-1">{titulo}</h3>
        {acao}
      </div>
      {children}
    </section>
  )
}

function Dado({ icon: Icon, children }: { icon: React.ComponentType<{ className?: string }>; children: React.ReactNode }) {
  return (
    <div className="flex items-start gap-2 text-[13px] text-[var(--ink-muted)] min-w-0">
      <Icon className="w-3.5 h-3.5 mt-0.5 text-[var(--ink-ghost)] shrink-0" />
      <span className="min-w-0 break-words">{children}</span>
    </div>
  )
}

export function ClienteModal({
  open, onClose, ctx, cliente, codigoFilial, filaId, origem, tipoSugerido, fecharAoSalvar, onChanged,
}: Props) {
  const [det, setDet] = useState<DetalheCliente | null>(null)
  const [carregando, setCarregando] = useState(false)
  const [modeloId, setModeloId] = useState('')
  const [texto, setTexto] = useState('')
  const [resultado, setResultado] = useState<ResultadoId | null>(null)
  const [canal, setCanal] = useState<CanalContato>('whatsapp')
  const [obs, setObs] = useState('')
  const [dataRetorno, setDataRetorno] = useState('')
  const [salvando, setSalvando] = useState(false)
  const [aviso, setAviso] = useState<Aviso>(null)
  const [vendedores, setVendedores] = useState<VendedorLoja[]>([])
  const resultadoRef = useRef<HTMLDivElement>(null)

  const codigo = cliente?.codigoCliente ?? ''

  const carregar = useCallback(async () => {
    if (!codigo || !codigoFilial) return
    setCarregando(true)
    try {
      const { data } = await axios.get('/api/crm/clientes/detalhe', {
        params: { filiais: codigoFilial, cliente: codigo },
      })
      setDet(data)
    } catch {
      setDet(null)
    }
    setCarregando(false)
  }, [codigo, codigoFilial])

  // Reinicia o formulário a cada cliente aberto
  useEffect(() => {
    if (!open) return
    setDet(null)
    setResultado(null)
    setObs('')
    setDataRetorno('')
    setCanal('whatsapp')
    setAviso(null)
    void carregar()
  }, [open, codigo, carregar])

  // Vendedores (para o gestor trocar o responsável)
  useEffect(() => {
    if (!open || !ctx.perm.distribuir || !codigoFilial) return
    axios.get('/api/crm/vendedores', { params: { filial: codigoFilial } })
      .then((r) => setVendedores(r.data.data ?? []))
      .catch(() => setVendedores([]))
  }, [open, ctx.perm.distribuir, codigoFilial])

  const cad = det?.cadastro
  const contato = useMemo(() => ({
    ddd: cad?.ddd ?? cliente?.ddd ?? null,
    celular: cad?.celular ?? cliente?.celular ?? null,
    email: cad?.email ?? cliente?.email ?? null,
  }), [cad, cliente])
  const nome = cad?.nome || cliente?.nome || ''
  const dias = det?.compras.diasSemCompra ?? cliente?.diasSemCompra ?? null

  const modelosUteis = useMemo(
    () => ctx.modelos.filter((m) => m.canal === 'whatsapp' || m.canal === 'email'),
    [ctx.modelos]
  )

  // Modelo sugerido ao abrir
  useEffect(() => {
    if (!open) return
    const sug =
      modelosUteis.find((m) => m.tipo === tipoSugerido && m.canal === 'whatsapp') ??
      modelosUteis.find((m) => m.canal === 'whatsapp') ??
      modelosUteis[0]
    setModeloId(sug ? String(sug.id) : '')
  }, [open, codigo, tipoSugerido, modelosUteis])

  const modelo: CrmModelo | undefined = modelosUteis.find((m) => String(m.id) === modeloId)

  // Texto = modelo com as variáveis do cliente; o vendedor pode ajustar antes de enviar
  useEffect(() => {
    if (!open) return
    setTexto(
      modelo
        ? aplicarModelo(modelo.texto, {
            nome, loja: ctx.lojaNome, dias,
            desconto: ctx.config.descontoPadrao, telefoneLoja: ctx.config.telefoneLoja,
          })
        : ''
    )
  }, [open, modelo, nome, dias, ctx.lojaNome, ctx.config.descontoPadrao, ctx.config.telefoneLoja])

  const pendentes = variaveisPendentes(texto)
  const idFila = filaId ?? det?.fila?.id ?? null

  const registrar = async (payload: {
    canal: CanalContato
    resultado?: ResultadoId | null
    observacao?: string
    dataRetorno?: string
  }) => {
    await axios.post('/api/crm/contatos', {
      codigoFilial,
      codigoCliente: codigo,
      canal: payload.canal,
      origem,
      resultado: payload.resultado ?? null,
      observacao: payload.observacao || null,
      dataRetorno: payload.dataRetorno || null,
      filaId: idFila,
    })
    ctx.onContatoRegistrado()
    onChanged?.()
  }

  const enviar = async (via: 'whatsapp' | 'email') => {
    const link = via === 'whatsapp'
      ? linkWhatsapp(contato, texto)
      : (() => {
          const { assunto, corpo } = separarAssunto(texto)
          return linkEmail(contato.email, assunto || `Olá, ${nome.split(' ')[0]}!`, corpo)
        })()
    if (!link) return
    window.open(link, '_blank')
    try {
      await registrar({ canal: via })
      setAviso({ tipo: 'ok', texto: 'Contato registrado. Quando o cliente responder, informe o resultado abaixo.' })
      void carregar()
      resultadoRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' })
    } catch {
      setAviso({ tipo: 'erro', texto: 'A mensagem foi aberta, mas não foi possível registrar o contato.' })
    }
  }

  const salvarResultado = async () => {
    if (!resultado) return
    setSalvando(true)
    setAviso(null)
    try {
      await registrar({ canal, resultado, observacao: obs.trim(), dataRetorno })
      setResultado(null)
      setObs('')
      setDataRetorno('')
      if (fecharAoSalvar) {
        onClose()
      } else {
        setAviso({ tipo: 'ok', texto: 'Resultado do contato salvo.' })
        void carregar()
      }
    } catch {
      setAviso({ tipo: 'erro', texto: 'Não foi possível salvar o contato. Tente novamente.' })
    }
    setSalvando(false)
  }

  const trocarResponsavel = async (novo: string) => {
    if (!det?.fila || !novo || novo === det.fila.codigoVendedor) return
    try {
      await axios.put('/api/crm/fila', { id: det.fila.id, codigoFilial, codigoVendedor: novo })
      setAviso({ tipo: 'ok', texto: 'Responsável alterado.' })
      onChanged?.()
      void carregar()
    } catch {
      setAviso({ tipo: 'erro', texto: 'Não foi possível alterar o responsável.' })
    }
  }

  const temWhats = !!linkWhatsapp(contato, '')
  const temEmail = !!contato.email

  return (
    <Modal
      open={open}
      onClose={onClose}
      size="xl"
      zIndex={60}
      title={
        <div className="flex items-center gap-3">
          <Avatar nome={nome} className="w-9 h-9 text-[14px]" />
          <div className="min-w-0">
            <div className="truncate">{upperNome(nome) || 'Cliente'}</div>
            <div className="text-[12px] font-normal text-[var(--ink-ghost)]">
              Cód. {codigo}
              {dias != null && <> · {dias} dias sem comprar</>}
            </div>
          </div>
        </div>
      }
      bodyClassName="!px-5 !py-4"
    >
      {carregando && !det ? (
        <div className="py-16 text-center text-[13px] text-[var(--ink-ghost)]">Carregando informações…</div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-[minmax(0,1fr)_minmax(0,1.15fr)] gap-4">
          {/* ── Coluna esquerda: informações ─────────────────────────────── */}
          <div className="flex flex-col gap-3">
            <Secao titulo="Dados do cliente" icon={UserRound}>
              <div className="flex flex-col gap-1.5">
                <Dado icon={Phone}>{telefoneFormatado(contato) || 'Sem celular cadastrado'}</Dado>
                <Dado icon={AtSign}>{contato.email || 'Sem e-mail cadastrado'}</Dado>
                <Dado icon={Cake}>
                  {cad?.aniversario ? `Aniversário: ${cad.aniversario}` : 'Aniversário não informado'}
                </Dado>
                {(cad?.cidade || cad?.bairro) && (
                  <Dado icon={MapPin}>
                    {[cad?.bairro, cad?.cidade, cad?.uf].filter(Boolean).join(' · ')}
                  </Dado>
                )}
                {cad?.cadastro && <Dado icon={CalendarDays}>Cliente desde {cad.cadastro}</Dado>}
                {(cad?.conceito || cad?.tipo) && (
                  <div className="flex gap-1.5 flex-wrap pt-0.5">
                    {cad?.conceito && <span className="text-[11px] px-2 py-0.5 rounded-md bg-[var(--bg-subtle)] text-[var(--ink-faint)]">{cad.conceito}</span>}
                    {cad?.tipo && <span className="text-[11px] px-2 py-0.5 rounded-md bg-[var(--bg-subtle)] text-[var(--ink-faint)]">{cad.tipo}</span>}
                  </div>
                )}
              </div>
            </Secao>

            <Secao titulo="Compras na loja" icon={ShoppingBag}>
              {det && det.compras.totalCompras > 0 ? (
                <>
                  <div className="grid grid-cols-2 gap-2 mb-3">
                    {[
                      ['Total gasto', fmt.currency(det.compras.totalGasto)],
                      ['Compras', fmt.number(det.compras.totalCompras)],
                      ['Ticket médio', fmt.currency(det.compras.ticketMedio)],
                      ['Última compra', dataBr(det.compras.ultimaCompra)],
                    ].map(([k, v]) => (
                      <div key={k} className="bg-[var(--bg-subtle)] rounded-lg px-2.5 py-2">
                        <div className="text-[11px] text-[var(--ink-ghost)]">{k}</div>
                        <div className="text-[13px] font-semibold text-[var(--ink)]">{v}</div>
                      </div>
                    ))}
                  </div>
                  <div className="text-[11px] uppercase tracking-wide text-[var(--ink-ghost)] mb-1">Últimas compras</div>
                  <div className="flex flex-col divide-y divide-[var(--border)]">
                    {det.compras.ultimas.map((u) => (
                      <div key={`${u.ticket}-${u.data}`} className="flex items-center justify-between gap-2 py-1.5 text-[12px]">
                        <div className="min-w-0">
                          <div className="text-[var(--ink)]">{dataBr(u.data)} <span className="text-[var(--ink-ghost)]">· {u.pecas} peça(s)</span></div>
                          {u.vendedor && <div className="text-[11px] text-[var(--ink-ghost)] truncate">{upperNome(u.vendedor)}</div>}
                        </div>
                        <div className="font-medium text-[var(--ink)] shrink-0">{fmt.currency(u.valor)}</div>
                      </div>
                    ))}
                  </div>
                </>
              ) : (
                <div className="text-[13px] text-[var(--ink-ghost)]">Nenhuma compra encontrada nesta loja.</div>
              )}
            </Secao>

            {det?.fila && (
              <Secao titulo="Responsável pelo contato" icon={UserRound}>
                <div className="text-[13px] text-[var(--ink-muted)] mb-2">
                  Distribuído para <strong>{upperNome(det.fila.nomeVendedor)}</strong>
                  <span className="text-[var(--ink-ghost)]"> · {det.fila.distribuicao}</span>
                </div>
                {ctx.perm.distribuir && vendedores.length > 0 && (
                  <select
                    value={det.fila.codigoVendedor}
                    onChange={(e) => void trocarResponsavel(e.target.value)}
                    className={inputCompacto}
                  >
                    {vendedores.map((v) => (
                      <option key={v.codigo} value={v.codigo}>{upperNome(v.nome)}</option>
                    ))}
                  </select>
                )}
              </Secao>
            )}
          </div>

          {/* ── Coluna direita: ação ─────────────────────────────────────── */}
          <div className="flex flex-col gap-3">
            <Secao titulo="Enviar mensagem" icon={Sparkles}>
              {modelosUteis.length === 0 ? (
                <div className="text-[12px] text-[var(--ink-ghost)] mb-2">
                  Nenhum modelo cadastrado. Cadastre em{' '}
                  <button type="button" className="text-[var(--acc)] hover:underline" onClick={() => { onClose(); ctx.irPara('config', 'modelos') }}>
                    Configurações › Modelos de mensagem
                  </button>.
                </div>
              ) : (
                <select value={modeloId} onChange={(e) => setModeloId(e.target.value)} className={cn(inputCompacto, 'mb-2')}>
                  {modelosUteis.map((m) => (
                    <option key={String(m.id)} value={String(m.id)}>
                      {m.nome} ({m.canal === 'email' ? 'e-mail' : 'WhatsApp'})
                    </option>
                  ))}
                </select>
              )}
              <textarea
                value={texto}
                onChange={(e) => setTexto(e.target.value)}
                rows={6}
                placeholder="Escreva ou escolha um modelo de mensagem…"
                className="w-full px-3 py-2 text-[13px] leading-relaxed border border-[var(--border)] rounded-[10px] bg-[var(--bg-subtle)] focus:outline-none focus:border-[var(--acc)] resize-y"
              />
              {pendentes.length > 0 && (
                <div className="flex items-center gap-1.5 text-[11px] text-[var(--warn)] mt-1.5">
                  <TriangleAlert className="w-3 h-3" /> Complete {pendentes.join(', ')} antes de enviar.
                </div>
              )}
              <div className="flex gap-2 mt-2.5 flex-wrap">
                <Button size="sm" variant="primary" disabled={!temWhats || !texto.trim()} onClick={() => void enviar('whatsapp')}>
                  <MessageCircle className="w-3.5 h-3.5" /> Abrir WhatsApp
                </Button>
                <Button size="sm" variant="secondary" disabled={!temEmail || !texto.trim()} onClick={() => void enviar('email')}>
                  <Mail className="w-3.5 h-3.5" /> Enviar e-mail
                </Button>
              </div>
              {!temWhats && !temEmail && (
                <div className="text-[11px] text-[var(--ink-ghost)] mt-2">Cliente sem celular e e-mail — registre uma ligação ou visita abaixo.</div>
              )}
            </Secao>

            <div ref={resultadoRef}>
              <Secao titulo="Resultado do contato" icon={CheckCircle2}>
                <div className="grid grid-cols-2 gap-1.5 mb-3">
                  {RESULTADOS.map((r) => {
                    const cor = corDe(r.cor)
                    const Icon = r.icon
                    const ativo = resultado === r.id
                    return (
                      <button
                        key={r.id}
                        type="button"
                        onClick={() => setResultado(ativo ? null : r.id)}
                        className={cn(
                          'flex items-start gap-2 text-left px-2.5 py-2 rounded-lg border transition-colors',
                          ativo
                            ? cn(cor.soft, cor.border, 'ring-1 ring-offset-0', 'ring-current')
                            : 'bg-[var(--surface)] border-[var(--border)] hover:border-[var(--acc-border)]'
                        )}
                      >
                        <Icon className={cn('w-4 h-4 mt-0.5 shrink-0', ativo ? '' : cor.text)} />
                        <span className="min-w-0">
                          <span className={cn('block text-[12px] font-semibold', ativo ? '' : 'text-[var(--ink)]')}>{r.label}</span>
                          <span className={cn('block text-[11px] leading-snug', ativo ? 'opacity-80' : 'text-[var(--ink-ghost)]')}>{r.descricao}</span>
                        </span>
                      </button>
                    )
                  })}
                </div>

                <div className="grid grid-cols-2 gap-2 mb-2">
                  <label className="block">
                    <span className="text-[11px] text-[var(--ink-ghost)]">Como foi o contato</span>
                    <select value={canal} onChange={(e) => setCanal(e.target.value as CanalContato)} className={inputCompacto}>
                      {CANAIS.map((c) => <option key={c.id} value={c.id}>{c.label}</option>)}
                    </select>
                  </label>
                  <label className="block">
                    <span className="text-[11px] text-[var(--ink-ghost)]">Retornar em (opcional)</span>
                    <input type="date" value={dataRetorno} onChange={(e) => setDataRetorno(e.target.value)} className={inputCompacto} />
                  </label>
                </div>
                <textarea
                  value={obs}
                  onChange={(e) => setObs(e.target.value)}
                  rows={2}
                  placeholder="Observação (o que o cliente disse, o que combinaram…)"
                  className="w-full px-3 py-2 text-[13px] border border-[var(--border)] rounded-[10px] bg-[var(--surface)] focus:outline-none focus:border-[var(--acc)] resize-y"
                />
                <div className="flex items-center justify-between gap-2 mt-2.5">
                  {aviso ? (
                    <span className={cn('text-[12px]', aviso.tipo === 'ok' ? 'text-[var(--success)]' : 'text-[var(--danger)]')}>
                      {aviso.texto}
                    </span>
                  ) : <span />}
                  <Button size="sm" variant="primary" disabled={!resultado} loading={salvando} onClick={() => void salvarResultado()}>
                    <Save className="w-3.5 h-3.5" /> Salvar contato
                  </Button>
                </div>
              </Secao>
            </div>

            <Secao titulo="Histórico de contatos" icon={History}>
              {!det || det.contatos.length === 0 ? (
                <div className="text-[13px] text-[var(--ink-ghost)]">Este cliente ainda não foi contatado pelo CRM.</div>
              ) : (
                <div className="flex flex-col gap-2 max-h-[220px] overflow-y-auto pr-1">
                  {det.contatos.map((c) => (
                    <div key={c.id} className="border-l-2 border-[var(--acc-border)] pl-3">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="text-[12px] font-medium text-[var(--ink)]">{dataHoraBr(c.em)}</span>
                        <span className="text-[11px] text-[var(--ink-ghost)]">{rotuloCanal(c.canal)}</span>
                        <ResultadoBadge resultado={c.resultado} />
                      </div>
                      {c.vendedor && <div className="text-[11px] text-[var(--ink-ghost)]">por {upperNome(c.vendedor)}</div>}
                      {c.observacao && <div className="text-[12px] text-[var(--ink-muted)] mt-0.5">{c.observacao}</div>}
                      {c.dataRetorno && <div className="text-[11px] text-[var(--info)] mt-0.5">Retornar em {dataBr(c.dataRetorno)}</div>}
                    </div>
                  ))}
                </div>
              )}
            </Secao>
          </div>
        </div>
      )}
    </Modal>
  )
}
