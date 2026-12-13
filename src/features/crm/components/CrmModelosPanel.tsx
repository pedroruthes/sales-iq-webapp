import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import axios from 'axios'
import {
  Bold, Check, Code2, Italic, MessageCircle, MessageSquareText, Pencil, Plus, Strikethrough, Trash2,
} from 'lucide-react'
import { Button, Card, Modal } from '@/components/ui'
import { cn } from '@/lib/utils'
import type { CrmCtx, CrmModelo } from '../types'
import {
  aplicarModelo, corDoModelo, iconeDe, ICONES, ICONE_PADRAO_TIPO, COR_PADRAO_TIPO, PALETA, rotuloTipo,
  TIPOS_MODELO, VARIAVEIS_MODELO,
} from '../lib/crmUi'
import { Campo, Chips, ConfirmModal, inputCompacto, Vazio } from './CrmWidgets'

type Form = {
  id: number | string | null
  nome: string
  tipo: string
  icone: string
  cor: string
  texto: string
}

const formVazio = (tipo = 'aniversario'): Form => ({
  id: null,
  nome: '',
  tipo: TIPOS_MODELO.some((t) => t.value === tipo) ? tipo : 'aniversario',
  icone: ICONE_PADRAO_TIPO[tipo] ?? 'MessageCircle',
  cor: COR_PADRAO_TIPO[tipo] ?? 'blue',
  texto: '',
})

const aFormulario = (m: CrmModelo): Form => ({
  id: m.id,
  nome: m.nome,
  tipo: TIPOS_MODELO.some((t) => t.value === m.tipo) ? m.tipo : 'geral',
  icone: m.icone && ICONES[m.icone] ? m.icone : ICONE_PADRAO_TIPO[m.tipo] ?? 'MessageCircle',
  cor: m.cor && PALETA.some((c) => c.id === m.cor) ? m.cor : COR_PADRAO_TIPO[m.tipo] ?? 'blue',
  texto: m.texto,
})

/** Renderiza formatação do WhatsApp: *negrito* _itálico_ ~riscado~ ```mono``` */
function renderWhatsAppFmt(texto: string): ReactNode {
  if (!texto) return null
  const parts: ReactNode[] = []
  // monospace ```…``` → negrito *…* → itálico _…_ → riscado ~…~
  const re = /```([\s\S]+?)```|\*([^*]+)\*|_([^_]+)_|~([^~]+)~/g
  let last = 0
  let m: RegExpExecArray | null
  let key = 0
  while ((m = re.exec(texto)) !== null) {
    if (m.index > last) parts.push(texto.slice(last, m.index))
    if (m[1] != null) {
      parts.push(
        <code key={key++} className="font-mono text-[12px] bg-black/5 px-1 rounded">
          {m[1]}
        </code>
      )
    } else if (m[2] != null) {
      parts.push(<strong key={key++} className="font-semibold">{m[2]}</strong>)
    } else if (m[3] != null) {
      parts.push(<em key={key++}>{m[3]}</em>)
    } else if (m[4] != null) {
      parts.push(<s key={key++} className="opacity-80">{m[4]}</s>)
    }
    last = m.index + m[0].length
  }
  if (last < texto.length) parts.push(texto.slice(last))
  return parts
}

function PreviewWhatsApp({ texto, loja }: { texto: string; loja: string }) {
  return (
    <div className="rounded-2xl overflow-hidden border border-[var(--border)] bg-[#e5ddd5] shadow-[var(--shadow-card)]">
      <div className="flex items-center gap-2.5 px-3 py-2.5 bg-[#075e54] text-white">
        <div className="w-8 h-8 rounded-full bg-white/20 flex items-center justify-center shrink-0">
          <MessageCircle className="w-4 h-4" />
        </div>
        <div className="min-w-0">
          <div className="text-[13px] font-semibold truncate">{loja || 'Sua loja'}</div>
          <div className="text-[11px] text-white/70">online</div>
        </div>
      </div>
      <div
        className="min-h-[140px] max-h-[220px] overflow-y-auto p-3"
        style={{
          backgroundImage:
            'radial-gradient(circle at 12% 18%, rgba(0,0,0,.04) 1px, transparent 1px), radial-gradient(circle at 72% 62%, rgba(0,0,0,.035) 1px, transparent 1px)',
          backgroundSize: '18px 18px',
        }}
      >
        <div className="max-w-[92%] ml-auto">
          <div className="relative bg-[#dcf8c6] text-[13px] leading-relaxed text-[#111b21] rounded-xl rounded-tr-sm px-3 py-2 shadow-sm whitespace-pre-wrap break-words">
            {texto
              ? renderWhatsAppFmt(texto)
              : <span className="text-[#667781]">A mensagem aparecerá aqui…</span>}
            <div className="text-[10px] text-[#667781] text-right mt-1 tabular-nums">
              {new Date().toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}

export function CrmModelosPanel({ ctx }: { ctx: CrmCtx }) {
  const editavel = ctx.perm.editarModelos
  const [filtro, setFiltro] = useState('todos')
  const [form, setForm] = useState<Form | null>(null)
  const [salvando, setSalvando] = useState(false)
  const [erro, setErro] = useState('')
  const [excluir, setExcluir] = useState<CrmModelo | null>(null)
  const [excluindo, setExcluindo] = useState(false)
  const areaRef = useRef<HTMLTextAreaElement>(null)

  // Só WhatsApp; ignora VIP e e-mail legados
  const modelos = useMemo(
    () => ctx.modelos.filter((m) => m.canal !== 'email' && m.tipo !== 'vip'),
    [ctx.modelos]
  )

  // Se a lista ainda é a sugestão padrão (não gravada), grava para permitir edição e exclusão
  const virtual = ctx.modelos.some((m) => m.virtual)
  useEffect(() => {
    if (!virtual || !editavel || !ctx.lojaId) return
    axios.post('/api/crm/modelos', { codigoFilial: ctx.lojaId, seed: true })
      .then(() => ctx.recarregarModelos())
      .catch(() => undefined)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [virtual, editavel, ctx.lojaId])

  const visiveis = useMemo(
    () => modelos.filter((m) => filtro === 'todos' || m.tipo === filtro),
    [modelos, filtro]
  )

  const contagem = (tipo: string) => modelos.filter((m) => m.tipo === tipo).length

  const opcoesFiltro = [
    { id: 'todos', label: 'Todos', count: modelos.length },
    ...TIPOS_MODELO.map((t) => ({ id: t.value, label: t.label, count: contagem(t.value) })),
  ]

  const inserirNoTexto = (insercao: string, cursorOffset?: number) => {
    if (!form) return
    const el = areaRef.current
    if (!el) {
      setForm({ ...form, texto: form.texto + insercao })
      return
    }
    const ini = el.selectionStart ?? form.texto.length
    const fim = el.selectionEnd ?? form.texto.length
    const texto = form.texto.slice(0, ini) + insercao + form.texto.slice(fim)
    setForm({ ...form, texto })
    const pos = ini + (cursorOffset ?? insercao.length)
    requestAnimationFrame(() => {
      el.focus()
      el.setSelectionRange(pos, pos)
    })
  }

  const inserirVariavel = (chave: string) => inserirNoTexto(chave)

  /** Envolve a seleção com marcadores do WhatsApp (* _ ~ ```) */
  const formatarSelecao = (abre: string, fecha: string) => {
    if (!form) return
    const el = areaRef.current
    if (!el) {
      setForm({ ...form, texto: form.texto + abre + fecha })
      return
    }
    const ini = el.selectionStart ?? form.texto.length
    const fim = el.selectionEnd ?? form.texto.length
    const selecionado = form.texto.slice(ini, fim)
    const insercao = `${abre}${selecionado || ''}${fecha}`
    const texto = form.texto.slice(0, ini) + insercao + form.texto.slice(fim)
    setForm({ ...form, texto })
    requestAnimationFrame(() => {
      el.focus()
      if (selecionado) {
        el.setSelectionRange(ini, ini + insercao.length)
      } else {
        const pos = ini + abre.length
        el.setSelectionRange(pos, pos)
      }
    })
  }

  const salvar = async () => {
    if (!form) return
    if (!form.nome.trim() || !form.texto.trim()) {
      setErro('Informe o nome e o texto da mensagem.')
      return
    }
    setSalvando(true)
    setErro('')
    const corpo = {
      codigoFilial: ctx.lojaId,
      nome: form.nome.trim(),
      tipo: form.tipo,
      canal: 'whatsapp' as const,
      icone: form.icone,
      cor: form.cor,
      texto: form.texto.trim(),
    }
    try {
      if (form.id == null) await axios.post('/api/crm/modelos', corpo)
      else await axios.put('/api/crm/modelos', { ...corpo, id: form.id })
      ctx.recarregarModelos()
      setForm(null)
    } catch (e) {
      setErro(axios.isAxiosError(e) ? (e.response?.data?.error ?? 'Não foi possível salvar o modelo.') : 'Não foi possível salvar o modelo.')
    }
    setSalvando(false)
  }

  const confirmarExclusao = async () => {
    if (!excluir) return
    setExcluindo(true)
    try {
      await axios.delete('/api/crm/modelos', { data: { id: excluir.id, codigoFilial: ctx.lojaId } })
      ctx.recarregarModelos()
      setExcluir(null)
    } catch { /* mantém aberto */ }
    setExcluindo(false)
  }

  const amostra = form
    ? aplicarModelo(form.texto, {
        nome: 'Maria Souza', loja: ctx.lojaNome, dias: 60,
        desconto: ctx.config.descontoPadrao, telefoneLoja: ctx.config.telefoneLoja,
      })
    : ''

  return (
    <div className="flex flex-col gap-4">
      <Card padding="sm">
        <div className="flex items-center gap-3 flex-wrap">
          <div className="flex-1 min-w-[240px]">
            <h3 className="text-[14px] font-semibold text-[var(--ink)]">Modelos de mensagem — {ctx.lojaNome}</h3>
            <p className="text-[12px] text-[var(--ink-ghost)] mt-0.5">
              Textos prontos para WhatsApp. Variáveis como {'{nome}'} são preenchidas automaticamente.
            </p>
          </div>
          {editavel && (
            <Button variant="primary" size="sm" onClick={() => { setErro(''); setForm(formVazio(filtro !== 'todos' ? filtro : 'aniversario')) }}>
              <Plus className="w-4 h-4" /> Novo modelo
            </Button>
          )}
        </div>
        <Chips className="mt-3" value={filtro} onChange={setFiltro} opcoes={opcoesFiltro} />
      </Card>

      {visiveis.length === 0 ? (
        <Card padding="sm">
          <Vazio
            icon={MessageSquareText}
            titulo="Nenhum modelo por aqui"
            texto="Crie um modelo para agilizar o contato com os clientes."
            acao={editavel && (
              <Button variant="primary" size="sm" onClick={() => setForm(formVazio())}>
                <Plus className="w-4 h-4" /> Novo modelo
              </Button>
            )}
          />
        </Card>
      ) : (
        <div className="grid grid-cols-1 gap-3">
          {visiveis.map((m) => {
            const cor = corDoModelo(m)
            const Icone = iconeDe(m)
            return (
              <div
                key={String(m.id)}
                className="relative bg-[var(--surface)] border border-[var(--border)] rounded-[14px] shadow-[var(--shadow-card)] overflow-hidden flex"
              >
                <div className={cn('w-1.5 shrink-0', cor.solid)} />
                <div className="flex-1 min-w-0 p-3.5 flex items-center gap-3">
                  <div className={cn('w-10 h-10 rounded-xl flex items-center justify-center shrink-0', cor.soft)}>
                    <Icone className="w-5 h-5" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="text-[14px] font-semibold text-[var(--ink)] truncate">{m.nome}</div>
                    <div className="flex items-center gap-1.5 mt-1 flex-wrap">
                      <span className={cn('text-[11px] px-1.5 py-0.5 rounded-md border', cor.soft, cor.border)}>{rotuloTipo(m.tipo)}</span>
                      <span className="inline-flex items-center gap-1 text-[11px] px-1.5 py-0.5 rounded-md bg-[var(--bg-subtle)] text-[var(--ink-faint)]">
                        <MessageCircle className="w-3 h-3" /> WhatsApp
                      </span>
                    </div>
                  </div>
                  {editavel && (
                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button" title="Editar" aria-label="Editar modelo"
                        onClick={() => { setErro(''); setForm(aFormulario(m)) }}
                        className="w-8 h-8 flex items-center justify-center rounded-lg text-[var(--ink-faint)] hover:bg-[var(--acc-pale)] hover:text-[var(--acc)] transition-colors"
                      >
                        <Pencil className="w-4 h-4" />
                      </button>
                      <button
                        type="button" title="Excluir" aria-label="Excluir modelo"
                        disabled={m.virtual}
                        onClick={() => setExcluir(m)}
                        className="w-8 h-8 flex items-center justify-center rounded-lg text-[var(--ink-faint)] hover:bg-red-50 hover:text-red-600 transition-colors disabled:opacity-30 disabled:pointer-events-none"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  )}
                </div>
              </div>
            )
          })}
        </div>
      )}

      <Modal
        open={!!form}
        onClose={() => !salvando && setForm(null)}
        size="xl"
        zIndex={60}
        title={form?.id == null ? 'Novo modelo de mensagem' : 'Editar modelo de mensagem'}
        footer={
          <>
            {erro && <span className="text-[12px] text-[var(--danger)] mr-auto">{erro}</span>}
            <Button variant="secondary" size="md" onClick={() => setForm(null)} disabled={salvando}>Cancelar</Button>
            <Button variant="primary" size="md" onClick={() => void salvar()} loading={salvando}>Salvar modelo</Button>
          </>
        }
      >
        {form && (
          <div className="flex flex-col gap-4">
            <div>
              <span className="text-[12px] font-medium text-[var(--ink-faint)] mb-1.5 block">Prévia no WhatsApp</span>
              <PreviewWhatsApp texto={amostra} loja={ctx.lojaNome} />
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-[220px_1fr] gap-5">
              {/* Esquerda: ícone e cores */}
              <div className="flex flex-col gap-3.5">
                <div>
                  <span className="text-[12px] font-medium text-[var(--ink-faint)] mb-1.5 block">Cor</span>
                  <div className="flex gap-2 flex-wrap">
                    {PALETA.map((c) => (
                      <button
                        key={c.id} type="button" title={c.label} aria-label={c.label}
                        onClick={() => setForm({ ...form, cor: c.id })}
                        className={cn(
                          'w-7 h-7 rounded-full flex items-center justify-center ring-offset-2 ring-offset-[var(--surface)] transition-all',
                          c.solid, form.cor === c.id ? 'ring-2 ring-[var(--ink-muted)]' : 'hover:scale-110'
                        )}
                      >
                        {form.cor === c.id && <Check className="w-3.5 h-3.5 text-white" />}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <span className="text-[12px] font-medium text-[var(--ink-faint)] mb-1.5 block">Ícone</span>
                  <div className="grid grid-cols-4 gap-1.5 max-h-[220px] overflow-y-auto p-1 border border-[var(--border)] rounded-xl">
                    {Object.entries(ICONES).map(([nome, Ico]) => {
                      const cor = PALETA.find((c) => c.id === form.cor) ?? PALETA[0]
                      const ativo = form.icone === nome
                      return (
                        <button
                          key={nome} type="button" title={nome} aria-label={nome}
                          onClick={() => setForm({ ...form, icone: nome })}
                          className={cn(
                            'h-9 rounded-lg flex items-center justify-center transition-colors',
                            ativo ? cn(cor.soft, 'ring-1', cor.border) : 'text-[var(--ink-faint)] hover:bg-[var(--bg-subtle)]'
                          )}
                        >
                          <Ico className="w-4 h-4" />
                        </button>
                      )
                    })}
                  </div>
                </div>
              </div>

              {/* Direita: nome + texto com formatação */}
              <div className="flex flex-col gap-3.5 min-w-0">
                <Campo label="Nome do modelo">
                  <input
                    value={form.nome}
                    onChange={(e) => setForm({ ...form, nome: e.target.value })}
                    placeholder="Ex.: Parabéns com desconto"
                    className={inputCompacto}
                  />
                </Campo>

                <Campo label="Texto da mensagem">
                  <div className="border border-[var(--border)] rounded-[10px] overflow-hidden focus-within:border-[var(--acc)]">
                    <div className="flex items-center gap-0.5 px-1.5 py-1 border-b border-[var(--border)] bg-[var(--bg-subtle)]">
                      {([
                        { label: 'Negrito', icon: Bold, abre: '*', fecha: '*' },
                        { label: 'Itálico', icon: Italic, abre: '_', fecha: '_' },
                        { label: 'Riscado', icon: Strikethrough, abre: '~', fecha: '~' },
                        { label: 'Monoespaçado', icon: Code2, abre: '```', fecha: '```' },
                      ] as const).map((fmt) => (
                        <button
                          key={fmt.label}
                          type="button"
                          title={fmt.label}
                          aria-label={fmt.label}
                          onClick={() => formatarSelecao(fmt.abre, fmt.fecha)}
                          className="w-8 h-8 flex items-center justify-center rounded-lg text-[var(--ink-muted)] hover:bg-[var(--surface)] hover:text-[var(--acc)] transition-colors"
                        >
                          <fmt.icon className="w-3.5 h-3.5" />
                        </button>
                      ))}
                      <span className="ml-auto text-[10px] text-[var(--ink-ghost)] px-1.5 hidden sm:inline">
                        *negrito* · _itálico_ · ~riscado~
                      </span>
                    </div>
                    <textarea
                      ref={areaRef}
                      rows={10}
                      value={form.texto}
                      onChange={(e) => setForm({ ...form, texto: e.target.value })}
                      placeholder="Olá *{nome}*! …"
                      className="w-full px-3 py-2.5 text-[13px] leading-relaxed bg-[var(--surface)] focus:outline-none resize-y min-h-[180px] border-0"
                    />
                  </div>
                </Campo>

                <div>
                  <span className="text-[11px] text-[var(--ink-ghost)] block mb-1.5">Clique para inserir uma variável no texto:</span>
                  <div className="flex gap-1.5 flex-wrap">
                    {VARIAVEIS_MODELO.map((v) => (
                      <button
                        key={v.chave}
                        type="button"
                        title={v.descricao}
                        onClick={() => inserirVariavel(v.chave)}
                        className="text-[11px] font-mono px-2 py-1 rounded-md bg-[var(--acc-pale)] text-[var(--acc)] hover:bg-[var(--acc)] hover:text-white transition-colors"
                      >
                        {v.chave}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}
      </Modal>

      <ConfirmModal
        open={!!excluir}
        titulo="Excluir modelo"
        carregando={excluindo}
        onClose={() => setExcluir(null)}
        onConfirm={() => void confirmarExclusao()}
        descricao={<>Tem certeza que deseja excluir o modelo <strong>{excluir?.nome}</strong>? Essa ação não pode ser desfeita.</>}
      />
    </div>
  )
}
