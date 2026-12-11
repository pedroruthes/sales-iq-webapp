import { useEffect, useState } from 'react'
import axios from 'axios'
import { Check, RotateCcw, Save } from 'lucide-react'
import { Button, Card } from '@/components/ui'
import { cn } from '@/lib/utils'
import type { CrmConfig, CrmCtx } from '../types'
import { Campo } from './CrmWidgets'

const CAMPOS: {
  chave: keyof CrmConfig
  label: string
  hint: string
  sufixo?: string
  min: number
  max: number
}[] = [
  { chave: 'janelaRetornoDias', label: 'Janela de retorno', sufixo: 'dias', min: 1, max: 90,
    hint: 'Cliente contatado que compra em até X dias conta como retorno (meta de retornos).' },
  { chave: 'gapReativacaoDias', label: 'Dias sem comprar para ser "reativado"', sufixo: 'dias', min: 1, max: 365,
    hint: 'Compra após tantos dias parado conta como cliente reativado.' },
  { chave: 'diasInativoPadrao', label: 'Inativo a partir de', sufixo: 'dias', min: 1, max: 1000,
    hint: 'Filtro padrão da lista de inativos e da distribuição.' },
  { chave: 'diasRecontato', label: 'Intervalo para recontato', sufixo: 'dias', min: 1, max: 60,
    hint: 'Quem foi contatado há menos tempo é pulado nas distribuições.' },
  { chave: 'descontoPadrao', label: 'Desconto padrão', sufixo: '%', min: 0, max: 100,
    hint: 'Valor usado na variável {desconto} dos modelos de mensagem.' },
]

const PADRAO: CrmConfig = {
  janelaRetornoDias: 15,
  gapReativacaoDias: 45,
  diasInativoPadrao: 90,
  diasRecontato: 7,
  descontoPadrao: 15,
  telefoneLoja: '',
}

const inputParam =
  'w-full max-w-[140px] h-8 px-2.5 pr-10 bg-[var(--surface)] border border-[var(--border)] rounded-lg text-[13px] text-[var(--ink)] placeholder:text-[var(--ink-ghost)] focus:outline-none focus:border-[var(--acc)] disabled:opacity-60 disabled:bg-[var(--bg-subtle)] [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none'

export function ConfigParametros({ ctx }: { ctx: CrmCtx }) {
  const [form, setForm] = useState<CrmConfig>(ctx.config)
  const [salvando, setSalvando] = useState(false)
  const [msg, setMsg] = useState<{ ok: boolean; texto: string } | null>(null)

  useEffect(() => { setForm(ctx.config) }, [ctx.config])

  const alterado = JSON.stringify(form) !== JSON.stringify(ctx.config)
  const editavel = ctx.perm.editarConfig

  const salvar = async () => {
    setSalvando(true)
    setMsg(null)
    try {
      await axios.put('/api/crm/config', form, { params: { filiais: ctx.lojaId } })
      ctx.recarregarConfig()
      setMsg({ ok: true, texto: 'Parâmetros salvos.' })
    } catch {
      setMsg({ ok: false, texto: 'Não foi possível salvar os parâmetros.' })
    }
    setSalvando(false)
  }

  return (
    <Card padding="sm">
      <div className="mb-4">
        <h3 className="text-[14px] font-semibold text-[var(--ink)]">Parâmetros do CRM</h3>
        <p className="text-[12px] text-[var(--ink-ghost)] mt-0.5">
          Regras que valem para todas as lojas do grupo: como medir retorno, reativação e quando recontatar.
        </p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-x-5 gap-y-3.5 max-w-[920px]">
        {CAMPOS.map((c) => (
          <Campo key={c.chave} label={c.label} hint={c.hint}>
            <div className="relative w-fit">
              <input
                type="number" min={c.min} max={c.max} disabled={!editavel}
                value={String(form[c.chave] ?? '')}
                onChange={(e) => setForm((f) => ({ ...f, [c.chave]: e.target.value === '' ? ('' as unknown as number) : Number(e.target.value) }))}
                className={inputParam}
              />
              {c.sufixo && (
                <span className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[11px] text-[var(--ink-ghost)] pointer-events-none">
                  {c.sufixo}
                </span>
              )}
            </div>
          </Campo>
        ))}
        <Campo label="Telefone da loja" hint="Usado na variável {telefone_loja} das mensagens." className="sm:col-span-2 lg:col-span-1">
          <input
            type="text" disabled={!editavel} value={form.telefoneLoja ?? ''} placeholder="(11) 99999-9999"
            onChange={(e) => setForm((f) => ({ ...f, telefoneLoja: e.target.value }))}
            className={cn(inputParam, 'max-w-[200px] pr-2.5')}
          />
        </Campo>
      </div>

      {editavel && (
        <div className="flex items-center gap-2 mt-5 pt-4 border-t border-[var(--border)]">
          <Button variant="primary" size="sm" onClick={() => void salvar()} loading={salvando} disabled={!alterado}>
            <Save className="w-4 h-4" /> Salvar parâmetros
          </Button>
          <Button variant="ghost" size="sm" onClick={() => setForm(PADRAO)}>
            <RotateCcw className="w-4 h-4" /> Restaurar padrão
          </Button>
          {msg && (
            <span className={`text-[12px] inline-flex items-center gap-1 ${msg.ok ? 'text-[var(--success)]' : 'text-[var(--danger)]'}`}>
              {msg.ok && <Check className="w-3.5 h-3.5" />} {msg.texto}
            </span>
          )}
        </div>
      )}
    </Card>
  )
}
