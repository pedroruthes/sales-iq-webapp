import { useCallback, useEffect, useMemo, useState } from 'react'
import axios from 'axios'
import { ClipboardList, LayoutDashboard, Settings, Store, Users } from 'lucide-react'
import { DashboardLayout } from '@/components/layout'
import { useContentLoading } from '@/hooks/useSession'
import { useFiliais } from '@/hooks/useFiliais'
import { useFiliaisAtivas } from '@/hooks/useFiliaisAtivas'
import { cn } from '@/lib/utils'
import type { CrmConfig, CrmCtx, CrmModelo, CrmPermissoes } from '@/features/crm/types'
import { ClientesTab } from '@/features/crm/components/ClientesTab'
import { ConfigTab, secoesConfig } from '@/features/crm/components/ConfigTab'
import { FilaTab } from '@/features/crm/components/FilaTab'
import { VisaoGeral } from '@/features/crm/components/VisaoGeral'

type AbaId = 'visao' | 'clientes' | 'fila' | 'config'

const CONFIG_PADRAO: CrmConfig = {
  janelaRetornoDias: 15,
  gapReativacaoDias: 45,
  diasInativoPadrao: 90,
  diasRecontato: 7,
  descontoPadrao: 15,
  telefoneLoja: '',
}

const PERMISSOES_PADRAO: CrmPermissoes = {
  editarConfig: false,
  editarModelos: false,
  distribuir: false,
  metasLoja: false,
  metasVendedor: false,
  somenteProprios: true,
}

export default function CRMPage() {
  const { data: filiais, isLoading: lFiliais } = useFiliais()
  const { filiaisAtivas } = useFiliaisAtivas()

  const [aba, setAba] = useState<AbaId>('visao')
  const [configSub, setConfigSub] = useState('metas')
  const [segmentoInicial, setSegmentoInicial] = useState<string | undefined>()
  const [lojaSel, setLojaSel] = useState('')
  const [versao, setVersao] = useState(0)

  const [config, setConfig] = useState<CrmConfig>(CONFIG_PADRAO)
  const [perm, setPerm] = useState<CrmPermissoes>(PERMISSOES_PADRAO)
  const [codigoVendedor, setCodigoVendedor] = useState<string | null>(null)
  const [modelos, setModelos] = useState<CrmModelo[]>([])
  const [cfgPronta, setCfgPronta] = useState(false)
  const filiaisKey = filiaisAtivas.join(',')

  const lojas = useMemo(() => {
    const ativas = new Set(filiaisAtivas.map((f) => f.trim()))
    return (filiais ?? [])
      .filter((f) => ativas.has(String(f.COD_FILIAL).trim()))
      .map((f) => ({ cod: String(f.COD_FILIAL).trim(), nome: String(f.FILIAL ?? f.COD_FILIAL).trim() }))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [filiais, filiaisKey])

  // Loja única para fila, distribuição e configurações
  const lojaId = useMemo(() => {
    if (filiaisAtivas.length === 1) return filiaisAtivas[0]
    if (lojaSel && filiaisAtivas.includes(lojaSel)) return lojaSel
    return filiaisAtivas[0] ?? ''
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [filiaisKey, lojaSel])
  const lojaNome = lojas.find((l) => l.cod === lojaId)?.nome ?? (lojaId || 'Loja')

  // Configuração e permissões
  const recarregarConfig = useCallback(() => {
    if (!lojaId) { setCfgPronta(true); return }
    axios.get('/api/crm/config', { params: { filiais: lojaId } })
      .then((r) => {
        setConfig({ ...CONFIG_PADRAO, ...(r.data.config ?? {}) })
        setPerm({ ...PERMISSOES_PADRAO, ...(r.data.permissoes ?? {}) })
        setCodigoVendedor(r.data.codigoVendedor ?? null)
      })
      .catch(() => undefined)
      .finally(() => setCfgPronta(true))
  }, [lojaId])
  useEffect(() => { recarregarConfig() }, [recarregarConfig])

  // Modelos de mensagem da loja
  const recarregarModelos = useCallback(() => {
    if (!lojaId) { setModelos([]); return }
    axios.get('/api/crm/modelos', { params: { filiais: lojaId } })
      .then((r) => setModelos(r.data.data ?? []))
      .catch(() => setModelos([]))
  }, [lojaId])
  useEffect(() => { recarregarModelos() }, [recarregarModelos])

  const temConfig = secoesConfig(perm).length > 0

  // Aba de configurações some se o perfil não pode configurar nada
  useEffect(() => { if (aba === 'config' && cfgPronta && !temConfig) setAba('visao') }, [aba, cfgPronta, temConfig])

  const irPara = useCallback((destino: AbaId, sub?: string) => {
    if (destino === 'config' && sub) setConfigSub(sub)
    if (destino === 'clientes') setSegmentoInicial(sub)
    setAba(destino)
  }, [])

  const ctx: CrmCtx = {
    filiais: filiaisAtivas,
    lojaId,
    lojaNome,
    lojas,
    onTrocarLoja: setLojaSel,
    config,
    perm,
    modelos,
    recarregarModelos,
    recarregarConfig,
    codigoVendedor,
    onContatoRegistrado: () => setVersao((n) => n + 1),
    irPara,
  }

  const pageLoading = useContentLoading({
    filiaisLoading: lFiliais,
    filiaisQuery: filiaisAtivas,
    waiting: [!cfgPronta],
  })

  const abas: { id: AbaId; label: string; desc: string; icon: typeof Users }[] = [
    { id: 'visao', label: 'Visão geral', desc: 'Metas e resultados', icon: LayoutDashboard },
    { id: 'clientes', label: 'Clientes', desc: 'Aniversariantes e inativos', icon: Users },
    { id: 'fila', label: perm.somenteProprios ? 'Minha fila' : 'Fila de contatos', desc: perm.somenteProprios ? 'Clientes para você contatar' : 'Distribuição entre vendedores', icon: ClipboardList },
    ...(temConfig ? [{ id: 'config' as const, label: 'Configurações', desc: 'Metas, modelos e parâmetros', icon: Settings }] : []),
  ]

  const mostrarLoja = lojas.length > 1 && (aba === 'fila' || aba === 'config')

  return (
    <DashboardLayout
      titulo="CRM"
      subtitulo="Relacionamento e comunicação com clientes"
      loading={pageLoading}
      actions={
        mostrarLoja ? (
          <label className="flex items-center gap-2 text-[12px] text-[var(--ink-ghost)]">
            <Store className="w-4 h-4" />
            <select
              value={lojaId}
              onChange={(e) => setLojaSel(e.target.value)}
              className="h-9 px-3 text-[13px] border border-[var(--border)] rounded-[10px] bg-[var(--surface)] text-[var(--ink)] focus:outline-none focus:border-[var(--acc)]"
            >
              {lojas.map((l) => <option key={l.cod} value={l.cod}>{l.nome}</option>)}
            </select>
          </label>
        ) : undefined
      }
    >
      <div className={cn('grid gap-3', abas.length === 4 ? 'grid-cols-2 lg:grid-cols-4' : 'grid-cols-3')}>
        {abas.map((a) => {
          const Icon = a.icon
          const ativo = aba === a.id
          return (
            <button
              key={a.id}
              type="button"
              onClick={() => setAba(a.id)}
              className={cn(
                'flex items-center gap-3 p-3 rounded-[14px] border transition-all text-left',
                ativo
                  ? 'bg-[var(--acc-pale)] border-[var(--acc-border)] shadow-[var(--shadow-card2)]'
                  : 'bg-[var(--surface)] border-[var(--border)] hover:border-[var(--acc-border)] shadow-[var(--shadow-card)]'
              )}
            >
              <div className={cn('w-9 h-9 rounded-lg flex items-center justify-center shrink-0', ativo ? 'bg-[var(--acc)] text-white' : 'bg-[var(--bg-subtle)] text-[var(--ink-faint)]')}>
                <Icon className="w-4 h-4" />
              </div>
              <div className="min-w-0">
                <div className={cn('text-[13px] font-medium', ativo ? 'text-[var(--acc)]' : 'text-[var(--ink)]')}>{a.label}</div>
                <div className="text-[12px] text-[var(--ink-ghost)] truncate">{a.desc}</div>
              </div>
            </button>
          )
        })}
      </div>

      {aba === 'visao' && <VisaoGeral ctx={ctx} versao={versao} />}
      {aba === 'clientes' && <ClientesTab key={segmentoInicial ?? 'x'} ctx={ctx} segmentoInicial={segmentoInicial} />}
      {aba === 'fila' && <FilaTab ctx={ctx} />}
      {aba === 'config' && temConfig && <ConfigTab ctx={ctx} secao={configSub} onSecao={setConfigSub} />}
    </DashboardLayout>
  )
}
