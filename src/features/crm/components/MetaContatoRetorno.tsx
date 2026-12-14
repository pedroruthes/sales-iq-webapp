import { useEffect, useState } from 'react'
import axios from 'axios'
import { Target, Settings2 } from 'lucide-react'
import { Card, SectionTitle } from '@/components/ui'
import { fmt, cn, upperNome } from '@/lib/utils'
import type { CrmMetasContato, CrmMetaLinha, CrmPeriodo } from '@/lib/queries/crm'

type Periodo = 'dia' | 'semana' | 'mes'

const PERIODOS: { id: Periodo; label: string }[] = [
  { id: 'dia', label: 'Hoje' },
  { id: 'semana', label: 'Semana' },
  { id: 'mes', label: 'Mês' },
]

function pct(realizado: number, meta: number): number | null {
  return meta > 0 ? (realizado / meta) * 100 : null
}

function corPct(p: number | null) {
  if (p == null) return 'text-[var(--ink-ghost)]'
  if (p >= 100) return 'text-[var(--success)]'
  if (p >= 80) return 'text-[var(--acc)]'
  return 'text-[var(--danger)]'
}

function bgPct(p: number | null) {
  if (p == null) return 'bg-[var(--border)]'
  if (p >= 100) return 'bg-[var(--success)]'
  if (p >= 80) return 'bg-[var(--acc)]'
  return 'bg-[var(--warn)]'
}

function arred(n: number) {
  return n % 1 === 0 ? fmt.number(n) : fmt.number(n, 1)
}

function Barra({ realizado, meta }: { realizado: number; meta: number }) {
  const p = pct(realizado, meta)
  return (
    <div className="h-1.5 rounded-full bg-[var(--bg-subtle)] overflow-hidden w-full">
      <div className={cn('h-full rounded-full transition-all', bgPct(p))} style={{ width: `${Math.min(p ?? 0, 100)}%` }} />
    </div>
  )
}

function RitmoBadge({ ritmo }: { ritmo: number | null }) {
  if (ritmo == null) return null
  return (
    <span className={cn(
      'text-[11px] px-2 py-0.5 rounded-md border whitespace-nowrap font-medium',
      ritmo >= 100 ? 'bg-green-50 text-green-700 border-green-200'
        : ritmo >= 80 ? 'bg-[var(--acc-pale)] text-[var(--acc)] border-[var(--acc-border)]'
          : 'bg-red-50 text-red-700 border-red-200'
    )}>
      {ritmo >= 100 ? 'No ritmo' : `${fmt.number(ritmo)}% do ritmo`}
    </span>
  )
}

/** Situação do mês frente ao ritmo esperado até hoje */
function ritmoMes(l: CrmMetaLinha) {
  const alvos = [
    l.metaContatos.mes > 0 ? l.contatos.mes / Math.max(l.esperadoContatos, 1) : null,
    l.metaRetornos.mes > 0 ? l.retornos.mes / Math.max(l.esperadoRetornos, 1) : null,
  ].filter((x): x is number => x != null)
  if (!alvos.length) return null
  return Math.min(...alvos) * 100
}

function MiniMetrica({ label, real, meta }: { label: string; real: number; meta: number }) {
  const p = pct(real, meta)
  return (
    <div className="min-w-[140px] flex-1">
      <div className="flex items-baseline justify-between gap-2 text-[12px]">
        <span className="text-[var(--ink-ghost)]">{label}</span>
        <span className="tabular-nums">
          <span className={cn('font-semibold', corPct(p))}>{fmt.number(real)}</span>
          <span className="text-[var(--ink-ghost)]">/{meta > 0 ? arred(meta) : '—'}</span>
        </span>
      </div>
      <div className="mt-1"><Barra realizado={real} meta={meta} /></div>
    </div>
  )
}

function CardLoja({
  l,
  v,
}: {
  l: CrmMetaLinha
  v: (p: CrmPeriodo) => number
}) {
  const ritmo = ritmoMes(l)
  return (
    <div className="w-full border border-[var(--border)] rounded-xl px-3 py-2.5 flex flex-col sm:flex-row sm:items-center gap-2 sm:gap-4">
      <div className="min-w-0 sm:w-[180px] shrink-0">
        <div className="text-[13px] font-semibold text-[var(--ink)] truncate">{l.nomeFilial}</div>
        <RitmoBadge ritmo={ritmo} />
      </div>
      <div className="flex-1 flex flex-col sm:flex-row gap-2 sm:gap-4 min-w-0">
        <MiniMetrica label="Contatos" real={v(l.contatos)} meta={v(l.metaContatos)} />
        <MiniMetrica label="Retornos" real={v(l.retornos)} meta={v(l.metaRetornos)} />
      </div>
    </div>
  )
}

function CardVendedor({
  vd,
  v,
}: {
  vd: CrmMetaLinha & { codigoVendedor: string; nomeVendedor: string }
  v: (p: CrmPeriodo) => number
}) {
  const ritmo = ritmoMes(vd)
  const pCont = pct(v(vd.contatos), v(vd.metaContatos))
  const pRet = pct(v(vd.retornos), v(vd.metaRetornos))

  return (
    <div className="w-full px-1 py-2 flex flex-col sm:flex-row sm:items-center gap-2 sm:gap-4 border-b border-[var(--border)] last:border-0">
      <div className="min-w-0 sm:w-[180px] shrink-0">
        <div className="text-[13px] font-medium text-[var(--ink)] truncate">{upperNome(vd.nomeVendedor)}</div>
        <div className="text-[11px] text-[var(--ink-ghost)] truncate">{vd.nomeFilial}</div>
      </div>
      <div className="flex-1 flex gap-4 min-w-0">
        <span className="text-[12px] tabular-nums text-[var(--ink-muted)]">
          Contatos <span className={cn('font-semibold', corPct(pCont))}>{fmt.number(v(vd.contatos))}</span>
          <span className="text-[var(--ink-ghost)]">/{v(vd.metaContatos) > 0 ? arred(v(vd.metaContatos)) : '—'}</span>
        </span>
        <span className="text-[12px] tabular-nums text-[var(--ink-muted)]">
          Retornos <span className={cn('font-semibold', corPct(pRet))}>{fmt.number(v(vd.retornos))}</span>
          <span className="text-[var(--ink-ghost)]">/{v(vd.metaRetornos) > 0 ? arred(v(vd.metaRetornos)) : '—'}</span>
        </span>
        <span className={cn('text-[12px] font-medium tabular-nums ml-auto', corPct(ritmo))}>
          {ritmo != null ? `${fmt.number(ritmo)}%` : ''}
        </span>
      </div>
    </div>
  )
}

export function MetaContatoRetorno({
  filiais, versao = 0, onConfigurarMetas,
}: { filiais: string[]; versao?: number; onConfigurarMetas?: () => void }) {
  const [dados, setDados] = useState<CrmMetasContato | null>(null)
  const [carregando, setCarregando] = useState(true)
  const [periodo, setPeriodo] = useState<Periodo>('dia')
  const chave = filiais.join(',')

  useEffect(() => {
    if (!chave) { setDados(null); setCarregando(false); return }
    setCarregando(prev => prev || !dados)
    axios.get('/api/crm/metas', { params: { filiais: chave } })
      .then(r => setDados(r.data ?? null))
      .catch(() => {
        setDados({
          referencia: new Date().toISOString().slice(0, 10),
          inicioMes: '',
          inicioSemana: '',
          janelaRetornoDias: 7,
          diasUteis: { mes: 0, semana: 0, ateHoje: 0 },
          lojas: [],
          vendedores: [],
        })
      })
      .finally(() => setCarregando(false))
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [chave, versao])

  const v = (p: CrmPeriodo) => p[periodo]
  const lojas = dados?.lojas ?? []
  const vendedores = dados?.vendedores ?? []
  const semMeta = lojas.every(l => !l.metaContatos.mes && !l.metaRetornos.mes)

  return (
    <Card padding="sm">
      <div className="flex items-center justify-between gap-3 mb-3 flex-wrap">
        <SectionTitle label="Meta de contato e retorno" icon={Target} className="mb-0 flex-1 min-w-[200px]" />
        <div className="flex items-center gap-2 flex-wrap">
          {onConfigurarMetas && (
            <button
              type="button"
              onClick={onConfigurarMetas}
              className="inline-flex items-center gap-1.5 h-8 px-3 rounded-lg border border-[var(--border)] text-[12px] font-medium text-[var(--ink-muted)] hover:border-[var(--acc-border)] hover:text-[var(--acc)] transition-colors"
            >
              <Settings2 className="w-3.5 h-3.5" /> Configurar metas
            </button>
          )}
          <div className="flex items-center gap-1 bg-[var(--bg-subtle)] p-1 rounded-lg">
            {PERIODOS.map(p => (
              <button
                key={p.id}
                type="button"
                onClick={() => setPeriodo(p.id)}
                className={cn(
                  'px-3 py-1 rounded-md text-[12px] font-medium transition-all',
                  periodo === p.id
                    ? 'bg-[var(--surface)] text-[var(--acc)] shadow-[var(--shadow-card)]'
                    : 'text-[var(--ink-ghost)] hover:text-[var(--ink-muted)]'
                )}
              >
                {p.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {carregando ? (
        <div className="text-center py-6 text-[13px] text-[var(--ink-ghost)]">Carregando…</div>
      ) : !dados || (lojas.length === 0 && vendedores.length === 0) ? (
        <div className="text-center py-8 flex flex-col items-center gap-3">
          <p className="text-[13px] text-[var(--ink-ghost)] max-w-md">
            Ainda não há metas de CRM para exibir. Cadastre para acompanhar o progresso.
          </p>
          {onConfigurarMetas && (
            <button
              type="button"
              onClick={onConfigurarMetas}
              className="inline-flex items-center gap-1.5 h-9 px-4 rounded-lg bg-[var(--acc)] text-white text-[13px] font-medium hover:opacity-90 transition-opacity"
            >
              <Settings2 className="w-3.5 h-3.5" /> Cadastrar metas
            </button>
          )}
        </div>
      ) : (
        <div className="flex flex-col gap-2">
          {semMeta && (
            <p className="text-[12px] text-[var(--ink-ghost)]">
              Nenhuma meta neste mês.{onConfigurarMetas ? ' Use Configurar metas.' : ''}
            </p>
          )}

          <div className="flex flex-col gap-2">
            {lojas.map(l => (
              <CardLoja key={l.codigoFilial} l={l} v={v} />
            ))}
          </div>

          {vendedores.length === 0 ? (
            <div className="text-center py-4 text-[13px] text-[var(--ink-ghost)] border border-dashed border-[var(--border)] rounded-xl">
              Nenhum vendedor com meta ou contato neste mês.
            </div>
          ) : (
            <div className="flex flex-col gap-2">
              <div className="text-[12px] font-medium text-[var(--ink-muted)] px-0.5">
                Por vendedor · {vendedores.length}
              </div>
              <div className="flex flex-col gap-2">
                {vendedores.map(vd => (
                  <CardVendedor key={`${vd.codigoFilial}-${vd.codigoVendedor}`} vd={vd} v={v} />
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </Card>
  )
}
