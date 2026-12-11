import { useMemo } from 'react'
import { MessageSquareText, SlidersHorizontal, Target } from 'lucide-react'
import { cn } from '@/lib/utils'
import type { CrmCtx } from '../types'
import { ConfigMetas } from './ConfigMetas'
import { ConfigParametros } from './ConfigParametros'
import { CrmModelosPanel } from './CrmModelosPanel'

export type SecaoConfig = 'metas' | 'modelos' | 'parametros'

export function secoesConfig(perm: CrmCtx['perm']) {
  return [
    { id: 'metas' as const, label: 'Metas', desc: 'Contatos e retornos por mês', icon: Target, visivel: perm.metasLoja || perm.metasVendedor },
    { id: 'modelos' as const, label: 'Modelos de mensagem', desc: 'Textos de WhatsApp e e-mail', icon: MessageSquareText, visivel: perm.editarModelos },
    { id: 'parametros' as const, label: 'Parâmetros', desc: 'Regras de retorno e recontato', icon: SlidersHorizontal, visivel: perm.editarConfig },
  ].filter((s) => s.visivel)
}

export function ConfigTab({ ctx, secao, onSecao }: { ctx: CrmCtx; secao: string; onSecao: (s: SecaoConfig) => void }) {
  const secoes = useMemo(() => secoesConfig(ctx.perm), [ctx.perm])
  const atual = (secoes.find((s) => s.id === secao) ?? secoes[0])?.id

  return (
    <div className="grid grid-cols-1 lg:grid-cols-[230px_minmax(0,1fr)] gap-4 items-start">
      <nav className="flex lg:flex-col gap-2 overflow-x-auto">
        {secoes.map((s) => {
          const Icon = s.icon
          const ativo = atual === s.id
          return (
            <button
              key={s.id}
              type="button"
              onClick={() => onSecao(s.id)}
              className={cn(
                'flex items-center gap-3 text-left p-3 rounded-[14px] border transition-all shrink-0 lg:shrink lg:w-full',
                ativo
                  ? 'bg-[var(--acc-pale)] border-[var(--acc-border)] shadow-[var(--shadow-card2)]'
                  : 'bg-[var(--surface)] border-[var(--border)] hover:border-[var(--acc-border)]'
              )}
            >
              <div className={cn('w-9 h-9 rounded-lg flex items-center justify-center shrink-0', ativo ? 'bg-[var(--acc)] text-white' : 'bg-[var(--bg-subtle)] text-[var(--ink-faint)]')}>
                <Icon className="w-4 h-4" />
              </div>
              <div className="min-w-0">
                <div className={cn('text-[13px] font-medium whitespace-nowrap', ativo ? 'text-[var(--acc)]' : 'text-[var(--ink)]')}>{s.label}</div>
                <div className="text-[11px] text-[var(--ink-ghost)] hidden lg:block">{s.desc}</div>
              </div>
            </button>
          )
        })}
      </nav>

      <div className="min-w-0">
        {atual === 'metas' && <ConfigMetas ctx={ctx} />}
        {atual === 'modelos' && <CrmModelosPanel ctx={ctx} />}
        {atual === 'parametros' && <ConfigParametros ctx={ctx} />}
      </div>
    </div>
  )
}
