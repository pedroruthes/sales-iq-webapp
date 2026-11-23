import { cn } from '@/lib/utils'

function Bone({ className }: { className?: string }) {
  return (
    <div
      className={cn(
        'rounded-xl bg-[var(--bg-subtle)] animate-pulse',
        className
      )}
    />
  )
}

/** Skeleton padrão do conteúdo das páginas do dashboard. */
export function PageSkeleton({ label = 'Carregando…' }: { label?: string }) {
  return (
    <div className="flex flex-col gap-4" aria-busy="true" aria-label={label}>
      <div className="flex items-center justify-between gap-3">
        <span className="text-[12px] text-[var(--ink-ghost)] font-medium">{label}</span>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
        {Array.from({ length: 5 }).map((_, i) => (
          <Bone key={i} className="h-[76px]" />
        ))}
      </div>

      <Bone className="h-[220px]" />

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <Bone className="h-[260px]" />
        <Bone className="h-[260px]" />
      </div>

      <Bone className="h-[180px]" />
    </div>
  )
}
