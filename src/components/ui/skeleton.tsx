import type { ReactNode } from "react"
import { Card } from "@/components/ui/card"
import { StatTileRow } from "@/components/stats/stat-tile"
import { cn } from "@/lib/utils"

/** Un trazo del esqueleto; es un <span> para poder ir también dentro de un párrafo. El tono sale del texto, no de la tarjeta, para que se vea en claro y en oscuro. */
export function Skeleton({ className }: { className?: string }) {
  return <span className={cn("block h-4 rounded-md bg-foreground/[0.08] motion-safe:animate-pulse", className)} />
}

/** Descripción de PageHeader por llegar, con el alto de su línea. */
export const DescriptionSkeleton = () => <span className="flex h-5 items-center"><Skeleton className="h-3 w-48" /></span>

/** Envuelve los trazos: el lector de pantalla oye una sola frase y no los recorre. */
export function SkeletonStatus({ label, className, children }: { label: string; className?: string; children: ReactNode }) {
  return <div role="status"><span className="sr-only">{label}</span><div aria-hidden="true" className={className}>{children}</div></div>
}

/** Mismas medidas que StatTile, para que al llegar los datos nada se mueva. */
export function StatTilesSkeleton({ className }: { className?: string }) {
  return (
    <StatTileRow className={className}>
      {[0, 1, 2, 3].map(i => (
        <div key={i} className="min-w-0 px-4 py-4 sm:px-5">
          <div className="flex h-4 items-center"><Skeleton className="h-3 w-20" /></div>
          <div className="mt-1 flex h-7 items-center sm:h-8"><Skeleton className="h-6 w-24 max-w-full" /></div>
          <div className="mt-1.5 flex h-4 items-center"><Skeleton className="h-3 w-28 max-w-full" /></div>
        </div>
      ))}
    </StatTileRow>
  )
}

const BARS = ["h-2/5", "h-3/5", "h-1/3", "h-4/5", "h-1/2", "h-2/3", "h-1/4", "h-3/5", "h-2/5", "h-3/4", "h-1/2", "h-1/3"]
export function ChartSkeleton({ className }: { className?: string }) {
  return (
    <Card className={cn("flex h-80 flex-col gap-5 p-5", className)}>
      <div className="space-y-2"><Skeleton className="w-40" /><Skeleton className="h-3 w-56 max-w-full" /></div>
      <div className="flex min-h-0 flex-1 items-end gap-2 sm:gap-3">{BARS.map((height, i) => <Skeleton key={i} className={cn("flex-1 rounded-b-none", height)} />)}</div>
    </Card>
  )
}

/** Gráfico que aún se descarga, como `loading` de next/dynamic. */
export const ChartLoading = () => <SkeletonStatus label="Cargando gráfico"><ChartSkeleton /></SkeletonStatus>

/** Filas de una tabla o lista: nombre, detalle y monto; `wide` añade la etiqueta que solo cabe a todo el ancho. */
export function RowsSkeleton({ rows = 5, wide = false, className }: { rows?: number; wide?: boolean; className?: string }) {
  return (
    <div className={cn("divide-y divide-border", className)}>
      {Array.from({ length: rows }, (_, i) => (
        <div key={i} className="flex items-center gap-4 px-5 py-3">
          <div className="min-w-0 flex-1 space-y-2"><Skeleton className={cn("max-w-full", i % 2 ? "w-28" : "w-40")} /><Skeleton className="h-3 w-24 max-w-full" /></div>
          {wide && <Skeleton className="hidden h-5 w-20 rounded-full sm:block" />}
          <Skeleton className="w-16" />
        </div>
      ))}
    </div>
  )
}

export function ListCardSkeleton({ rows, className }: { rows?: number; className?: string }) {
  return <Card className={cn("overflow-hidden", className)}><div className="p-5 pb-3"><Skeleton className="w-36" /></div><RowsSkeleton rows={rows} /></Card>
}

/** Opciones en forma de chip (categorías, métodos de pago) mientras llega el catálogo. */
export function ChipsSkeleton() {
  return <div aria-hidden="true" className="flex gap-2 overflow-hidden py-1 sm:flex-wrap">{["w-24", "w-28", "w-20", "w-24"].map((width, i) => <Skeleton key={i} className={cn("h-10 shrink-0 rounded-full sm:h-9", width)} />)}</div>
}
