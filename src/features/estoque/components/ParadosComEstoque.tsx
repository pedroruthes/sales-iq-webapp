import { useState } from 'react'
import { AlertTriangle, Package } from 'lucide-react'
import { Card, SectionTitle, Badge } from '@/components/ui'
import { Paginacao } from '@/components/Paginacao'
import { fmt, cn } from '@/lib/utils'
import { format } from 'date-fns'
import { ptBR } from 'date-fns/locale'
import { GradeTamanhos, type TamanhoEstoque } from './GradeTamanhos'
import {
  EstoqueTabelaFiltros,
  filtrarEstoqueItems,
  useEstoqueFiltros,
} from './EstoqueTabelaFiltros'

interface Item {
  PRODUTO: string; DESC_PRODUTO: string; GRUPO_PRODUTO: string
  DESC_COR_PRODUTO: string; COR_PRODUTO: string; FILIAL: string
  ESTOQUE: number; ultimaVenda: string | null; diasParado: number
  custoMedio: number; valorEstoque: number; grade?: TamanhoEstoque[] | null
}

export function ParadosComEstoque({ dados }: { dados: Item[] }) {
  const [filtros, setFiltros] = useEstoqueFiltros()
  const [pagina, setPagina] = useState(1)
  const [porPagina, setPorPagina] = useState(25)
  const filtrados = filtrarEstoqueItems(dados, filtros)
  const filtroKey = `${dados.length}|${filtros.busca}|${filtros.cor}|${filtros.grupo}|${filtros.tamanhos.join(',')}`
  const [chaveVista, setChaveVista] = useState(filtroKey)
  if (filtroKey !== chaveVista) {
    setChaveVista(filtroKey)
    setPagina(1)
  }
  const paginaAtual = filtroKey === chaveVista ? pagina : 1
  const paginaItens = filtrados.slice((paginaAtual - 1) * porPagina, paginaAtual * porPagina)
  const valorTotal = filtrados.reduce((a, d) => a + d.valorEstoque, 0)
  const qtdSkus = filtrados.length

  if (!dados.length) return (
    <Card>
      <SectionTitle label="Produtos com estoque parado" icon={Package} />
      <div className="text-center py-8 text-[13px] text-[var(--ink-ghost)]">
        Nenhum produto parado com estoque no período
      </div>
    </Card>
  )

  return (
    <Card padding="sm">
      <div className="flex items-center justify-between mb-2">
        <SectionTitle label="Estoque parado — com saldo > 0" icon={Package} className="mb-0 flex-1" />
        <Badge variant="danger">{qtdSkus} SKUs</Badge>
      </div>

      <EstoqueTabelaFiltros dados={dados} value={filtros} onChange={setFiltros} />

      {valorTotal > 0 && (
        <div className="mb-3 px-3 py-2 bg-[var(--danger-bg)] border border-red-200 rounded-lg text-[13px] text-[var(--danger)] flex items-center gap-2">
          <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
          {fmt.currency(valorTotal)} em estoque parado (filtro atual) — capital imobilizado sem giro
        </div>
      )}

      <div className="overflow-x-auto">
        <table className="w-full border-collapse">
          <thead>
            <tr className="border-b border-[var(--border)]">
              {['Produto', 'Cor', 'Grupo', 'Filial', 'Grade', 'Estoque', 'Última venda', 'Parado há', 'Custo', 'Valor parado'].map((h, i) => (
                <th key={h} className={cn(
                  'text-[11px] text-[var(--ink-ghost)] uppercase tracking-wider px-2 py-2 font-medium whitespace-nowrap',
                  i >= 5 ? 'text-right' : 'text-left'
                )}>{h}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {paginaItens.map((item) => {
              const faixa = item.diasParado >= 180 ? 'danger' : item.diasParado >= 90 ? 'warn' : 'neutral'
              const corLabel = item.DESC_COR_PRODUTO || item.COR_PRODUTO || '—'
              return (
                <tr key={`${item.PRODUTO}-${item.COR_PRODUTO}-${item.FILIAL}`}
                  className="border-b border-[var(--border)] last:border-0 hover:bg-[var(--bg-subtle)] transition-colors">
                  <td className="px-2 py-2.5">
                    <div className="text-[13px] font-medium text-[var(--ink)]">{item.PRODUTO}</div>
                    <div className="text-[11px] text-[var(--ink-faint)] max-w-[180px] truncate">{item.DESC_PRODUTO}</div>
                  </td>
                  <td className="px-2 py-2.5">
                    <div className="text-[12px] text-[var(--ink)]">{corLabel}</div>
                    {item.DESC_COR_PRODUTO && item.COR_PRODUTO && item.DESC_COR_PRODUTO !== item.COR_PRODUTO && (
                      <div className="text-[10px] text-[var(--ink-ghost)]">{item.COR_PRODUTO}</div>
                    )}
                  </td>
                  <td className="px-2 py-2 text-[12px] text-[var(--ink-ghost)]">{item.GRUPO_PRODUTO}</td>
                  <td className="px-2 py-2 text-[12px] text-[var(--ink-ghost)]">{item.FILIAL}</td>
                  <td className="px-2 py-2 min-w-[160px]">
                    <GradeTamanhos grade={item.grade} filtroTamanhos={filtros.tamanhos} />
                  </td>
                  <td className="px-2 py-2 text-right">
                    <span className="text-[12px] font-medium text-[var(--ink)] tabular-nums">{item.ESTOQUE}</span>
                  </td>
                  <td className="px-2 py-2 text-[12px] text-[var(--ink-muted)] text-right whitespace-nowrap">
                    {item.ultimaVenda
                      ? format(new Date(item.ultimaVenda), 'dd/MM/yy', { locale: ptBR })
                      : 'Nunca vendeu'}
                  </td>
                  <td className="px-2 py-2 text-right">
                    <Badge variant={faixa as any}>{item.diasParado}d</Badge>
                  </td>
                  <td className="px-2 py-2 text-[12px] text-[var(--ink-muted)] text-right tabular-nums">
                    {item.custoMedio > 0 ? fmt.currency(item.custoMedio) : '—'}
                  </td>
                  <td className="px-2 py-2 text-right">
                    <span className={cn('text-[13px] font-medium tabular-nums',
                      item.valorEstoque > 5000 ? 'text-[var(--danger)]' : item.valorEstoque > 1000 ? 'text-[var(--warn)]' : 'text-[var(--ink-muted)]')}>
                      {item.valorEstoque > 0 ? fmt.currencyShort(item.valorEstoque) : '—'}
                    </span>
                  </td>
                </tr>
              )
            })}
            {!filtrados.length && (
              <tr>
                <td colSpan={10} className="px-3 py-8 text-center text-[13px] text-[var(--ink-ghost)]">
                  Nenhum item com os filtros selecionados
                </td>
              </tr>
            )}
          </tbody>
          </table>
        </div>
      <Paginacao
        total={filtrados.length}
        page={paginaAtual}
        pageSize={porPagina}
        onPage={setPagina}
        onPageSize={(n) => { setPorPagina(n); setPagina(1) }}
        noun={{ singular: 'produto', plural: 'produtos' }}
      />
    </Card>
  )
}
