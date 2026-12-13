import type { ReactNode } from 'react'
import { AlertTriangle } from 'lucide-react'
import { Button, Modal } from '@/components/ui'
import { cn } from '@/lib/utils'
import { corDe, resultadoDe } from '../lib/crmUi'

/** Confirmação padrão do CRM (substitui o confirm() do navegador) */
export function ConfirmModal({
  open, titulo, descricao, confirmar = 'Excluir', carregando, onConfirm, onClose,
}: {
  open: boolean
  titulo: string
  descricao: ReactNode
  confirmar?: string
  carregando?: boolean
  onConfirm: () => void
  onClose: () => void
}) {
  return (
    <Modal
      open={open}
      onClose={onClose}
      size="sm"
      zIndex={70}
      title={titulo}
      footer={
        <>
          <Button variant="secondary" size="md" onClick={onClose} disabled={carregando}>Cancelar</Button>
          <Button variant="danger" size="md" onClick={onConfirm} loading={carregando}>{confirmar}</Button>
        </>
      }
    >
      <div className="flex items-start gap-3">
        <div className="w-9 h-9 rounded-xl bg-red-50 text-red-600 flex items-center justify-center shrink-0">
          <AlertTriangle className="w-5 h-5" />
        </div>
        <div className="text-[13px] text-[var(--ink-muted)] leading-relaxed pt-1">{descricao}</div>
      </div>
    </Modal>
  )
}

/** Selo colorido do resultado do contato */
export function ResultadoBadge({ resultado, className }: { resultado?: string | null; className?: string }) {
  const r = resultadoDe(resultado)
  if (!r) return null
  const cor = corDe(r.cor)
  const Icon = r.icon
  return (
    <span className={cn(
      'inline-flex items-center gap-1 text-[11px] font-medium px-2 py-0.5 rounded-md border whitespace-nowrap',
      cor.soft, cor.border, className
    )}>
      <Icon className="w-3 h-3" /> {r.label}
    </span>
  )
}

/** Grupo de botões segmentados (filtros rápidos) */
export function Chips<T extends string>({
  value, onChange, opcoes, className,
}: {
  value: T
  onChange: (v: T) => void
  opcoes: { id: T; label: string; count?: number }[]
  className?: string
}) {
  return (
    <div className={cn('flex items-center gap-1 flex-wrap', className)}>
      {opcoes.map((o) => (
        <button
          key={o.id}
          type="button"
          onClick={() => onChange(o.id)}
          className={cn(
            'inline-flex items-center gap-1.5 h-9 px-3 rounded-[10px] text-[12px] font-medium border transition-colors',
            value === o.id
              ? 'bg-[var(--acc)] border-[var(--acc)] text-white'
              : 'bg-[var(--surface)] border-[var(--border)] text-[var(--ink-muted)] hover:border-[var(--acc-border)] hover:text-[var(--acc)]'
          )}
        >
          {o.label}
          {o.count != null && (
            <span className={cn(
              'text-[11px] px-1.5 rounded-md',
              value === o.id ? 'bg-white/20' : 'bg-[var(--bg-subtle)] text-[var(--ink-ghost)]'
            )}>
              {o.count}
            </span>
          )}
        </button>
      ))}
    </div>
  )
}

export function Avatar({ nome, className }: { nome: string; className?: string }) {
  return (
    <div className={cn(
      'w-8 h-8 rounded-full bg-[var(--acc-pale)] flex items-center justify-center text-[12px] font-semibold text-[var(--acc)] shrink-0',
      className
    )}>
      {(nome || '?').trim().charAt(0).toLocaleUpperCase('pt-BR')}
    </div>
  )
}

export function Vazio({ icon: Icon, titulo, texto, acao }: {
  icon: React.ComponentType<{ className?: string }>
  titulo: string
  texto?: string
  acao?: ReactNode
}) {
  return (
    <div className="py-10 text-center">
      <Icon className="w-8 h-8 text-[var(--ink-ghost)] mx-auto mb-3 opacity-40" />
      <div className="text-[14px] font-medium text-[var(--ink)]">{titulo}</div>
      {texto && <div className="text-[13px] text-[var(--ink-ghost)] mt-1 max-w-md mx-auto">{texto}</div>}
      {acao && <div className="mt-4">{acao}</div>}
    </div>
  )
}

/** Campo com rótulo no padrão compacto das telas de configuração */
export function Campo({ label, hint, children, className }: {
  label: string
  hint?: string
  children: ReactNode
  className?: string
}) {
  return (
    <label className={cn('block', className)}>
      <span className="text-[12px] font-medium text-[var(--ink-faint)] mb-1 block">{label}</span>
      {children}
      {hint && <span className="text-[11px] text-[var(--ink-ghost)] mt-1 block">{hint}</span>}
    </label>
  )
}

export const inputCompacto =
  'w-full h-9 px-3 bg-[var(--surface)] border border-[var(--border)] rounded-[10px] text-[13px] text-[var(--ink)] placeholder:text-[var(--ink-ghost)] focus:outline-none focus:border-[var(--acc)] disabled:opacity-60 disabled:bg-[var(--bg-subtle)]'

/** Select compacto com seta afastada da borda direita */
export const selectCompacto =
  'w-full h-9 pl-3 pr-9 bg-[var(--surface)] border border-[var(--border)] rounded-[10px] text-[13px] text-[var(--ink)] focus:outline-none focus:border-[var(--acc)] disabled:opacity-60 disabled:bg-[var(--bg-subtle)] appearance-none bg-[length:14px] bg-[right_0.7rem_center] bg-no-repeat'

export const SELECT_ARROW_BG =
  "url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='14' height='14' viewBox='0 0 24 24' fill='none' stroke='%239a97a8' stroke-width='2.5' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpolyline points='6 9 12 15 18 9'/%3E%3C/svg%3E\")"
