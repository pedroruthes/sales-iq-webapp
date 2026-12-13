import { useCallback, useEffect, useMemo, useState } from 'react'
import axios from 'axios'
import { Check, ChevronLeft, ChevronRight, Divide, PhoneCall, Save, Store, UserCheck } from 'lucide-react'
import { addMonths, format } from 'date-fns'
import { Button, Card } from '@/components/ui'
import { upperNome } from '@/lib/utils'
import type { CrmCtx, VendedorLoja } from '../types'
import { MESES } from '../lib/crmUi'
import { Avatar } from './CrmWidgets'

type Dados = {
  diasUteis: number
  loja: { metaContatos: number; metaRetornos: number }
  vendedores: VendedorLoja[]
}

type Par = { contatos: string; retornos: string }

const str = (n: number | null | undefined) => (n && n > 0 ? String(n) : '')
const num = (s: string) => {
  const n = Math.round(Number(s))
  return s.trim() !== '' && Number.isFinite(n) && n > 0 ? n : null
}

function InputMeta({ value, onChange, disabled }: { value: string; onChange: (v: string) => void; disabled?: boolean }) {
  return (
    <input
      type="text"
      inputMode="numeric"
      pattern="[0-9]*"
      value={value}
      disabled={disabled}
      placeholder="—"
      onChange={(e) => {
        const raw = e.target.value.replace(/\D/g, '')
        onChange(raw)
      }}
      className="w-24 h-9 px-2 text-center text-[13px] border border-[var(--border)] rounded-[10px] bg-[var(--surface)] focus:outline-none focus:border-[var(--acc)] disabled:bg-[var(--bg-subtle)] disabled:opacity-60"
    />
  )
}

export function ConfigMetas({ ctx }: { ctx: CrmCtx }) {
  const [ref, setRef] = useState(() => new Date())
  const ano = ref.getFullYear()
  const mes = ref.getMonth() + 1

  const [dados, setDados] = useState<Dados | null>(null)
  const [loja, setLoja] = useState<Par>({ contatos: '', retornos: '' })
  const [vend, setVend] = useState<Record<string, Par>>({})
  const [carregando, setCarregando] = useState(true)
  const [salvando, setSalvando] = useState(false)
  const [msg, setMsg] = useState<{ ok: boolean; texto: string } | null>(null)

  const podeLoja = ctx.perm.metasLoja
  const podeVend = ctx.perm.metasVendedor

  const diasUteisFallback = useMemo(() => {
    const inicio = new Date(ano, mes - 1, 1)
    const fim = new Date(ano, mes, 0)
    let n = 0
    for (let d = new Date(inicio); d <= fim; d.setDate(d.getDate() + 1)) {
      const dia = d.getDay()
      if (dia !== 0 && dia !== 6) n++
    }
    return n
  }, [ano, mes])

  const vazio: Dados = useMemo(
    () => ({ diasUteis: diasUteisFallback, loja: { metaContatos: 0, metaRetornos: 0 }, vendedores: [] }),
    [diasUteisFallback]
  )

  const carregar = useCallback(async () => {
    if (!ctx.lojaId) { setDados(null); setCarregando(false); return }
    setCarregando(true)
    setMsg(null)
    try {
      const { data } = await axios.get<Dados>('/api/crm/config/metas', { params: { filial: ctx.lojaId, ano, mes } })
      setDados(data)
      setLoja({ contatos: str(data.loja.metaContatos), retornos: str(data.loja.metaRetornos) })
      setVend(Object.fromEntries((data.vendedores ?? []).map((v) => [v.codigo, { contatos: str(v.metaContatos), retornos: str(v.metaRetornos) }])))
    } catch {
      // Sem metas cadastradas / falha parcial: ainda permite cadastrar
      setDados(vazio)
      setLoja({ contatos: '', retornos: '' })
      setVend({})
    }
    setCarregando(false)
  }, [ctx.lojaId, ano, mes, vazio])

  useEffect(() => { void carregar() }, [carregar])

  const somaVend = useMemo(() => {
    let c = 0, r = 0
    Object.values(vend).forEach((p) => { c += num(p.contatos) ?? 0; r += num(p.retornos) ?? 0 })
    return { c, r }
  }, [vend])

  const metaLojaC = num(loja.contatos) ?? 0
  const metaLojaR = num(loja.retornos) ?? 0

  const painel = dados ?? vazio

  // Reparte a meta da loja entre os vendedores (a sobra vai de 1 em 1 para os primeiros)
  const dividir = () => {
    if (!painel.vendedores.length) return
    const n = painel.vendedores.length
    const parte = (total: number, i: number) => Math.floor(total / n) + (i < total % n ? 1 : 0)
    setVend(Object.fromEntries(painel.vendedores.map((v, i) => [v.codigo, {
      contatos: metaLojaC ? String(parte(metaLojaC, i)) : '',
      retornos: metaLojaR ? String(parte(metaLojaR, i)) : '',
    }])))
  }

  const salvar = async () => {
    if (!ctx.lojaId) return
    const atual = dados ?? vazio
    setSalvando(true)
    setMsg(null)
    try {
      const base = { codigoFilial: ctx.lojaId, ano, mes }
      if (podeLoja) {
        await axios.post('/api/crm/config/metas', {
          ...base, tipo: 'loja', metaContatos: num(loja.contatos), metaRetornos: num(loja.retornos),
        })
      }
      if (podeVend) {
        for (const v of atual.vendedores) {
          const p = vend[v.codigo] ?? { contatos: '', retornos: '' }
          const mudou = (num(p.contatos) ?? 0) !== (v.metaContatos || 0) || (num(p.retornos) ?? 0) !== (v.metaRetornos || 0)
          if (!mudou) continue
          await axios.post('/api/crm/config/metas', {
            ...base, tipo: 'vendedor', codigoVendedor: v.codigo,
            metaContatos: num(p.contatos), metaRetornos: num(p.retornos),
          })
        }
      }
      ctx.onContatoRegistrado()
      await carregar()
      setMsg({ ok: true, texto: 'Metas salvas.' })
    } catch {
      setMsg({ ok: false, texto: 'Não foi possível salvar as metas.' })
    }
    setSalvando(false)
  }

  return (
    <div className="flex flex-col gap-4">
      <Card padding="sm">
        <div className="flex items-center gap-3 flex-wrap">
          <div className="flex-1 min-w-[240px]">
            <h3 className="text-[14px] font-semibold text-[var(--ink)]">Metas de contato e retorno</h3>
            <p className="text-[12px] text-[var(--ink-ghost)] mt-0.5">
              Defina quantos clientes a loja e cada vendedor devem contatar e quantos devem voltar a comprar no mês.
            </p>
          </div>
          <div className="flex items-center gap-1 bg-[var(--bg-subtle)] p-1 rounded-xl">
            <button type="button" onClick={() => setRef((d) => addMonths(d, -1))} className="w-8 h-8 flex items-center justify-center rounded-lg hover:bg-[var(--surface)]" aria-label="Mês anterior">
              <ChevronLeft className="w-4 h-4 text-[var(--ink-muted)]" />
            </button>
            <div className="min-w-[130px] text-center text-[13px] font-medium text-[var(--ink)]">{MESES[mes - 1]} de {ano}</div>
            <button type="button" onClick={() => setRef((d) => addMonths(d, 1))} className="w-8 h-8 flex items-center justify-center rounded-lg hover:bg-[var(--surface)]" aria-label="Próximo mês">
              <ChevronRight className="w-4 h-4 text-[var(--ink-muted)]" />
            </button>
          </div>
        </div>
      </Card>

      {carregando ? (
        <Card padding="sm"><div className="py-10 text-center text-[13px] text-[var(--ink-ghost)]">Carregando metas…</div></Card>
      ) : !ctx.lojaId ? (
        <Card padding="sm"><div className="py-10 text-center text-[13px] text-[var(--ink-ghost)]">Selecione uma loja para cadastrar metas.</div></Card>
      ) : (
        <>
          <Card padding="sm">
            <div className="flex items-center gap-2 mb-3">
              <Store className="w-4 h-4 text-[var(--acc)]" />
              <h4 className="text-[13px] font-semibold text-[var(--ink)] flex-1">Meta da loja — {ctx.lojaNome}</h4>
              <span className="text-[11px] text-[var(--ink-ghost)]">{painel.diasUteis} dias úteis no mês</span>
            </div>
            <div className="flex items-end gap-5 flex-wrap">
              <label className="block">
                <span className="text-[12px] text-[var(--ink-faint)] flex items-center gap-1 mb-1"><PhoneCall className="w-3 h-3" /> Contatos / mês</span>
                <InputMeta value={loja.contatos} disabled={!podeLoja} onChange={(v) => setLoja((l) => ({ ...l, contatos: v }))} />
              </label>
              <label className="block">
                <span className="text-[12px] text-[var(--ink-faint)] flex items-center gap-1 mb-1"><UserCheck className="w-3 h-3" /> Retornos / mês</span>
                <InputMeta value={loja.retornos} disabled={!podeLoja} onChange={(v) => setLoja((l) => ({ ...l, retornos: v }))} />
              </label>
              {metaLojaC > 0 && painel.diasUteis > 0 && (
                <div className="text-[12px] text-[var(--ink-ghost)] pb-2">
                  ≈ {(metaLojaC / painel.diasUteis).toFixed(1)} contatos por dia útil
                </div>
              )}
              {!podeLoja && <div className="text-[12px] text-[var(--ink-ghost)] pb-2">Somente o gestor do grupo altera a meta da loja.</div>}
            </div>
          </Card>

          <Card padding="sm">
            <div className="flex items-center gap-2 mb-3 flex-wrap">
              <UserCheck className="w-4 h-4 text-[var(--acc)]" />
              <h4 className="text-[13px] font-semibold text-[var(--ink)] flex-1">Meta por vendedor</h4>
              {podeVend && painel.vendedores.length > 0 && (
                <Button variant="secondary" size="sm" onClick={dividir} disabled={!metaLojaC && !metaLojaR}>
                  <Divide className="w-4 h-4" /> Dividir meta da loja igualmente
                </Button>
              )}
            </div>

            {painel.vendedores.length === 0 ? (
              <div className="py-8 text-center text-[13px] text-[var(--ink-ghost)]">Nenhum vendedor ativo nesta loja — você ainda pode cadastrar a meta da loja.</div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full border-collapse">
                  <thead>
                    <tr className="border-b border-[var(--border)] text-[12px] text-[var(--ink-ghost)] uppercase tracking-wider">
                      <th className="text-left font-medium px-2 py-2">Vendedor</th>
                      <th className="text-center font-medium px-2 py-2">Contatos / mês</th>
                      <th className="text-center font-medium px-2 py-2">Retornos / mês</th>
                    </tr>
                  </thead>
                  <tbody>
                    {painel.vendedores.map((v) => {
                      const p = vend[v.codigo] ?? { contatos: '', retornos: '' }
                      return (
                        <tr key={v.codigo} className="border-b border-[var(--border)] last:border-0">
                          <td className="px-2 py-2">
                            <div className="flex items-center gap-2">
                              <Avatar nome={v.nome} className="w-7 h-7 text-[11px]" />
                              <div>
                                <div className="text-[13px] text-[var(--ink)]">{upperNome(v.nome)}</div>
                                {v.cargo && <div className="text-[11px] text-[var(--ink-ghost)]">{v.cargo}</div>}
                              </div>
                            </div>
                          </td>
                          <td className="px-2 py-2 text-center">
                            <InputMeta value={p.contatos} disabled={!podeVend} onChange={(x) => setVend((s) => ({ ...s, [v.codigo]: { ...p, contatos: x } }))} />
                          </td>
                          <td className="px-2 py-2 text-center">
                            <InputMeta value={p.retornos} disabled={!podeVend} onChange={(x) => setVend((s) => ({ ...s, [v.codigo]: { ...p, retornos: x } }))} />
                          </td>
                        </tr>
                      )
                    })}
                    <tr className="bg-[var(--bg-subtle)]">
                      <td className="px-2 py-2 text-[12px] font-medium text-[var(--ink-muted)]">Soma dos vendedores</td>
                      <td className="px-2 py-2 text-center text-[13px] font-semibold text-[var(--ink)]">
                        {somaVend.c}{metaLojaC > 0 && <span className={`text-[11px] font-normal ml-1 ${somaVend.c === metaLojaC ? 'text-[var(--success)]' : 'text-[var(--warn)]'}`}>/ {metaLojaC}</span>}
                      </td>
                      <td className="px-2 py-2 text-center text-[13px] font-semibold text-[var(--ink)]">
                        {somaVend.r}{metaLojaR > 0 && <span className={`text-[11px] font-normal ml-1 ${somaVend.r === metaLojaR ? 'text-[var(--success)]' : 'text-[var(--warn)]'}`}>/ {metaLojaR}</span>}
                      </td>
                    </tr>
                  </tbody>
                </table>
              </div>
            )}

            {(podeLoja || podeVend) && (
              <div className="flex items-center gap-3 mt-4 pt-4 border-t border-[var(--border)]">
                <Button variant="primary" size="sm" onClick={() => void salvar()} loading={salvando}>
                  <Save className="w-4 h-4" /> Salvar metas de {format(ref, 'MM/yyyy')}
                </Button>
                {msg && (
                  <span className={`text-[12px] inline-flex items-center gap-1 ${msg.ok ? 'text-[var(--success)]' : 'text-[var(--danger)]'}`}>
                    {msg.ok && <Check className="w-3.5 h-3.5" />} {msg.texto}
                  </span>
                )}
              </div>
            )}
          </Card>
        </>
      )}
    </div>
  )
}
