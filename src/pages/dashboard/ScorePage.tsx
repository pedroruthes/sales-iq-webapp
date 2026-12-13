import { useState, useEffect, useMemo } from 'react'
import { Star, Settings, Save, BarChart3, Info } from 'lucide-react'
import { DashboardLayout } from '@/components/layout'
import { Card, Button } from '@/components/ui'
import { useContentLoading, useCurrentUser } from '@/hooks/useSession'
import { useFiliais } from '@/hooks/useFiliais'
import { useFiliaisAtivas } from '@/hooks/useFiliaisAtivas'
import { cn, fmt, upperNome } from '@/lib/utils'
import axios from 'axios'

type Aba = 'ranking' | 'historico' | 'config'

type ScoreConfig = {
  pesoMeta: number
  pesoPa: number
  pesoTm: number
  pesoPa1: number
  pa1Ideal: number
}

const selectChevron =
  "url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='14' height='14' viewBox='0 0 24 24' fill='none' stroke='%239a97a8' stroke-width='2.5' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpolyline points='6 9 12 15 18 9'/%3E%3C/svg%3E\")"

const n = (v: unknown, fallback = 0) => {
  const x = Number(v)
  return Number.isFinite(x) ? x : fallback
}

function ScoreBar({ valor, cor }: { valor: number; cor: string }) {
  return (
    <div className="flex items-center gap-1.5 min-w-0">
      <div className="flex-1 h-1 bg-[var(--bg-subtle)] rounded-full overflow-hidden min-w-[40px]">
        <div className={cn('h-full rounded-full transition-all', cor)} style={{ width: `${Math.min(Math.max(valor, 0), 100)}%` }} />
      </div>
      <span className="text-[11px] text-[var(--ink-ghost)] w-6 text-right tabular-nums shrink-0">{valor.toFixed(0)}</span>
    </div>
  )
}

function ScorePill({ score }: { score: number }) {
  const cor = score >= 80 ? 'text-[var(--success)] bg-green-50 border-green-200'
    : score >= 60 ? 'text-amber-700 bg-amber-50 border-amber-200'
      : score >= 40 ? 'text-orange-700 bg-orange-50 border-orange-200'
        : 'text-[var(--danger)] bg-red-50 border-red-200'
  const label = score >= 80 ? 'Excelente' : score >= 60 ? 'Bom' : score >= 40 ? 'Regular' : 'Atenção'
  return (
    <div className={cn('flex flex-col items-center justify-center min-w-[64px] px-2.5 py-1.5 rounded-xl border', cor)}>
      <span className="text-[18px] font-semibold tabular-nums leading-none">{score.toFixed(0)}</span>
      <span className="text-[10px] font-medium mt-0.5 opacity-80">{label}</span>
    </div>
  )
}

const INDICADORES = [
  {
    key: 'pesoMeta' as const,
    curto: 'Meta',
    label: 'Meta de faturamento',
    cor: 'bg-blue-400',
    desc: 'Quanto a vendedora chegou da meta de vendas do mês (100 = bateu a meta).',
  },
  {
    key: 'pesoPa' as const,
    curto: 'PA',
    label: 'PA — Peças por atendimento',
    cor: 'bg-[var(--acc)]',
    desc: 'Média de peças por venda. Mede se está vendendo mais itens por cliente.',
  },
  {
    key: 'pesoTm' as const,
    curto: 'TM',
    label: 'TM — Ticket médio',
    cor: 'bg-green-400',
    desc: 'Valor médio por venda. Mede se o ticket está acima da meta da loja.',
  },
  {
    key: 'pesoPa1' as const,
    curto: 'PA1',
    label: 'PA1 inverso',
    cor: 'bg-amber-400',
    desc: 'Vendas com só 1 peça. Quanto menor o PA1, melhor o score neste item.',
  },
]

export default function ScorePage() {
  const user = useCurrentUser()
  const { isLoading: lFiliais } = useFiliais()
  const { filiaisAtivas } = useFiliaisAtivas()
  const [aba, setAba] = useState<Aba>('ranking')
  const [mes, setMes] = useState(new Date().getMonth() + 1)
  const [ano] = useState(new Date().getFullYear())
  const [scores, setScores] = useState<any[]>([])
  const [historico, setHistorico] = useState<any[]>([])
  const [config, setConfig] = useState<ScoreConfig>({
    pesoMeta: 40, pesoPa: 30, pesoTm: 20, pesoPa1: 10, pa1Ideal: 35,
  })
  const [loading, setLoading] = useState(true)
  const [salvando, setSalvando] = useState(false)
  const [snapshot, setSnapshot] = useState(false)
  const [snapshotResult, setSnapshotResult] = useState<any>(null)
  const [snapshotErro, setSnapshotErro] = useState('')

  const filiaisParam = filiaisAtivas

  const totalPesos = useMemo(
    () => n(config.pesoMeta) + n(config.pesoPa) + n(config.pesoTm) + n(config.pesoPa1),
    [config]
  )
  const pesosOk = Math.round(totalPesos) === 100

  const aplicarConfigApi = (c: Record<string, unknown>) => {
    setConfig({
      pesoMeta: n(c.PESO_META, 40),
      pesoPa: n(c.PESO_PA, 30),
      pesoTm: n(c.PESO_TM, 20),
      pesoPa1: n(c.PESO_PA1, 10),
      pa1Ideal: n(c.PA1_IDEAL, 35),
    })
  }

  const carregar = async () => {
    setLoading(true)
    try {
      const params = { filiais: filiaisParam.join(','), mes, ano }
      if (aba === 'ranking') {
        const r = await axios.get('/api/score', { params })
        setScores(r.data.data ?? [])
        if (r.data.config) aplicarConfigApi(r.data.config)
      }
      if (aba === 'historico') {
        const r = await axios.get('/api/score/historico', { params })
        setHistorico(r.data.data ?? [])
      }
    } catch { /* ignore */ }
    finally { setLoading(false) }
  }

  useEffect(() => {
    if (filiaisParam.length) void carregar()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [aba, filiaisParam.join(','), mes, ano])

  const salvarConfig = async () => {
    setSalvando(true)
    try {
      await axios.post('/api/score/config', {
        pesoMeta: n(config.pesoMeta),
        pesoPa: n(config.pesoPa),
        pesoTm: n(config.pesoTm),
        pesoPa1: n(config.pesoPa1),
        pa1Ideal: n(config.pa1Ideal),
      })
      void carregar()
    } catch { /* ignore */ }
    finally { setSalvando(false) }
  }

  const gerarSnapshot = async () => {
    setSnapshot(true)
    setSnapshotErro('')
    setSnapshotResult(null)
    try {
      const r = await axios.post('/api/score/snapshot', { filiais: filiaisParam, mes, ano })
      setSnapshotResult(r.data)
      void carregar()
      setTimeout(() => setSnapshotResult(null), 5000)
    } catch (e: unknown) {
      const err = e as { response?: { data?: { error?: string } } }
      setSnapshotErro(err?.response?.data?.error ?? 'Falha ao salvar snapshot')
      setTimeout(() => setSnapshotErro(''), 6000)
    } finally {
      setSnapshot(false)
    }
  }

  const setPeso = (key: keyof ScoreConfig, raw: string) => {
    const limpo = raw.replace(/\D/g, '')
    const valor = limpo === '' ? 0 : Math.min(100, Math.max(0, parseInt(limpo, 10)))
    setConfig((c) => ({ ...c, [key]: valor }))
  }

  const meuScore = user.isVendedora
    ? scores.find((s) => s.codigoVendedor?.trim() === user.codigoVendedor?.trim())
    : null

  const mesesLabels = ['Jan', 'Fev', 'Mar', 'Abr', 'Mai', 'Jun', 'Jul', 'Ago', 'Set', 'Out', 'Nov', 'Dez']

  const pageLoading = useContentLoading({
    filiaisLoading: lFiliais,
    filiaisQuery: filiaisParam,
    waiting: aba === 'config' ? [] : (filiaisParam.length > 0 ? [loading] : []),
  })

  return (
    <DashboardLayout
      titulo="Score de Performance"
      subtitulo="Índice de desempenho por vendedora"
      loading={pageLoading}
      actions={
        <>
          <select
            value={mes}
            onChange={(e) => setMes(parseInt(e.target.value, 10))}
            style={{ backgroundImage: selectChevron }}
            className="select-base !w-auto min-w-[120px]"
          >
            {mesesLabels.map((m, i) => (
              <option key={i + 1} value={i + 1}>{m}/{ano}</option>
            ))}
          </select>
          {(user.isGerenteLoja || user.isSupervisora || user.isAdmin || user.isProprietario) && (
            <Button variant="secondary" size="lg" onClick={() => void gerarSnapshot()} disabled={snapshot} loading={snapshot}>
              {!snapshot && <Save className="w-4 h-4" />}
              {snapshot ? 'Salvando…' : 'Salvar snapshot'}
            </Button>
          )}
        </>
      }
    >
      {snapshotResult && (
        <div className="flex items-center gap-3 bg-green-50 border border-green-200 rounded-xl px-4 py-3">
          <div className="w-8 h-8 rounded-lg bg-[var(--success)] flex items-center justify-center shrink-0">
            <Save className="w-4 h-4 text-white" />
          </div>
          <div className="flex-1">
            <div className="text-[12px] font-medium text-[var(--success)]">Snapshot salvo com sucesso</div>
            <div className="text-[12px] text-[var(--ink-ghost)]">
              {snapshotResult.salvos} vendedoras · {snapshotResult.pontosGerados} eventos de gamificação
            </div>
          </div>
        </div>
      )}
      {snapshotErro && (
        <div className="bg-red-50 border border-red-200 rounded-xl px-4 py-3 text-[12px] text-[var(--danger)]">
          {snapshotErro}
        </div>
      )}

      {user.isVendedora && meuScore && (
        <div className="bg-gradient-to-r from-blue-500 to-[var(--acc)] rounded-2xl px-4 py-3.5 text-white">
          <div className="flex items-center justify-between gap-3">
            <div className="min-w-0">
              <div className="text-[12px] text-white/70">Seu score — {mesesLabels[mes - 1]}/{ano}</div>
              <div className="text-[16px] font-semibold truncate">
                {meuScore.apelido ?? meuScore.nomeVendedor?.split(' ')[0]}
              </div>
            </div>
            <ScorePill score={n(meuScore.score)} />
          </div>
          <div className="grid grid-cols-4 gap-2 mt-3 pt-3 border-t border-white/20">
            {[
              { label: 'Meta', valor: meuScore.scoreMeta },
              { label: 'PA', valor: meuScore.scorePA },
              { label: 'TM', valor: meuScore.scoreTM },
              { label: 'PA1', valor: meuScore.scorePA1 },
            ].map((c) => (
              <div key={c.label} className="text-center">
                <div className="text-[13px] font-semibold tabular-nums">{n(c.valor).toFixed(0)}</div>
                <div className="text-[11px] text-white/65">{c.label}</div>
              </div>
            ))}
          </div>
        </div>
      )}

      <div className="flex gap-1 bg-[var(--bg-subtle)] p-1 rounded-xl w-fit">
        {([
          { id: 'ranking' as Aba, icon: Star, label: 'Ranking' },
          { id: 'historico' as Aba, icon: BarChart3, label: 'Histórico' },
          ...(user.isAdmin || user.isGerenteLoja || user.isProprietario
            ? [{ id: 'config' as Aba, icon: Settings, label: 'Pesos' }]
            : []),
        ]).map((a) => (
          <button
            key={a.id}
            type="button"
            onClick={() => setAba(a.id)}
            className={cn(
              'flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-[13px] font-medium transition-all',
              aba === a.id
                ? 'bg-[var(--surface)] text-[var(--acc)] shadow-[var(--shadow-card)]'
                : 'text-[var(--ink-ghost)] hover:text-[var(--ink-muted)]'
            )}
          >
            <a.icon className="w-3.5 h-3.5" /> {a.label}
          </button>
        ))}
      </div>

      {aba === 'ranking' && (
        <>
          <Card padding="sm">
            <div className="flex items-start gap-2.5">
              <Info className="w-4 h-4 text-[var(--acc)] shrink-0 mt-0.5" />
              <div className="min-w-0 space-y-2">
                <p className="text-[13px] text-[var(--ink)] leading-snug">
                  O <strong className="font-semibold">Score</strong> resume o desempenho da vendedora de 0 a 100,
                  ponderando quatro indicadores do mês.
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-4 gap-y-1.5">
                  {INDICADORES.map((ind) => (
                    <div key={ind.key} className="text-[12px] text-[var(--ink-ghost)] leading-snug">
                      <span className="font-medium text-[var(--ink-muted)]">{ind.curto} ({n(config[ind.key])}%)</span>
                      {' — '}{ind.desc}
                    </div>
                  ))}
                </div>
                <p className="text-[11px] text-[var(--ink-ghost)]">
                  PA1 ideal: abaixo de <strong className="font-medium text-[var(--ink-muted)]">{n(config.pa1Ideal)}%</strong> das vendas.
                  Score = Meta×{n(config.pesoMeta)}% + PA×{n(config.pesoPa)}% + TM×{n(config.pesoTm)}% + PA1×{n(config.pesoPa1)}%.
                </p>
              </div>
            </div>
          </Card>

          {scores.length === 0 ? (
            <Card padding="sm">
              <div className="py-8 text-center text-[13px] text-[var(--ink-ghost)]">Sem dados no período</div>
            </Card>
          ) : (
            <div className="flex flex-col gap-1.5">
              {scores.map((s, i) => {
                const isEu = user.isVendedora && s.codigoVendedor?.trim() === user.codigoVendedor?.trim()
                const nome = s.apelido ?? s.nomeVendedor?.split(' ')[0] ?? '—'
                return (
                  <div
                    key={`${s.codigoVendedor}-${s.codigoFilial}`}
                    className={cn(
                      'bg-[var(--surface)] border rounded-xl px-3 py-2.5 transition-colors',
                      isEu ? 'border-[var(--acc)] bg-[var(--acc-pale)]' : 'border-[var(--border)] hover:border-[var(--acc-border)]'
                    )}
                  >
                    <div className="flex items-center gap-3">
                      <span className="text-[12px] font-semibold text-[var(--ink-ghost)] w-5 text-center shrink-0 tabular-nums">
                        {i + 1}º
                      </span>
                      <div className="w-8 h-8 rounded-full bg-[var(--acc-pale)] flex items-center justify-center text-[12px] font-semibold text-[var(--acc)] shrink-0">
                        {String(nome).charAt(0).toUpperCase()}
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2 mb-1.5">
                          <span className="text-[13px] font-medium text-[var(--ink)] truncate">{upperNome(nome)}</span>
                          {isEu && (
                            <span className="text-[10px] bg-[var(--acc)] text-white px-1.5 py-0.5 rounded-md font-medium">Você</span>
                          )}
                          <span className="text-[11px] text-[var(--ink-ghost)] ml-auto tabular-nums shrink-0">
                            {fmt.currencyShort(n(s.faturamento))}
                          </span>
                        </div>
                        <div className="grid grid-cols-2 lg:grid-cols-4 gap-x-3 gap-y-1">
                          <div className="min-w-0">
                            <div className="text-[10px] text-[var(--ink-ghost)] mb-0.5">Meta</div>
                            <ScoreBar valor={n(s.scoreMeta)} cor="bg-blue-400" />
                          </div>
                          <div className="min-w-0">
                            <div className="text-[10px] text-[var(--ink-ghost)] mb-0.5">PA</div>
                            <ScoreBar valor={n(s.scorePA)} cor="bg-[var(--acc)]" />
                          </div>
                          <div className="min-w-0">
                            <div className="text-[10px] text-[var(--ink-ghost)] mb-0.5">TM</div>
                            <ScoreBar valor={n(s.scoreTM)} cor="bg-green-400" />
                          </div>
                          <div className="min-w-0">
                            <div className="text-[10px] text-[var(--ink-ghost)] mb-0.5">PA1</div>
                            <ScoreBar valor={n(s.scorePA1)} cor="bg-amber-400" />
                          </div>
                        </div>
                      </div>
                      <ScorePill score={n(s.score)} />
                    </div>
                  </div>
                )
              })}
            </div>
          )}
        </>
      )}

      {aba === 'historico' && (
        <>
          {historico.length === 0 ? (
            <Card padding="sm">
              <div className="py-10 flex flex-col items-center gap-3 text-center">
                <BarChart3 className="w-8 h-8 text-[var(--ink-ghost)]" />
                <div className="text-[13px] font-medium text-[var(--ink)]">Nenhum snapshot salvo</div>
                <div className="text-[13px] text-[var(--ink-ghost)]">
                  Clique em &quot;Salvar snapshot&quot; para registrar o score de hoje
                </div>
              </div>
            </Card>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full border-collapse">
                <thead>
                  <tr className="border-b border-[var(--border)]">
                    {['Data', 'Vendedora', 'Score', 'Meta', 'PA', 'TM', 'PA1', 'Faturamento'].map((h) => (
                      <th key={h} className="text-left py-2 px-3 text-[12px] font-medium text-[var(--ink-ghost)] uppercase tracking-wider">{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {historico.map((h, i) => {
                    const score = n(h.SCORE_TOTAL)
                    return (
                      <tr key={i} className="border-b border-[var(--border)] hover:bg-[var(--bg-subtle)] transition-colors">
                        <td className="py-2.5 px-3 text-[13px] text-[var(--ink-ghost)]">{h.DATA_REF}</td>
                        <td className="py-2.5 px-3 text-[13px] font-medium text-[var(--ink)]">{h.NOME_VENDEDOR?.split(' ')[0]}</td>
                        <td className="py-2.5 px-3">
                          <span className={cn(
                            'text-[13px] font-semibold tabular-nums',
                            score >= 80 ? 'text-[var(--success)]' : score >= 60 ? 'text-amber-600' : 'text-[var(--danger)]'
                          )}>
                            {score.toFixed(1)}
                          </span>
                        </td>
                        <td className="py-2.5 px-3 text-[13px] text-[var(--ink-ghost)] tabular-nums">{n(h.SCORE_META).toFixed(0)}</td>
                        <td className="py-2.5 px-3 text-[13px] text-[var(--ink-ghost)] tabular-nums">{n(h.SCORE_PA).toFixed(0)}</td>
                        <td className="py-2.5 px-3 text-[13px] text-[var(--ink-ghost)] tabular-nums">{n(h.SCORE_TM).toFixed(0)}</td>
                        <td className="py-2.5 px-3 text-[13px] text-[var(--ink-ghost)] tabular-nums">{n(h.SCORE_PA1).toFixed(0)}</td>
                        <td className="py-2.5 px-3 text-[13px] text-[var(--ink-ghost)]">{fmt.currency(n(h.FATURAMENTO))}</td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          )}
        </>
      )}

      {aba === 'config' && (
        <Card padding="sm">
          <div className="flex items-center gap-2 mb-1">
            <Settings className="w-4 h-4 text-[var(--acc)]" />
            <span className="text-[14px] font-semibold text-[var(--ink)]">Pesos da fórmula do Score</span>
          </div>
          <p className="text-[13px] text-[var(--ink-ghost)] mb-4 leading-relaxed">
            Defina quanto cada indicador pesa no score final. A soma precisa ser exatamente <strong className="font-medium text-[var(--ink-muted)]">100%</strong>.
          </p>

          <div className="flex flex-col gap-4">
            {INDICADORES.map((p) => (
              <div key={p.key}>
                <div className="flex items-start justify-between gap-3 mb-1.5">
                  <div className="min-w-0">
                    <span className="text-[13px] font-medium text-[var(--ink)]">{p.label}</span>
                    <div className="text-[12px] text-[var(--ink-ghost)] mt-0.5 leading-snug">{p.desc}</div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <input
                      type="text"
                      inputMode="numeric"
                      value={String(config[p.key])}
                      onChange={(e) => setPeso(p.key, e.target.value)}
                      className="w-20 h-10 px-2 bg-[var(--surface)] border border-[var(--border)] rounded-[10px] text-[15px] font-semibold text-center tabular-nums focus:outline-none focus:border-[var(--acc)]"
                    />
                    <span className="text-[13px] text-[var(--ink-ghost)] w-4">%</span>
                  </div>
                </div>
                <div className="h-1.5 bg-[var(--bg-subtle)] rounded-full overflow-hidden">
                  <div
                    className={cn('h-full rounded-full transition-all', p.cor)}
                    style={{ width: `${n(config[p.key])}%` }}
                  />
                </div>
              </div>
            ))}

            <div className="pt-2 border-t border-[var(--border)]">
              <div className="flex items-start justify-between gap-3 mb-3">
                <div>
                  <span className="text-[13px] font-medium text-[var(--ink)]">PA1 ideal (referência)</span>
                  <div className="text-[12px] text-[var(--ink-ghost)] mt-0.5">
                    Se o % de vendas PA1 estiver abaixo deste valor, o score de PA1 é máximo.
                  </div>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <input
                    type="text"
                    inputMode="numeric"
                    value={String(config.pa1Ideal)}
                    onChange={(e) => setPeso('pa1Ideal', e.target.value)}
                    className="w-20 h-10 px-2 bg-[var(--surface)] border border-[var(--border)] rounded-[10px] text-[15px] font-semibold text-center tabular-nums focus:outline-none focus:border-[var(--acc)]"
                  />
                  <span className="text-[13px] text-[var(--ink-ghost)] w-4">%</span>
                </div>
              </div>

              <div className={cn(
                'flex items-center justify-between px-3.5 py-2.5 rounded-xl text-[13px] font-medium',
                pesosOk ? 'bg-green-50 text-[var(--success)]' : 'bg-red-50 text-[var(--danger)]'
              )}>
                <span>Total dos pesos</span>
                <span className="tabular-nums">
                  {totalPesos.toFixed(0)}%
                  {!pesosOk && ' — deve ser 100%'}
                </span>
              </div>
            </div>

            <Button
              variant="primary"
              size="lg"
              className="w-full"
              onClick={() => void salvarConfig()}
              disabled={salvando || !pesosOk}
              loading={salvando}
            >
              {!salvando && <Save className="w-4 h-4" />}
              {salvando ? 'Salvando…' : 'Salvar configuração'}
            </Button>
          </div>
        </Card>
      )}
    </DashboardLayout>
  )
}
