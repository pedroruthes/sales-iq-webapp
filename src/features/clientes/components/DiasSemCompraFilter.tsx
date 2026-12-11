import { useState } from 'react'
import { Check, ChevronDown, Clock3 } from 'lucide-react'
import { cn } from '@/lib/utils'

export type DiasRange = {
  diasMin: number
  diasMax: number
  presetId: string
}

export const DIAS_PRESETS: {
  id: string
  label: string
  diasMin: number
  diasMax: number
}[] = [
  { id: '30', label: '30 dias ou mais', diasMin: 30, diasMax: 9999 },
  { id: '45', label: '45 dias ou mais', diasMin: 45, diasMax: 9999 },
  { id: '60', label: '60 dias ou mais', diasMin: 60, diasMax: 9999 },
  { id: '90', label: '90 dias ou mais', diasMin: 90, diasMax: 9999 },
  { id: '120', label: '120 dias ou mais', diasMin: 120, diasMax: 9999 },
  { id: '180', label: '180 dias ou mais', diasMin: 180, diasMax: 9999 },
  { id: '45-90', label: 'Entre 45 e 90 dias', diasMin: 45, diasMax: 90 },
  { id: '90-180', label: 'Entre 90 e 180 dias', diasMin: 90, diasMax: 180 },
]

export const DEFAULT_DIAS_RANGE: DiasRange = {
  presetId: '60',
  diasMin: 60,
  diasMax: 9999,
}

export function labelDiasRange(r: DiasRange): string {
  const preset = DIAS_PRESETS.find((p) => p.id === r.presetId)
  if (preset && r.presetId !== 'custom') return preset.label
  if (r.diasMax >= 9999) return `${r.diasMin}d+ sem compra`
  return `${r.diasMin}–${r.diasMax}d sem compra`
}

interface Props {
  value: DiasRange
  onChange: (v: DiasRange) => void
  className?: string
  /** Altura/estilo alinhados aos inputs compactos do CRM (h-9) */
  compact?: boolean
}

/** Select de dias sem compra no mesmo padrão do FiltroBar (opções + personalizado). */
export function DiasSemCompraFilter({ value, onChange, className, compact }: Props) {
  const [open, setOpen] = useState(false)
  const [customMin, setCustomMin] = useState(String(value.diasMin || 60))
  const [customMax, setCustomMax] = useState(
    value.diasMax >= 9999 ? '' : String(value.diasMax)
  )

  const isCustom = value.presetId === 'custom'
  const customInvalido = (() => {
    const min = parseInt(customMin, 10)
    const max = customMax.trim() === '' ? 9999 : parseInt(customMax, 10)
    if (!Number.isFinite(min) || min < 1) return true
    if (!Number.isFinite(max) || max < 1) return true
    return max < min
  })()

  const aplicarCustom = () => {
    const min = Math.max(1, parseInt(customMin, 10) || 1)
    const maxRaw = customMax.trim() === '' ? 9999 : parseInt(customMax, 10)
    const max = Number.isFinite(maxRaw) && maxRaw > 0 ? maxRaw : 9999
    if (max < min) return
    onChange({
      presetId: 'custom',
      diasMin: min,
      diasMax: max,
    })
    setOpen(false)
  }

  return (
    <div className={cn('relative', className)}>
      <button
        type="button"
        onClick={() => {
          setOpen((v) => !v)
          setCustomMin(String(value.diasMin || 60))
          setCustomMax(value.diasMax >= 9999 ? '' : String(value.diasMax))
        }}
        className={cn(
          'filter-trigger',
          compact && '!h-9 !px-3 !text-[13px] !rounded-[10px] !shadow-none'
        )}
      >
        <Clock3 className="w-3.5 h-3.5 text-[var(--ink-ghost)]" />
        <span className="font-medium max-w-[200px] truncate">{labelDiasRange(value)}</span>
        <ChevronDown className={cn('w-3.5 h-3.5 text-[var(--ink-ghost)] transition-transform', open && 'rotate-180')} />
      </button>

      {open && (
        <>
          <div className="fixed inset-0 z-10" onClick={() => setOpen(false)} />
          <div className="absolute right-0 top-full mt-1.5 w-[280px] max-w-[calc(100vw-1.5rem)] bg-[var(--surface)] border border-[var(--border)] rounded-xl shadow-card2 z-20 flex flex-col max-h-[min(420px,70vh)] overflow-hidden">
            <div className="overflow-y-auto py-1.5 min-h-0 flex-1">
              {DIAS_PRESETS.map((op) => (
                <button
                  type="button"
                  key={op.id}
                  onClick={() => {
                    onChange({ presetId: op.id, diasMin: op.diasMin, diasMax: op.diasMax })
                    setOpen(false)
                  }}
                  className={cn(
                    'flex items-center justify-between w-full px-3.5 py-2.5 text-[13px] transition-colors text-left',
                    value.presetId === op.id
                      ? 'bg-[var(--acc-pale)] text-[var(--acc)] font-medium'
                      : 'text-[var(--ink-muted)] hover:bg-[var(--bg-subtle)]'
                  )}
                >
                  {op.label}
                  {value.presetId === op.id && <Check className="w-3.5 h-3.5 shrink-0" />}
                </button>
              ))}
            </div>

            <div className="border-t border-[var(--border)] pt-2 px-3 pb-2.5 shrink-0 bg-[var(--surface)]">
              <div className={cn('text-[12px] mb-1.5 font-medium', isCustom ? 'text-[var(--acc)]' : 'text-[var(--ink-ghost)]')}>
                Personalizado
              </div>
              <div className="flex flex-col gap-1.5">
                <label className="flex items-center gap-2 text-[12px] text-[var(--ink-muted)]">
                  <span className="w-8 shrink-0">De</span>
                  <input
                    type="number"
                    min={1}
                    value={customMin}
                    onChange={(e) => setCustomMin(e.target.value)}
                    className="input-base !h-8 !text-[12px] flex-1 min-w-0"
                  />
                  <span className="text-[var(--ink-ghost)] shrink-0">dias</span>
                </label>
                <label className="flex items-center gap-2 text-[12px] text-[var(--ink-muted)]">
                  <span className="w-8 shrink-0">Até</span>
                  <input
                    type="number"
                    min={1}
                    placeholder="∞"
                    value={customMax}
                    onChange={(e) => setCustomMax(e.target.value)}
                    className={cn('input-base !h-8 !text-[12px] flex-1 min-w-0', customInvalido && '!border-[var(--danger)]')}
                  />
                  <span className="text-[var(--ink-ghost)] shrink-0">dias</span>
                </label>
                {customInvalido && (
                  <span className="text-[11px] text-[var(--danger)]">
                    O máximo não pode ser menor que o mínimo
                  </span>
                )}
                <button
                  type="button"
                  disabled={customInvalido || !customMin}
                  onClick={aplicarCustom}
                  className="mt-1 h-8 rounded-lg text-[12px] font-medium bg-[var(--acc)] text-white disabled:opacity-40 hover:opacity-90"
                >
                  Aplicar filtro
                </button>
              </div>
            </div>
          </div>
        </>
      )}
    </div>
  )
}
