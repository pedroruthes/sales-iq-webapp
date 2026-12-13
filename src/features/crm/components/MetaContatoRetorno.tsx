import { useEffect, useState } from 'react'
import axios from 'axios'
import { Target, PhoneCall, UserCheck, Store, Settings2, TrendingUp, Wallet } from 'lucide-react'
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

function MetricMeta({
  icon: Icon,
  label,
  real,
  meta,
}: {
  icon: React.ComponentType<{ className?: string }>
  label: string
  real: number
  meta: number
}) {
  const p = pct(real, meta)
  return (
    <div className="flex flex-col gap-1.5 min-w-0 flex-1">
      <div className="flex items-center gap-1.5 text-[11px] text-[var(--ink-ghost)]">
        <Icon className="w-3.5 h-3.5 shrink-0" />
        <span>{label}</span>
        {p != null && (
          <span className={cn('ml-auto text-[11px] font-medium tabular-nums', corPct(p))}>
            {fmt.number(p)}%
          </span>
        )}
      </div>
      <div className="text-[15px] font-semibold text-[var(--ink)] tabular-nums leading-none">
        <span className={corPct(p)}>{fmt.number(real)}</span>
        <span className="text-[12px] font-normal text-[var(--ink-ghost)]"> / {meta > 0 ? arred(meta) : '—'}</span>
      </div>
      <Barra realizado={real} meta={meta} />
    </div>
  )
}

function SideStat({
  icon: Icon,
  label,
  value,
  hint,
  valueClass,
}: {
  icon: React.ComponentType<{ className?: string }>
  label: string
  value: string
  hint?: string
  valueClass?: string
}) {
  return (
    <div className="flex flex-col gap-0.5 min-w-[7.5rem]">
      <div className="flex items-center gap-1 text-[11px] text-[var(--ink-ghost)]">
        <Icon className="w-3 h-3 shrink-0" />
        {label}
      </div>
      <div className={cn('text-[13px] font-semibold tabular-nums text-[var(--ink)]', valueClass)}>{value}</div>
      {hint && <div className="text-[11px] text-[var(--ink-ghost)]">{hint}</div>}
    </div>
  )
}

function CardLoja({
  l,
  periodo,
  v,
}: {
  l: CrmMetaLinha
  periodo: Periodo
  v: (p: CrmPeriodo) => number
}) {
  const ritmo = ritmoMes(l)
  return (
    <div className="w-full border border-[var(--border)] rounded-xl px-4 py-3.5 flex flex-col gap-3 hover:border-[var(--acc-border)] transition-colors">
      <div className="flex items-center gap-2 flex-wrap">
        <div className="w-8 h-8 rounded-lg bg-[var(--bg-subtle)] flex items-center justify-center shrink-0">
          <Store className="w-4 h-4 text-[var(--ink-muted)]" />
        </div>
        <div className="min-w-0 flex-1">
          <div className="text-[14px] font-semibold text-[var(--ink)] truncate">{l.nomeFilial}</div>
          <div className="text-[11px] text-[var(--ink-ghost)]">
            {periodo === 'dia' ? 'Resultado de hoje' : periodo === 'semana' ? 'Resultado da semana' : 'Resultado do mês'}
          </div>
        </div>
        <RitmoBadge ritmo={ritmo} />
      </div>

      <div className="flex flex-col sm:flex-row gap-4 sm:gap-6 sm:items-end">
        <MetricMeta icon={PhoneCall} label="Contatos" real={v(l.contatos)} meta={v(l.metaContatos)} />
        <MetricMeta icon={UserCheck} label="Retornos" real={v(l.retornos)} meta={v(l.metaRetornos)} />

        <div className="hidden sm:block w-px self-stretch bg-[var(--border)] shrink-0" />

        <div className="flex flex-wrap gap-4 sm:gap-5 sm:pl-1">
          <SideStat
            icon={TrendingUp}
            label="Conversão"
            value={l.conversao != null ? `${fmt.number(l.conversao, 1)}%` : '—'}
            hint="contato → compra"
          />
          <SideStat
            icon={Wallet}
            label="Fat. via CRM"
            value={fmt.currencyShort(l.fatRetornos)}
            valueClass="text-[var(--info)]"
            hint={l.participacaoCrm != null ? `${fmt.number(l.participacaoCrm, 1)}% da loja` : undefined}
          />
          <SideStat
            icon={Store}
            label="Fat. da loja"
            value={fmt.currencyShort(l.faturamento)}
            hint={l.pctMetaFaturamento != null ? `${fmt.number(l.pctMetaFaturamento)}% da meta` : 'no mês'}
          />
        </div>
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
    <div className="w-full border border-[var(--border)] rounded-xl px-4 py-3 flex flex-col sm:flex-row sm:items-center gap-3 sm:gap-5 hover:bg-[var(--bg-subtle)]/50 transition-colors">
      <div className="min-w-0 sm:w-[200px] shrink-0">
        <div className="text-[13px] font-semibold text-[var(--ink)] truncate">{upperNome(vd.nomeVendedor)}</div>
        <div className="text-[11px] text-[var(--ink-ghost)] truncate">{vd.nomeFilial}</div>
      </div>

      <div className="flex-1 grid grid-cols-2 sm:grid-cols-4 gap-3 min-w-0">
        <div className="min-w-0">
          <div className="text-[11px] text-[var(--ink-ghost)] mb-0.5">Contatos</div>
          <div className="text-[13px] font-medium tabular-nums">
            <span className={corPct(pCont)}>{fmt.number(v(vd.contatos))}</span>
            <span className="text-[var(--ink-ghost)]"> / {v(vd.metaContatos) > 0 ? arred(v(vd.metaContatos)) : '—'}</span>
          </div>
          <Barra realizado={v(vd.contatos)} meta={v(vd.metaContatos)} />
        </div>
        <div className="min-w-0">
          <div className="text-[11px] text-[var(--ink-ghost)] mb-0.5">Retornos</div>
          <div className="text-[13px] font-medium tabular-nums">
            <span className={corPct(pRet)}>{fmt.number(v(vd.retornos))}</span>
            <span className="text-[var(--ink-ghost)]"> / {v(vd.metaRetornos) > 0 ? arred(v(vd.metaRetornos)) : '—'}</span>
          </div>
          <Barra realizado={v(vd.retornos)} meta={v(vd.metaRetornos)} />
        </div>
        <div>
          <div className="text-[11px] text-[var(--ink-ghost)] mb-0.5">Conversão</div>
          <div className="text-[13px] font-medium tabular-nums text-[var(--ink)]">
            {vd.conversao != null ? `${fmt.number(vd.conversao, 1)}%` : '—'}
          </div>
          <div className="text-[11px] text-[var(--info)] tabular-nums mt-0.5">{fmt.currencyShort(vd.fatRetornos)} CRM</div>
        </div>
        <div>
          <div className="text-[11px] text-[var(--ink-ghost)] mb-0.5">Ritmo do mês</div>
          <div className={cn('text-[13px] font-semibold tabular-nums', corPct(ritmo))}>
            {ritmo != null ? `${fmt.number(ritmo)}%` : '—'}
          </div>
          <div className="text-[11px] text-[var(--ink-ghost)] tabular-nums mt-0.5">{fmt.currencyShort(vd.faturamento)} vendas</div>
        </div>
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
        <div className="flex flex-col gap-4">
          <p className="text-[12px] text-[var(--ink-ghost)] leading-relaxed">
            Retorno = cliente contatado que comprou em até <strong className="font-medium text-[var(--ink-muted)]">{dados.janelaRetornoDias} dias</strong>.
            {dados.diasUteis.mes > 0 && (
              <> Metas do dia/semana derivadas dos <strong className="font-medium text-[var(--ink-muted)]">{dados.diasUteis.mes} dias úteis</strong> do mês.</>
            )}
            {semMeta && (onConfigurarMetas
              ? ' Nenhuma meta definida ainda — use Configurar metas.'
              : ' Nenhuma meta definida para este mês.')}
          </p>

          <div className="flex flex-col gap-2.5">
            {lojas.map(l => (
              <CardLoja key={l.codigoFilial} l={l} periodo={periodo} v={v} />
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
