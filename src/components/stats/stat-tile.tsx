"use client"

import { ArrowDownRight, ArrowUpRight, Minus } from "lucide-react"
import { cn } from "@/lib/utils"

interface StatTileProps {
  etiqueta: string
  valor: string
  /** Variación % contra el período anterior. null = sin base de comparación. */
  delta?: number | null
  /** En gastos, subir es malo: invierte el color del delta. */
  invertirColor?: boolean
  ayuda?: string
  /** Contra qué se compara el delta. */
  comparacion?: string
}

export function StatTile({ etiqueta, valor, delta, invertirColor = true, ayuda, comparacion = "vs. período anterior" }: StatTileProps) {
  const sinDato = delta === null || delta === undefined
  const plano = !sinDato && Math.abs(delta!) < 1
  const sube = !sinDato && delta! > 0

  // Para gastos: subir = rojo, bajar = verde. Para conteos neutros se puede invertir.
  const color = plano
    ? "text-muted-foreground"
    : sube === invertirColor
      ? "text-chart-5"
      : "text-chart-2"

  const Icono = plano ? Minus : sube ? ArrowUpRight : ArrowDownRight

  return (
    <div className="min-w-0 px-4 sm:px-5 py-4">
      <p className="text-xs font-medium text-muted-foreground">{etiqueta}</p>
      <p className="text-xl sm:text-2xl font-semibold tracking-tight text-foreground tabular-nums mt-1 break-words">{valor}</p>
      <div className="flex items-start gap-1 mt-1.5 min-h-4">
        {sinDato ? (
          <span className="text-xs text-muted-foreground">{ayuda ?? "sin período previo"}</span>
        ) : (
          <>
            <Icono aria-hidden="true" className={`mt-px w-3.5 h-3.5 shrink-0 ${color}`} />
            <span className={`text-xs font-medium tabular-nums ${color}`}>
              {Math.abs(delta!).toFixed(0)}%
            </span>
            <span className="text-xs text-muted-foreground">{comparacion}</span>
          </>
        )}
      </div>
    </div>
  )
}

export function StatTileRow({ children, className }: { children: React.ReactNode; className?: string }) {
  return (
    <div className={cn("grid grid-cols-2 lg:grid-cols-4 divide-x divide-y lg:divide-y-0 divide-border rounded-xl border border-border bg-card overflow-hidden", className)}>
      {children}
    </div>
  )
}
