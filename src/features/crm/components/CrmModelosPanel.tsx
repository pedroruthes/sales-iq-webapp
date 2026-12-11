import { useEffect, useMemo, useRef, useState } from 'react'
import axios from 'axios'
import { Check, Mail, MessageCircle, MessageSquareText, Pencil, Plus, Trash2 } from 'lucide-react'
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
  canal: 'whatsapp' | 'email'
  icone: string
  cor: string
  texto: string
}

const formVazio = (tipo = 'aniversario'): Form => ({
  id: null,
  nome: '',
  tipo,
  canal: 'whatsapp',
  icone: ICONE_PADRAO_TIPO[tipo] ?? 'MessageCircle',
  cor: COR_PADRAO_TIPO[tipo] ?? 'blue',
  texto: '',
})

const aFormulario = (m: CrmModelo): Form => ({
  id: m.id,
  nome: m.nome,
  tipo: m.tipo,
  canal: m.canal === 'email' ? 'email' : 'whatsapp',
  icone: m.icone && ICONES[m.icone] ? m.icone : ICONE_PADRAO_TIPO[m.tipo] ?? 'MessageCircle',
  cor: m.cor && PALETA.some((c) => c.id === m.cor) ? m.cor : COR_PADRAO_TIPO[m.tipo] ?? 'blue',
  texto: m.texto,
})

export function CrmModelosPanel({ ctx }: { ctx: CrmCtx }) {
  const editavel = ctx.perm.editarModelos
  const [filtro, setFiltro] = useState('todos')
  const [form, setForm] = useState<Form | null>(null)
  const [salvando, setSalvando] = useState(false)
  const [erro, setErro] = useState('')
  const [excluir, setExcluir] = useState<CrmModelo | null>(null)
  const [excluindo, setExcluindo] = useState(false)
  const areaRef = useRef<HTMLTextAreaElement>(null)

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
    () => ctx.modelos.filter((m) => filtro === 'todos' || m.tipo === filtro),
    [ctx.modelos, filtro]
  )

  const contagem = (tipo: string) => ctx.modelos.filter((m) => m.tipo === tipo).length

  const opcoesFiltro = [
    { id: 'todos', label: 'Todos', count: ctx.modelos.length },
    ...TIPOS_MODELO.map((t) => ({ id: t.value, label: t.label, count: contagem(t.value) })),
  ]

  const opcoesTipo = useMemo(() => {
    const base = [...TIPOS_MODELO]
    if (form && !base.some((t) => t.value === form.tipo)) base.push({ value: form.tipo, label: rotuloTipo(form.tipo) })
    return base
  }, [form])

  const inserirVariavel = (chave: string) => {
    if (!form) return
    const el = areaRef.current
    if (!el) { setForm({ ...form, texto: form.texto + chave }); return }
    const ini = el.selectionStart ?? form.texto.length
    const fim = el.selectionEnd ?? form.texto.length
    const texto = form.texto.slice(0, ini) + chave + form.texto.slice(fim)
    setForm({ ...form, texto })
    requestAnimationFrame(() => {
      el.focus()
      el.setSelectionRange(ini + chave.length, ini + chave.length)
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
      canal: form.canal,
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
              Textos prontos usados ao contatar clientes por WhatsApp e e-mail. Variáveis como {'{nome}'} são preenchidas automaticamente.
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
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
          {visiveis.map((m) => {
            const cor = corDoModelo(m)
            const Icone = iconeDe(m)
            const CanalIcon = m.canal === 'email' ? Mail : MessageCircle
            return (
              <div
                key={String(m.id)}
                className="relative bg-[var(--surface)] border border-[var(--border)] rounded-[14px] shadow-[var(--shadow-card)] overflow-hidden flex"
              >
                <div className={cn('w-1.5 shrink-0', cor.solid)} />
                <div className="flex-1 min-w-0 p-3.5">
                  <div className="flex items-start gap-3">
                    <div className={cn('w-10 h-10 rounded-xl flex items-center justify-center shrink-0', cor.soft)}>
                      <Icone className="w-5 h-5" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="text-[14px] font-semibold text-[var(--ink)] truncate">{m.nome}</div>
                      <div className="flex items-center gap-1.5 mt-1 flex-wrap">
                        <span className={cn('text-[11px] px-1.5 py-0.5 rounded-md border', cor.soft, cor.border)}>{rotuloTipo(m.tipo)}</span>
                        <span className="inline-flex items-center gap-1 text-[11px] px-1.5 py-0.5 rounded-md bg-[var(--bg-subtle)] text-[var(--ink-faint)]">
                          <CanalIcon className="w-3 h-3" /> {m.canal === 'email' ? 'E-mail' : 'WhatsApp'}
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
                  <p className="mt-3 text-[12px] leading-relaxed text-[var(--ink-muted)] bg-[var(--bg-subtle)] rounded-lg p-2.5 whitespace-pre-wrap line-clamp-4">
                    {m.texto}
                  </p>
                </div>
              </div>
            )
          })}
        </div>
      )}

      {/* Edição em modal */}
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
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            <div className="flex flex-col gap-3.5">
              <Campo label="Nome do modelo">
                <input value={form.nome} onChange={(e) => setForm({ ...form, nome: e.target.value })} placeholder="Ex.: Parabéns com desconto" className={inputCompacto} />
              </Campo>
              <div className="grid grid-cols-2 gap-3">
                <Campo label="Usado para">
                  <select value={form.tipo} onChange={(e) => setForm({ ...form, tipo: e.target.value })} className={inputCompacto}>
                    {opcoesTipo.map((t) => <option key={t.value} value={t.value}>{t.label}</option>)}
                  </select>
                </Campo>
                <Campo label="Canal">
                  <select value={form.canal} onChange={(e) => setForm({ ...form, canal: e.target.value as Form['canal'] })} className={inputCompacto}>
                    <option value="whatsapp">WhatsApp</option>
                    <option value="email">E-mail</option>
                  </select>
                </Campo>
              </div>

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
                <div className="grid grid-cols-8 gap-1.5 max-h-[132px] overflow-y-auto p-1 border border-[var(--border)] rounded-xl">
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

            <div className="flex flex-col gap-3">
              <Campo label="Texto da mensagem">
                <textarea
                  ref={areaRef} rows={8} value={form.texto}
                  onChange={(e) => setForm({ ...form, texto: e.target.value })}
                  placeholder="Olá {nome}! …"
                  className="w-full px-3 py-2 text-[13px] leading-relaxed border border-[var(--border)] rounded-[10px] bg-[var(--surface)] focus:outline-none focus:border-[var(--acc)] resize-y"
                />
              </Campo>
              <div>
                <span className="text-[11px] text-[var(--ink-ghost)] block mb-1.5">Clique para inserir uma variável no texto:</span>
                <div className="flex gap-1.5 flex-wrap">
                  {VARIAVEIS_MODELO.map((v) => (
                    <button
                      key={v.chave} type="button" title={v.descricao} onClick={() => inserirVariavel(v.chave)}
                      className="text-[11px] font-mono px-2 py-1 rounded-md bg-[var(--acc-pale)] text-[var(--acc)] hover:bg-[var(--acc)] hover:text-white transition-colors"
                    >
                      {v.chave}
                    </button>
                  ))}
                </div>
                {form.canal === 'email' && (
                  <p className="text-[11px] text-[var(--ink-ghost)] mt-2">
                    Para definir o assunto, comece o texto com <span className="font-mono">Assunto: …</span> e pule uma linha.
                  </p>
                )}
              </div>
              <div>
                <span className="text-[12px] font-medium text-[var(--ink-faint)] mb-1.5 block">Prévia (cliente de exemplo)</span>
                <div className="rounded-xl bg-[var(--bg-subtle)] border border-[var(--border)] p-3 text-[12px] leading-relaxed text-[var(--ink-muted)] whitespace-pre-wrap min-h-[72px] max-h-[150px] overflow-y-auto">
                  {amostra || <span className="text-[var(--ink-ghost)]">A mensagem aparecerá aqui.</span>}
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
