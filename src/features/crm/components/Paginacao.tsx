import { AdminTableFooter } from '@/components/admin/AdminTableFooter'

export const TAMANHOS_PAGINA = [10, 25, 50, 100]

type Props = {
  total: number
  page: number
  pageSize: number
  onPage: (p: number) => void
  onPageSize: (n: number) => void
  noun?: { singular: string; plural: string }
}

/** Rodapé de paginação (server-side) com seletor de itens por página */
export function Paginacao({ total, page, pageSize, onPage, onPageSize, noun }: Props) {
  return (
    <div className="flex items-center justify-between gap-3 flex-wrap pt-3 mt-1 border-t border-[var(--border)]">
      <div className="flex-1 min-w-[220px]">
        <AdminTableFooter
          total={total}
          totalAll={total}
          page={page}
          pageSize={pageSize}
          onPageChange={onPage}
          noun={noun ?? { singular: 'cliente', plural: 'clientes' }}
        />
      </div>
      <label className="flex items-center gap-2 text-[12px] text-[var(--ink-ghost)]">
        Por página
        <select
          value={pageSize}
          onChange={(e) => onPageSize(Number(e.target.value))}
          className="h-8 px-2 text-[12px] border border-[var(--border)] rounded-lg bg-[var(--surface)] text-[var(--ink)] focus:outline-none focus:border-[var(--acc)]"
        >
          {TAMANHOS_PAGINA.map((n) => <option key={n} value={n}>{n}</option>)}
        </select>
      </label>
    </div>
  )
}
