import { AdminTableFooter, ADMIN_PAGE_SIZE } from '@/components/admin/AdminTableFooter'
import { cn } from '@/lib/utils'

export const TAMANHOS_PAGINA = [10, 25, 50, 100]

const SELECT_ARROW =
  "url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='14' height='14' viewBox='0 0 24 24' fill='none' stroke='%239a97a8' stroke-width='2.5' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpolyline points='6 9 12 15 18 9'/%3E%3C/svg%3E\")"

type Props = {
  total: number
  /** Total antes do filtro (ex.: admin). Default = total */
  totalAll?: number
  page: number
  pageSize?: number
  onPage: (p: number) => void
  onPageSize?: (n: number) => void
  noun?: { singular: string; plural: string }
  className?: string
  /** Esconde quando só há 1 página */
  hideIfSinglePage?: boolean
}

/** Paginação padrão do sistema (mesma do CRM): primeira / ant. / nº / próx. / última */
export function Paginacao({
  total,
  totalAll,
  page,
  pageSize = ADMIN_PAGE_SIZE,
  onPage,
  onPageSize,
  noun,
  className,
  hideIfSinglePage = false,
}: Props) {
  const totalPages = Math.max(1, Math.ceil(total / pageSize))
  if (hideIfSinglePage && totalPages <= 1) return null

  return (
    <div className={cn('flex items-center justify-between gap-3 flex-wrap pt-3 mt-1 border-t border-[var(--border)]', className)}>
      <div className="flex-1 min-w-[200px]">
        <AdminTableFooter
          total={total}
          totalAll={totalAll ?? total}
          page={page}
          pageSize={pageSize}
          onPageChange={onPage}
          noun={noun ?? { singular: 'item', plural: 'itens' }}
        />
      </div>
      {onPageSize && (
        <label className="flex items-center gap-2 text-[12px] text-[var(--ink-ghost)]">
          Por página
          <select
            value={pageSize}
            onChange={(e) => onPageSize(Number(e.target.value))}
            className="h-8 pl-2.5 pr-9 text-[12px] border border-[var(--border)] rounded-lg bg-[var(--surface)] text-[var(--ink)] focus:outline-none focus:border-[var(--acc)] appearance-none bg-[length:12px] bg-[right_0.65rem_center] bg-no-repeat"
            style={{ backgroundImage: SELECT_ARROW }}
          >
            {TAMANHOS_PAGINA.map((n) => (
              <option key={n} value={n}>{n}</option>
            ))}
          </select>
        </label>
      )}
    </div>
  )
}
