import { useMemo, useRef, useState } from 'react'
import axios from 'axios'
import { Send, Save, RotateCcw, Plus, ChevronDown, ChevronUp, SlidersHorizontal } from 'lucide-react'
import { Card, SectionTitle } from '@/components/ui'
import { cn } from '@/lib/utils'
import {
  CHIPS_VARIAVEIS, aplicarVariaveis, type CrmVariaveis, type ClienteMensagem,
} from '../lib/mensagem'
import type { CrmModelo } from './CrmModelosPanel'

type Props = {
  codigoFilial: string
  nomeLoja: string
  modelos: CrmModelo[]
  modeloSel: CrmModelo | null
  onSelecionarModelo: (m: CrmModelo | null) => void
  /** Texto em edição (parte do modelo, mas pode ser ajustado sem salvar) */
  texto: string
  onTextoChange: (t: string) => void
  vars: CrmVariaveis
  onVarsChange: (v: Partial<CrmVariaveis>) => void
  /** Cliente usado na pré-visualização */
  exemplo?: ClienteMensagem
  podeEditarModelos?: boolean
  onModelosAlterados?: () => void
  onAbrirModelos?: () => void
}

const inputCls =
  'w-full h-9 px-3 bg-[var(--surface)] border border-[var(--border)] rounded-[10px] text-[13px] text-[var(--ink)] focus:outline-none focus:border-[var(--acc)]'

/** Mensagem do contato: escolher o modelo, editar na hora, ajustar as variáveis e ver o resultado. */
export function MensagemEditor({
  codigoFilial, nomeLoja, modelos, modeloSel, onSelecionarModelo, texto, onTextoChange,
  vars, onVarsChange, exemplo, podeEditarModelos, onModelosAlterados, onAbrirModelos,
}: Props) {
  const areaRef = useRef<HTMLTextAreaElement>(null)
  const [mostrarVars, setMostrarVars] = useState(false)
  const [salvando, setSalvando] = useState(false)
  const [aviso, setAviso] = useState<{ tipo: 'ok' | 'erro'; msg: string } | null>(null)

  const alterado = !!modeloSel && texto !== modeloSel.texto
  const preview = useMemo(
    () => aplicarVariaveis(texto, exemplo ?? { nome: 'Maria Silva', diasSemCompra: 90 }, nomeLoja, vars),
    [texto, exemplo, nomeLoja, vars]
  )

  const inserir = (chave: string) => {
    const el = areaRef.current
    if (!el) { onTextoChange(texto + chave); return }
    const ini = el.selectionStart ?? texto.length
    const fim = el.selectionEnd ?? texto.length
    const novo = texto.slice(0, ini) + chave + texto.slice(fim)
    onTextoChange(novo)
    requestAnimationFrame(() => {
      el.focus()
      el.setSelectionRange(ini + chave.length, ini + chave.length)
    })
  }

  const flash = (tipo: 'ok' | 'erro', msg: string) => {
    setAviso({ tipo, msg })
    setTimeout(() => setAviso(null), 3500)
  }

  const salvar = async (comoNovo: boolean) => {
    if (!codigoFilial || !texto.trim()) return
    setSalvando(true)
    try {
      if (comoNovo || !modeloSel || typeof modeloSel.id !== 'number') {
        const nome = window.prompt('Nome do novo modelo:', modeloSel ? `${modeloSel.nome} (cópia)` : 'Meu modelo')
        if (!nome?.trim()) return
        await axios.post('/api/crm/modelos', {
          codigoFilial,
          nome: nome.trim(),
          tipo: modeloSel?.tipo ?? 'geral',
          canal: modeloSel?.canal ?? 'whatsapp',
          emoji: modeloSel?.emoji ?? '💬',
          texto,
        })
      } else {
        await axios.put('/api/crm/modelos', {
          id: modeloSel.id,
          codigoFilial,
          nome: modeloSel.nome,
          tipo: modeloSel.tipo,
          canal: modeloSel.canal,
          emoji: modeloSel.emoji,
          texto,
        })
      }
      flash('ok', 'Modelo salvo')
      onModelosAlterados?.()
    } catch {
      flash('erro', 'Sem permissão ou falha ao salvar o modelo')
    } finally {
      setSalvando(false)
    }
  }

  return (
    <Card padding="sm">
      <SectionTitle
        label="Mensagem"
        icon={Send}
        action={
          onAbrirModelos && (
            <button type="button" onClick={onAbrirModelos} className="text-[12px] text-[var(--acc)] hover:underline whitespace-nowrap">
              Gerenciar modelos
            </button>
          )
        }
      />

      <div className="flex flex-col gap-3">
        <select
          value={modeloSel ? String(modeloSel.id) : ''}
          onChange={(e) => {
            const m = modelos.find((x) => String(x.id) === e.target.value) ?? null
            onSelecionarModelo(m)
          }}
          className={inputCls}
          aria-label="Modelo de mensagem"
        >
          <option value="">Mensagem em branco</option>
          {modelos.map((m) => (
            <option key={String(m.id)} value={String(m.id)}>
              {m.emoji ?? '💬'} {m.nome}
            </option>
          ))}
        </select>

        <textarea
          ref={areaRef}
          value={texto}
          onChange={(e) => onTextoChange(e.target.value)}
          rows={6}
          placeholder="Escreva a mensagem ou escolha um modelo. Use as variáveis abaixo para personalizar."
          className="w-full px-3 py-2.5 bg-[var(--surface)] border border-[var(--border)] rounded-[10px] text-[13px] leading-relaxed text-[var(--ink)] focus:outline-none focus:border-[var(--acc)] resize-y"
        />

        <div className="flex flex-wrap gap-1">
          {CHIPS_VARIAVEIS.map((v) => (
            <button
              key={v.chave}
              type="button"
              onClick={() => inserir(v.chave)}
              title={`${v.rotulo} — ex.: ${v.exemplo}`}
              className="text-[11px] px-2 py-1 rounded-md bg-[var(--bg-subtle)] border border-[var(--border)] text-[var(--ink-muted)] hover:border-[var(--acc-border)] hover:text-[var(--acc)] transition-colors font-mono"
            >
              {v.chave}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {alterado && (
            <button
              type="button"
              onClick={() => onTextoChange(modeloSel!.texto)}
              className="inline-flex items-center gap-1 text-[12px] text-[var(--ink-faint)] hover:text-[var(--ink)]"
            >
              <RotateCcw className="w-3 h-3" /> Desfazer
            </button>
          )}
          {podeEditarModelos && texto.trim() && (
            <>
              {alterado && modeloSel && typeof modeloSel.id === 'number' && (
                <button
                  type="button"
                  disabled={salvando}
                  onClick={() => salvar(false)}
                  className="inline-flex items-center gap-1 text-[12px] text-[var(--acc)] hover:underline disabled:opacity-50"
                >
                  <Save className="w-3 h-3" /> Salvar no modelo
                </button>
              )}
              <button
                type="button"
                disabled={salvando}
                onClick={() => salvar(true)}
                className="inline-flex items-center gap-1 text-[12px] text-[var(--acc)] hover:underline disabled:opacity-50"
              >
                <Plus className="w-3 h-3" /> Salvar como novo modelo
              </button>
            </>
          )}
          {aviso && (
            <span className={cn('text-[12px]', aviso.tipo === 'ok' ? 'text-[var(--success)]' : 'text-[var(--danger)]')}>
              {aviso.msg}
            </span>
          )}
        </div>

        <button
          type="button"
          onClick={() => setMostrarVars((v) => !v)}
          className="flex items-center gap-1.5 text-[12px] font-medium text-[var(--ink-faint)] hover:text-[var(--ink)]"
        >
          <SlidersHorizontal className="w-3.5 h-3.5" />
          Valores das variáveis
          {mostrarVars ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
        </button>
        {mostrarVars && (
          <div className="grid grid-cols-2 gap-2">
            <label className="text-[11px] text-[var(--ink-ghost)]">
              Desconto (%)
              <input className={inputCls} value={vars.desconto} onChange={(e) => onVarsChange({ desconto: e.target.value })} />
            </label>
            <label className="text-[11px] text-[var(--ink-ghost)]">
              Validade
              <input className={inputCls} value={vars.validade} onChange={(e) => onVarsChange({ validade: e.target.value })} />
            </label>
            <label className="text-[11px] text-[var(--ink-ghost)]">
              Horário
              <input className={inputCls} value={vars.hora} onChange={(e) => onVarsChange({ hora: e.target.value })} />
            </label>
            <label className="text-[11px] text-[var(--ink-ghost)]">
              Telefone da loja
              <input className={inputCls} value={vars.telefoneLoja} onChange={(e) => onVarsChange({ telefoneLoja: e.target.value })} />
            </label>
            <label className="text-[11px] text-[var(--ink-ghost)] col-span-2">
              Seu nome (variável {'{vendedor}'})
              <input className={inputCls} value={vars.vendedor} onChange={(e) => onVarsChange({ vendedor: e.target.value })} />
            </label>
            <p className="col-span-2 text-[11px] text-[var(--ink-ghost)]">Ficam salvos neste navegador, por loja.</p>
          </div>
        )}

        {texto.trim() && (
          <div>
            <div className="text-[11px] font-medium text-[var(--ink-ghost)] mb-1">Como o cliente vai ver</div>
            <div className="bg-[#dcf8c6]/60 border border-green-200 rounded-xl rounded-tl-sm px-3 py-2 text-[13px] leading-relaxed text-[var(--ink)] whitespace-pre-wrap max-h-[220px] overflow-y-auto">
              {preview}
            </div>
          </div>
        )}
      </div>
    </Card>
  )
}
