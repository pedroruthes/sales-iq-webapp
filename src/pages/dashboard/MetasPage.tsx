import { useState, useEffect, useCallback } from 'react'
import { Target, Building2, Users, Copy, Save, Trash2, Plus, AlertTriangle, CheckCircle, Lock, Pencil } from 'lucide-react'
import { DashboardLayout, isEscopoGrupo }  from '@/components/layout'
import { Card, SectionTitle, Button, Modal } from '@/components/ui'
import { useContentLoading, useCurrentUser } from '@/hooks/useSession'
import { useFiliais }       from '@/hooks/useFiliais'
import { useFiliaisAtivas } from '@/hooks/useFiliaisAtivas'
import { fmt, cn }          from '@/lib/utils'
import axios                from 'axios'

type Aba = 'lojas' | 'vendedores'

const MESES = ['Jan','Fev','Mar','Abr','Mai','Jun','Jul','Ago','Set','Out','Nov','Dez']
const ANO_ATUAL = new Date().getFullYear()

const PODE_EDITAR_FILIAL   = ['proprietario', 'gerente_grupo', 'admin', 'dono_grupo']
const PODE_EDITAR_VENDEDOR = ['proprietario', 'gerente_grupo', 'gerente_loja', 'admin', 'dono_grupo']

interface MetaFilial {
  ID?: number; CODIGO_FILIAL: string; NOME_FILIAL: string
  ANO: number; MES: number
  META_FATURAMENTO: number; META_PA: number; META_TM: number; META_TC: number; META_PM: number
  META_CRM_CONTATOS: number; META_CRM_RETORNOS: number
  editando?: boolean; salvando?: boolean
}

interface MetaVendedor {
  ID?: number; CODIGO_VENDEDOR: string; NOME_VENDEDOR: string; APELIDO_VENDEDOR: string
  DESC_CARGO: string; CODIGO_FILIAL: string; NOME_FILIAL: string
  ANO: number; MES: number
  META_FATURAMENTO: number; META_PA: number; META_TM: number
  META_CRM_CONTATOS: number; META_CRM_RETORNOS: number
  editando?: boolean; salvando?: boolean
}

/** Dias úteis (seg–sex) no mês */
function diasUteisMes(ano: number, mes: number): number {
  const ultimo = new Date(ano, mes, 0).getDate()
  let n = 0
  for (let d = 1; d <= ultimo; d++) {
    const wd = new Date(ano, mes - 1, d).getDay()
    if (wd !== 0 && wd !== 6) n++
  }
  return Math.max(n, 1)
}

/** Meta mensal desdobrada em dia útil e semana (5 dias úteis) */
function ritmo(metaMensal: number, ano: number, mes: number): string {
  if (!metaMensal || metaMensal <= 0) return ''
  const dia = metaMensal / diasUteisMes(ano, mes)
  const f = (n: number) => (n % 1 === 0 ? String(n) : n.toFixed(1))
  return `≈ ${f(dia)}/dia · ${f(dia * 5)}/sem`
}

function InputMeta({ valor, onChange, prefixo, readonly, inteiro, title }: {
  valor: number; onChange: (v: number) => void; prefixo?: string; readonly?: boolean; inteiro?: boolean; title?: string
}) {
  const [local, setLocal] = useState(String(valor || ''))
  useEffect(() => setLocal(String(valor || '')), [valor])
  if (readonly) return (
    <span className="block w-full text-right text-[13px] text-[var(--ink-ghost)] tabular-nums" title={title}>
      {valor > 0 ? (prefixo ? fmt.currencyShort(valor) : fmt.number(valor, inteiro ? 0 : 1)) : '-'}
    </span>
  )
  return (
    <div className="relative w-full" title={title}>
      {prefixo && (
        <span className="pointer-events-none absolute left-2 top-1/2 -translate-y-1/2 text-[11px] text-[var(--ink-ghost)] leading-none">
          {prefixo}
        </span>
      )}
      <input
        type="number" min="0" step={prefixo ? '100' : inteiro ? '1' : '0.1'}
        value={local}
        onChange={e => setLocal(e.target.value)}
        onBlur={() => onChange(inteiro ? Math.round(parseFloat(local) || 0) : parseFloat(local) || 0)}
        className={cn(
          'box-border w-full h-8 text-[13px] py-1 bg-[var(--bg-subtle)] border border-[var(--border)] rounded-md text-right tabular-nums',
          'focus:outline-none focus:border-[var(--acc)] focus:bg-[var(--surface)] transition-colors',
          prefixo ? 'pl-7 pr-2' : 'px-2'
        )}
      />
    </div>
  )
}

export default function MetasPage() {
  const user = useCurrentUser()
  const { data: filiais, isLoading: lFiliais } = useFiliais()
  const { filiaisAtivas, codigoEscopo } = useFiliaisAtivas()

  const [aba,         setAba]         = useState<Aba>('lojas')
  const [ano,         setAno]         = useState(ANO_ATUAL)
  const [mesAtivo,    setMesAtivo]    = useState(new Date().getMonth() + 1)
  const [metasFilial,    setMetasFilial]    = useState<MetaFilial[]>([])
  const [metasVendedor,  setMetasVendedor]  = useState<MetaVendedor[]>([])
  const [vendedoresDaFilial, setVendedoresDaFilial] = useState<any[]>([])
  const [loading,   setLoading]   = useState(true)
  const [salvando,  setSalvando]  = useState<string | null>(null)
  const [sucesso,   setSucesso]   = useState<string | null>(null)
  const [rascunhoLoja, setRascunhoLoja] = useState<MetaFilial | null>(null)
  const [rascunhoVend, setRascunhoVend] = useState<MetaVendedor | null>(null)

  const podeEditarFilial   = PODE_EDITAR_FILIAL.includes(user.perfil ?? '')
  const podeEditarVendedor = PODE_EDITAR_VENDEDOR.includes(user.perfil ?? '')
  const filialFiltro = codigoEscopo && !isEscopoGrupo(codigoEscopo) ? codigoEscopo : 'todas'
  const filiaisNoEscopo = new Set(filiaisAtivas)

  const carregarMetas = useCallback(async () => {
    setLoading(true)
    try {
      if (aba === 'lojas') {
        const { data } = await axios.get('/api/metas/filial', { params: { ano } })
        setMetasFilial(data.data ?? [])
      } else {
        const { data } = await axios.get('/api/metas/vendedor', { params: { ano } })
        setMetasVendedor(data.data ?? [])
      }
    } catch {}
    setLoading(false)
  }, [aba, ano])

  useEffect(() => { carregarMetas() }, [carregarMetas])

  useEffect(() => {
    if (aba === 'vendedores' && filialFiltro && filialFiltro !== 'todas') {
      axios.get('/api/metas/vendedores-filial', { params: { filial: filialFiltro } })
        .then(r => setVendedoresDaFilial(r.data.data ?? []))
    }
  }, [aba, filialFiltro])

  const salvarMetaFilial = async (meta: MetaFilial) => {
    setSalvando(`${meta.CODIGO_FILIAL}-${meta.MES}`)
    try {
      await axios.post('/api/metas/filial', {
        codigoFilial: meta.CODIGO_FILIAL, ano: meta.ANO, mes: meta.MES,
        metaFaturamento: meta.META_FATURAMENTO, metaPA: meta.META_PA,
        metaTM: meta.META_TM, metaTC: meta.META_TC, metaPM: meta.META_PM,
        metaCrmContatos: meta.META_CRM_CONTATOS || null,
        metaCrmRetornos: meta.META_CRM_RETORNOS || null,
      })
      setSucesso('Meta da loja salva!')
      setTimeout(() => setSucesso(null), 2500)
      carregarMetas()
    } catch { }
    setSalvando(null)
  }

  const salvarMetaVendedor = async (meta: MetaVendedor) => {
    setSalvando(`${meta.CODIGO_VENDEDOR}-${meta.MES}`)
    try {
      await axios.post('/api/metas/vendedor', {
        codigoVendedor: meta.CODIGO_VENDEDOR, codigoFilial: meta.CODIGO_FILIAL,
        ano: meta.ANO, mes: meta.MES,
        metaFaturamento: meta.META_FATURAMENTO, metaPA: meta.META_PA, metaTM: meta.META_TM,
        metaCrmContatos: meta.META_CRM_CONTATOS || null,
        metaCrmRetornos: meta.META_CRM_RETORNOS || null,
      })
      setSucesso('Meta do vendedor salva!')
      setTimeout(() => setSucesso(null), 2500)
      carregarMetas()
    } catch { }
    setSalvando(null)
  }

  const adicionarMetaVendedor = (vendedor: any, codigoFilial: string) => {
    setRascunhoVend({
      CODIGO_VENDEDOR: vendedor.VENDEDOR,
      NOME_VENDEDOR:   vendedor.NOME_VENDEDOR,
      APELIDO_VENDEDOR: vendedor.VENDEDOR_APELIDO,
      DESC_CARGO:      vendedor.DESC_CARGO,
      CODIGO_FILIAL:   codigoFilial,
      NOME_FILIAL:     filiais?.find(f => f.COD_FILIAL === codigoFilial)?.FILIAL ?? codigoFilial,
      ANO: ano, MES: mesAtivo,
      META_FATURAMENTO: 0, META_PA: 2.7, META_TM: 0, META_CRM_CONTATOS: 0, META_CRM_RETORNOS: 0,
    })
  }

  const deletarMeta = async (id: number, tipo: 'filial' | 'vendedor', codigoFilial?: string) => {
    if (!confirm('Excluir esta meta?')) return
    await axios.delete(`/api/metas/${tipo}`, { data: { id, codigoFilial } })
    carregarMetas()
  }

  const copiarProximoMes = async () => {
    const mesDestino = mesAtivo === 12 ? 1 : mesAtivo + 1
    const anoDestino = mesAtivo === 12 ? ano + 1 : ano
    if (!confirm(`Copiar metas de ${MESES[mesAtivo-1]} para ${MESES[mesDestino-1]}/${anoDestino}?`)) return
    try {
      await axios.post('/api/metas/copiar', { anoOrigem: ano, mesOrigem: mesAtivo, anoDestino, mesDestino })
      setSucesso('Metas copiadas!')
      setTimeout(() => setSucesso(null), 2500)
    } catch { }
  }

  const metasFilialFiltradas = metasFilial.filter(m =>
    m.MES === mesAtivo &&
    filiaisNoEscopo.has(m.CODIGO_FILIAL.trim()) &&
    (filialFiltro === 'todas' || m.CODIGO_FILIAL === filialFiltro)
  )

  const filiaisSemMeta = (filiais ?? []).filter(f =>
    filiaisNoEscopo.has(f.COD_FILIAL.trim()) &&
    (filialFiltro === 'todas' || f.COD_FILIAL === filialFiltro) &&
    !metasFilial.find(m => m.CODIGO_FILIAL === f.COD_FILIAL && m.MES === mesAtivo)
  )

  const metasVendFiltradas = metasVendedor.filter(m =>
    m.MES === mesAtivo &&
    filiaisNoEscopo.has(m.CODIGO_FILIAL.trim()) &&
    (filialFiltro === 'todas' || m.CODIGO_FILIAL === filialFiltro)
  )

  const pageLoading = useContentLoading({
    filiaisLoading: lFiliais,
    waiting: [loading],
  })

  return (
    <DashboardLayout
      titulo="Cadastro de metas"
      subtitulo="Definição e acompanhamento de metas"
      loading={pageLoading}
      actions={
        <>
          <div className="filter-trigger !gap-1 !px-2">
            <button type="button" onClick={() => setAno(a => a-1)} className="text-[var(--ink-ghost)] hover:text-[var(--acc)] px-1 text-[14px]">&#8249;</button>
            <span className="text-[14px] font-medium text-[var(--ink-muted)] px-1">{ano}</span>
            <button type="button" onClick={() => setAno(a => a+1)} className="text-[var(--ink-ghost)] hover:text-[var(--acc)] px-1 text-[14px]">&#8250;</button>
          </div>

          {podeEditarFilial && aba === 'lojas' && (
            <Button variant="secondary" size="lg" onClick={copiarProximoMes}>
              <Copy className="w-4 h-4" /> Copiar p/ prox. mes
            </Button>
          )}
        </>
      }
    >
        {sucesso && (
          <div className="fixed top-4 right-4 z-50 flex items-center gap-2 bg-[var(--success)] text-white px-4 py-2.5 rounded-xl shadow-lg text-[12px] font-medium">
            <CheckCircle className="w-4 h-4" /> {sucesso}
          </div>
        )}

        <div className="flex items-center gap-1 bg-[var(--bg-subtle)] p-1 rounded-xl w-fit">
          {([
            { id: 'lojas' as Aba, label: 'Lojas', icon: Building2 },
            { id: 'vendedores' as Aba, label: 'Vendedores', icon: Users },
          ]).map(a => {
            const Icon = a.icon
            return (
              <button key={a.id} onClick={() => setAba(a.id)}
                className={cn('flex items-center gap-1.5 px-4 py-1.5 rounded-lg text-[13px] font-medium transition-all',
                  aba === a.id ? 'bg-[var(--surface)] text-[var(--acc)] shadow-[var(--shadow-card)]'
                               : 'text-[var(--ink-ghost)] hover:text-[var(--ink-muted)]')}>
                <Icon className="w-3.5 h-3.5" />
                {a.label}
                {a.id === 'lojas' && !podeEditarFilial && <Lock className="w-3 h-3 opacity-50" />}
              </button>
            )
          })}
        </div>

        <div className="flex items-center gap-1 overflow-x-auto pb-1">
          {MESES.map((m, i) => {
            const num = i + 1
            const temMeta = aba === 'lojas'
              ? metasFilial.some(x => x.MES === num)
              : metasVendedor.some(x => x.MES === num)
            return (
              <button key={m} onClick={() => setMesAtivo(num)}
                className={cn(
                  'flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-[13px] font-medium whitespace-nowrap transition-all',
                  mesAtivo === num
                    ? 'bg-[var(--acc)] text-white shadow-sm'
                    : 'bg-[var(--surface)] border border-[var(--border)] text-[var(--ink-ghost)] hover:border-[var(--acc-border)] hover:text-[var(--acc)]'
                )}>
                {m}
                {temMeta && mesAtivo !== num && (
                  <span className="w-1.5 h-1.5 rounded-full bg-[var(--success)] inline-block" />
                )}
              </button>
            )
          })}
        </div>

        <>
            {aba === 'lojas' && (
              <div className="flex flex-col gap-3">
                {!podeEditarFilial && (
                  <div className="flex items-center gap-2 px-3 py-2 bg-amber-50 border border-amber-200 rounded-lg text-[13px] text-amber-700">
                    <Lock className="w-3.5 h-3.5 shrink-0" />
                    Voce tem permissao apenas de visualizacao nas metas de lojas.
                  </div>
                )}
                <Card padding="sm">
                  <div className="flex items-center justify-between mb-3">
                    <SectionTitle label={`Metas de lojas - ${MESES[mesAtivo-1]}/${ano}`} icon={Target} className="mb-0 flex-1" />
                    <span className="text-[12px] text-[var(--ink-ghost)]">
                      {metasFilialFiltradas.length} lojas com meta · {filiaisSemMeta.length} sem meta
                    </span>
                  </div>
                  <div className="flex flex-col">
                    {metasFilialFiltradas.map(meta => (
                      <button
                        key={meta.ID ?? `${meta.CODIGO_FILIAL}-${meta.MES}`}
                        type="button"
                        onClick={() => podeEditarFilial && setRascunhoLoja({ ...meta })}
                        className="flex items-center gap-3 py-2.5 px-1 text-left border-b border-[var(--border)] last:border-0 hover:bg-[var(--bg-subtle)] rounded-lg"
                      >
                        <div className="flex-1 min-w-0">
                          <div className="text-[13px] font-medium text-[var(--ink)] truncate">{meta.NOME_FILIAL}</div>
                          <div className="text-[12px] text-[var(--ink-ghost)]">
                            {fmt.currencyShort(meta.META_FATURAMENTO)} · PA {fmt.number(meta.META_PA, 1)} · TM {fmt.currencyShort(meta.META_TM)}
                          </div>
                        </div>
                        {podeEditarFilial && <Pencil className="w-3.5 h-3.5 text-[var(--ink-ghost)] shrink-0" />}
                      </button>
                    ))}
                    {filiaisSemMeta.map(filial => (
                      <button
                        key={filial.COD_FILIAL}
                        type="button"
                        disabled={!podeEditarFilial}
                        onClick={() => setRascunhoLoja({
                          CODIGO_FILIAL: filial.COD_FILIAL, NOME_FILIAL: filial.FILIAL,
                          ANO: ano, MES: mesAtivo,
                          META_FATURAMENTO: 0, META_PA: 2.7, META_TM: 0, META_TC: 0, META_PM: 0,
                          META_CRM_CONTATOS: 0, META_CRM_RETORNOS: 0,
                        })}
                        className="flex items-center gap-3 py-2.5 px-1 text-left border-b border-[var(--border)] last:border-0"
                      >
                        <div className="flex-1 min-w-0">
                          <div className="text-[13px] text-[var(--ink-muted)] truncate">{filial.FILIAL}</div>
                          <div className="text-[12px] text-[var(--warn)]">Sem meta neste mês</div>
                        </div>
                        {podeEditarFilial && <span className="text-[12px] font-medium text-[var(--acc)]">Definir</span>}
                      </button>
                    ))}
                    {metasFilialFiltradas.length === 0 && filiaisSemMeta.length === 0 && (
                      <div className="py-8 text-center text-[13px] text-[var(--ink-ghost)]">Nenhuma loja neste escopo</div>
                    )}
                  </div>
                </Card>
              </div>
            )}

            {aba === 'vendedores' && (
              <div className="flex flex-col gap-3">
                {!podeEditarVendedor && (
                  <div className="flex items-center gap-2 px-3 py-2 bg-amber-50 border border-amber-200 rounded-lg text-[13px] text-amber-700">
                    <Lock className="w-3.5 h-3.5 shrink-0" />
                    Voce tem permissao apenas de visualizacao.
                  </div>
                )}
                {podeEditarVendedor && filialFiltro !== 'todas' && vendedoresDaFilial.length > 0 && (
                  <Card padding="sm">
                    <SectionTitle label="Adicionar meta para vendedor" icon={Plus} />
                    <div className="flex flex-wrap gap-2">
                      {vendedoresDaFilial
                        .filter(v => !metasVendFiltradas.some(m => m.CODIGO_VENDEDOR === v.VENDEDOR && m.CODIGO_FILIAL === filialFiltro))
                        .map(v => (
                          <button key={v.VENDEDOR} onClick={() => adicionarMetaVendedor(v, filialFiltro)}
                            className="flex items-center gap-1.5 text-[12px] bg-[var(--surface)] border border-[var(--border)] hover:border-[var(--acc-border)] hover:text-[var(--acc)] rounded-lg px-3 py-1.5 transition-colors">
                            <div className="w-5 h-5 rounded-full bg-[var(--acc-pale)] text-[var(--acc)] flex items-center justify-center text-[13px] font-medium shrink-0">
                              {v.NOME_VENDEDOR.charAt(0)}
                            </div>
                            {v.VENDEDOR_APELIDO || v.NOME_VENDEDOR}
                            <Plus className="w-3 h-3" />
                          </button>
                        ))}
                    </div>
                  </Card>
                )}
                {filialFiltro === 'todas' && podeEditarVendedor && (
                  <div className="flex items-center gap-2 px-3 py-2 bg-blue-50 border border-blue-200 rounded-lg text-[13px] text-blue-700">
                    <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                    Selecione uma loja especifica para adicionar metas de vendedores.
                  </div>
                )}
                <Card padding="sm">
                  <div className="flex items-center justify-between mb-3">
                    <SectionTitle label={`Metas de vendedores - ${MESES[mesAtivo-1]}/${ano}`} icon={Users} className="mb-0 flex-1" />
                    <span className="text-[12px] text-[var(--ink-ghost)]">{metasVendFiltradas.length} registros</span>
                  </div>
                  {metasVendFiltradas.length === 0 ? (
                    <div className="text-center py-8 text-[13px] text-[var(--ink-ghost)]">
                      Nenhuma meta de vendedor para {MESES[mesAtivo-1]}/{ano}
                      {filialFiltro === 'todas' ? ' - selecione uma loja para adicionar' : ''}
                    </div>
                  ) : (
                    <div className="flex flex-col">
                      {metasVendFiltradas.map(meta => {
                        const nome = meta.APELIDO_VENDEDOR && meta.APELIDO_VENDEDOR !== meta.NOME_VENDEDOR
                          ? meta.APELIDO_VENDEDOR
                          : meta.NOME_VENDEDOR
                        return (
                          <button
                            key={meta.ID ?? `${meta.CODIGO_VENDEDOR}-${meta.CODIGO_FILIAL}-${meta.MES}`}
                            type="button"
                            onClick={() => podeEditarVendedor && setRascunhoVend({ ...meta })}
                            className="flex items-center gap-3 py-2.5 px-1 text-left border-b border-[var(--border)] last:border-0 hover:bg-[var(--bg-subtle)] rounded-lg"
                          >
                            <div className="w-7 h-7 rounded-full bg-[var(--acc-pale)] text-[var(--acc)] flex items-center justify-center text-[12px] font-medium shrink-0">
                              {(nome || '?').charAt(0)}
                            </div>
                            <div className="flex-1 min-w-0">
                              <div className="text-[13px] font-medium text-[var(--ink)] truncate">{nome}</div>
                              <div className="text-[12px] text-[var(--ink-ghost)] truncate">
                                {meta.NOME_FILIAL} · {fmt.currencyShort(meta.META_FATURAMENTO)} · PA {fmt.number(meta.META_PA, 1)}
                              </div>
                            </div>
                            {podeEditarVendedor && <Pencil className="w-3.5 h-3.5 text-[var(--ink-ghost)] shrink-0" />}
                          </button>
                        )
                      })}
                    </div>
                  )}
                </Card>
              </div>
            )}
          </>

        {rascunhoLoja && (
          <Modal
            open
            onClose={() => setRascunhoLoja(null)}
            title={rascunhoLoja.NOME_FILIAL}
            subtitle={`Meta de ${MESES[rascunhoLoja.MES - 1]}/${rascunhoLoja.ANO}`}
            size="md"
            footer={
              <>
                {rascunhoLoja.ID && podeEditarFilial && (
                  <Button variant="secondary" size="md" onClick={() => { deletarMeta(rascunhoLoja.ID!, 'filial', rascunhoLoja.CODIGO_FILIAL); setRascunhoLoja(null) }}>
                    <Trash2 className="w-3.5 h-3.5" /> Excluir
                  </Button>
                )}
                <Button variant="secondary" size="md" onClick={() => setRascunhoLoja(null)}>Fechar</Button>
                {podeEditarFilial && (
                  <Button variant="primary" size="md" loading={!!salvando} onClick={async () => { await salvarMetaFilial(rascunhoLoja); setRascunhoLoja(null) }}>
                    <Save className="w-3.5 h-3.5" /> Salvar
                  </Button>
                )}
              </>
            }
          >
            <div className="grid grid-cols-2 gap-3">
              <label className="block col-span-2">
                <span className="text-[12px] text-[var(--ink-ghost)]">Faturamento</span>
                <InputMeta readonly={!podeEditarFilial} valor={rascunhoLoja.META_FATURAMENTO} prefixo="R$" onChange={v => setRascunhoLoja(m => m && ({ ...m, META_FATURAMENTO: v }))} />
              </label>
              <label className="block">
                <span className="text-[12px] text-[var(--ink-ghost)]">Peças por atendimento</span>
                <InputMeta readonly={!podeEditarFilial} valor={rascunhoLoja.META_PA} onChange={v => setRascunhoLoja(m => m && ({ ...m, META_PA: v }))} />
              </label>
              <label className="block">
                <span className="text-[12px] text-[var(--ink-ghost)]">Ticket médio</span>
                <InputMeta readonly={!podeEditarFilial} valor={rascunhoLoja.META_TM} prefixo="R$" onChange={v => setRascunhoLoja(m => m && ({ ...m, META_TM: v }))} />
              </label>
              <label className="block">
                <span className="text-[12px] text-[var(--ink-ghost)]">Taxa de conversão</span>
                <InputMeta readonly={!podeEditarFilial} valor={rascunhoLoja.META_TC} onChange={v => setRascunhoLoja(m => m && ({ ...m, META_TC: v }))} />
              </label>
              <label className="block">
                <span className="text-[12px] text-[var(--ink-ghost)]">Preço médio</span>
                <InputMeta readonly={!podeEditarFilial} valor={rascunhoLoja.META_PM} prefixo="R$" onChange={v => setRascunhoLoja(m => m && ({ ...m, META_PM: v }))} />
              </label>
              <label className="block">
                <span className="text-[12px] text-[var(--ink-ghost)]">Contatos CRM / mês</span>
                <InputMeta readonly={!podeEditarFilial} valor={Number(rascunhoLoja.META_CRM_CONTATOS ?? 0)} inteiro onChange={v => setRascunhoLoja(m => m && ({ ...m, META_CRM_CONTATOS: v }))} />
                {Number(rascunhoLoja.META_CRM_CONTATOS) > 0 && <span className="text-[11px] text-[var(--ink-ghost)]">{ritmo(Number(rascunhoLoja.META_CRM_CONTATOS), ano, mesAtivo)}</span>}
              </label>
              <label className="block">
                <span className="text-[12px] text-[var(--ink-ghost)]">Retornos CRM / mês</span>
                <InputMeta readonly={!podeEditarFilial} valor={Number(rascunhoLoja.META_CRM_RETORNOS ?? 0)} inteiro onChange={v => setRascunhoLoja(m => m && ({ ...m, META_CRM_RETORNOS: v }))} />
              </label>
            </div>
          </Modal>
        )}

        {rascunhoVend && (
          <Modal
            open
            onClose={() => setRascunhoVend(null)}
            title={rascunhoVend.APELIDO_VENDEDOR || rascunhoVend.NOME_VENDEDOR}
            subtitle={`${rascunhoVend.NOME_FILIAL} · ${MESES[rascunhoVend.MES - 1]}/${rascunhoVend.ANO}`}
            size="md"
            footer={
              <>
                {rascunhoVend.ID && podeEditarVendedor && (
                  <Button variant="secondary" size="md" onClick={() => { deletarMeta(rascunhoVend.ID!, 'vendedor', rascunhoVend.CODIGO_FILIAL); setRascunhoVend(null) }}>
                    <Trash2 className="w-3.5 h-3.5" /> Excluir
                  </Button>
                )}
                <Button variant="secondary" size="md" onClick={() => setRascunhoVend(null)}>Fechar</Button>
                {podeEditarVendedor && (
                  <Button variant="primary" size="md" loading={!!salvando} onClick={async () => { await salvarMetaVendedor(rascunhoVend); setRascunhoVend(null) }}>
                    <Save className="w-3.5 h-3.5" /> Salvar
                  </Button>
                )}
              </>
            }
          >
            <div className="grid grid-cols-2 gap-3">
              <label className="block col-span-2">
                <span className="text-[12px] text-[var(--ink-ghost)]">Faturamento</span>
                <InputMeta readonly={!podeEditarVendedor} valor={rascunhoVend.META_FATURAMENTO} prefixo="R$" onChange={v => setRascunhoVend(m => m && ({ ...m, META_FATURAMENTO: v }))} />
              </label>
              <label className="block">
                <span className="text-[12px] text-[var(--ink-ghost)]">Peças por atendimento</span>
                <InputMeta readonly={!podeEditarVendedor} valor={rascunhoVend.META_PA} onChange={v => setRascunhoVend(m => m && ({ ...m, META_PA: v }))} />
              </label>
              <label className="block">
                <span className="text-[12px] text-[var(--ink-ghost)]">Ticket médio</span>
                <InputMeta readonly={!podeEditarVendedor} valor={rascunhoVend.META_TM} prefixo="R$" onChange={v => setRascunhoVend(m => m && ({ ...m, META_TM: v }))} />
              </label>
              <label className="block">
                <span className="text-[12px] text-[var(--ink-ghost)]">Contatos CRM / mês</span>
                <InputMeta readonly={!podeEditarVendedor} valor={Number(rascunhoVend.META_CRM_CONTATOS ?? 0)} inteiro onChange={v => setRascunhoVend(m => m && ({ ...m, META_CRM_CONTATOS: v }))} />
              </label>
              <label className="block">
                <span className="text-[12px] text-[var(--ink-ghost)]">Retornos CRM / mês</span>
                <InputMeta readonly={!podeEditarVendedor} valor={Number(rascunhoVend.META_CRM_RETORNOS ?? 0)} inteiro onChange={v => setRascunhoVend(m => m && ({ ...m, META_CRM_RETORNOS: v }))} />
              </label>
            </div>
          </Modal>
        )}

    </DashboardLayout>
  )
}
