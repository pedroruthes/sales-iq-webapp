import type { ReactNode } from 'react'
import { MessageCircle, Mail, Phone, Check } from 'lucide-react'
import { cn, fmt, upperNome } from '@/lib/utils'
import {
  aplicarVariaveis, formatarAniversario, formatarTelefone, linkEmail, linkWhatsapp, separarAssunto,
  type CrmVariaveis,
} from '../lib/mensagem'

/** Cliente a ser contatado, já normalizado (vem das listas do CRM ou da fila da campanha). */
export type ContatoCliente = {
  codigo: string
  nome: string
  ddd?: string | null
  celular?: string | null
  email?: string | null
  diasSemCompra?: number | null
  conceito?: string | null
  totalGasto?: number | null
  aniversario?: string | null
}

export type CanalContato = 'whatsapp' | 'email' | 'telefone'

type Props = {
  cliente: ContatoCliente
  /** Texto do modelo, com variáveis. Vazio = abre a conversa sem mensagem pronta. */
  modelo?: string
  loja?: string
  vendedor?: string
  vars: CrmVariaveis
  jaContatado?: boolean
  selecionado?: boolean
  onSelecionar?: (v: boolean) => void
  /** Chamado ao usar um canal. A navegação para o WhatsApp/e-mail já foi aberta. */
  onContato?: (canal: CanalContato) => void
  /** Conteúdo extra entre os dados e as ações (status, motivo, observação...) */
  extra?: ReactNode
  /** Botões adicionais à direita */
  acoes?: ReactNode
}

export function ContatoRow({
  cliente: c, modelo = '', loja, vendedor, vars, jaContatado, selecionado, onSelecionar, onContato, extra, acoes,
}: Props) {
  const temFone = !!(c.celular ?? '').replace(/\D/g, '')
  const dias = c.diasSemCompra ?? null
  const sev = dias != null && dias > 180 ? 'danger' : dias != null && dias > 90 ? 'warn' : 'neutral'
  const texto = aplicarVariaveis(modelo, { nome: c.nome, diasSemCompra: dias }, loja ?? '', vars, vendedor)
  const nome1 = (c.nome ?? '').trim().split(/\s+/)[0] ?? ''

  const abrirWhatsapp = () => {
    window.open(linkWhatsapp(c.ddd, c.celular, texto), '_blank', 'noopener')
    onContato?.('whatsapp')
  }
  const abrirEmail = () => {
    const { assunto, corpo } = separarAssunto(texto, `Olá ${nome1}!`)
    window.open(linkEmail(c.email!, assunto, corpo), '_blank', 'noopener')
    onContato?.('email')
  }
  const ligar = () => {
    window.open(`tel:+${(c.ddd ?? '').replace(/\D/g, '')}${(c.celular ?? '').replace(/\D/g, '')}`, '_self')
    onContato?.('telefone')
  }

  return (
    <div
      className={cn(
        'flex items-center gap-3 py-2.5 px-2 -mx-2 border-b border-[var(--border)] last:border-0 rounded-lg transition-colors hover:bg-[var(--bg-subtle)]',
        selecionado && 'bg-[var(--acc-pale)]/50'
      )}
    >
      {onSelecionar && (
        <input
          type="checkbox"
          checked={!!selecionado}
          onChange={(e) => onSelecionar(e.target.checked)}
          aria-label={`Selecionar ${c.nome}`}
          className="w-4 h-4 accent-[var(--acc)] shrink-0"
        />
      )}
      <div className="w-8 h-8 rounded-full bg-[var(--acc-pale)] flex items-center justify-center text-[12px] font-medium text-[var(--acc)] shrink-0">
        {upperNome(c.nome).charAt(0)}
      </div>
      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-2 min-w-0">
          <span className="text-[13px] font-medium text-[var(--ink)] truncate">{upperNome(c.nome)}</span>
          {jaContatado && (
            <span className="text-[10px] px-1.5 py-0.5 rounded-full bg-[var(--success-bg)] text-[var(--success)] border border-green-200 shrink-0 inline-flex items-center gap-1">
              <Check className="w-2.5 h-2.5" /> contatado
            </span>
          )}
        </div>
        <div className="text-[12px] text-[var(--ink-ghost)] flex items-center gap-x-2 gap-y-0.5 flex-wrap">
          {dias != null && (
            <span className={cn(sev === 'danger' ? 'text-[var(--danger)]' : sev === 'warn' ? 'text-[var(--warn)]' : '')}>
              {dias}d sem comprar
            </span>
          )}
          {c.conceito && <span>· {c.conceito}</span>}
          {!!c.totalGasto && <span>· {fmt.currencyShort(c.totalGasto)}</span>}
          {c.aniversario && <span>· aniv. {formatarAniversario(c.aniversario)}</span>}
          {temFone && <span className="hidden md:inline">· {formatarTelefone(c.ddd, c.celular)}</span>}
          {!temFone && !c.email && <span className="text-[var(--warn)]">· sem telefone/e-mail</span>}
        </div>
        {extra}
      </div>
      <div className="flex items-center gap-1.5 shrink-0">
        {temFone && (
          <button
            type="button"
            onClick={abrirWhatsapp}
            title="Chamar no WhatsApp"
            className="w-8 h-8 flex items-center justify-center rounded-lg bg-green-100 hover:bg-green-200 text-green-700 transition-colors"
          >
            <MessageCircle className="w-4 h-4" />
          </button>
        )}
        {temFone && (
          <button
            type="button"
            onClick={ligar}
            title="Ligar"
            className="w-8 h-8 hidden sm:flex items-center justify-center rounded-lg bg-[var(--bg-subtle)] hover:bg-[var(--border)] text-[var(--ink-faint)] transition-colors"
          >
            <Phone className="w-4 h-4" />
          </button>
        )}
        {c.email && (
          <button
            type="button"
            onClick={abrirEmail}
            title="Enviar e-mail"
            className="w-8 h-8 flex items-center justify-center rounded-lg bg-[var(--acc-pale)] hover:bg-[var(--acc)] hover:text-white text-[var(--acc)] transition-colors"
          >
            <Mail className="w-4 h-4" />
          </button>
        )}
        {acoes}
      </div>
    </div>
  )
}
