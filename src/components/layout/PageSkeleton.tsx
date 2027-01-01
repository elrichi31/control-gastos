import { PageShell } from "@/components/ui/page-layout"
import { ListCardSkeleton, Skeleton, SkeletonStatus, StatTilesSkeleton } from "@/components/ui/skeleton"

/** Página completa por llegar: mismos márgenes que PageShell y PageHeader para no saltar después. */
export function PageSkeleton() {
  return (
    <PageShell>
      <SkeletonStatus label="Cargando página…">
        <div className="mb-5"><div className="flex h-7 items-center"><Skeleton className="h-5 w-40" /></div><div className="mt-0.5 flex h-5 items-center"><Skeleton className="h-3 w-64 max-w-full" /></div></div>
        <div className="space-y-4"><StatTilesSkeleton /><ListCardSkeleton /></div>
      </SkeletonStatus>
    </PageShell>
  )
}
