"use client"

import { StatTile, StatTileRow } from '@/components/stats/stat-tile'

interface EstadisticasResumenProps {
  statistics: {
    total: number
    count: number
    average: number
    categoryStats: Array<{
      categoria: string
      total: number
      count: number
      percentage: number
    }>
  }
  formatMoney: (amount: number) => string
}

export function EstadisticasResumen({ statistics, formatMoney }: EstadisticasResumenProps) {
  return (
    <>
    {/* En el teléfono, una línea: así los gastos se ven sin bajar. */}
    <dl className="flex items-baseline gap-x-5 sm:hidden">
      <div><dt className="sr-only">Total gastado</dt><dd className="text-2xl font-semibold tracking-tight tabular-nums">{formatMoney(statistics.total)}</dd></div>
      <div><dt className="sr-only">Gastos encontrados</dt><dd className="text-[13px] text-muted-foreground tabular-nums">{statistics.count} {statistics.count === 1 ? 'gasto' : 'gastos'}{statistics.count > 0 && ` · ${formatMoney(statistics.average)} en promedio`}</dd></div>
    </dl>
    <StatTileRow className="max-sm:hidden">
      <StatTile etiqueta="Total gastado" valor={formatMoney(statistics.total)} ayuda="según filtros actuales" />
      <StatTile etiqueta="Transacciones" valor={String(statistics.count)} ayuda="gastos encontrados" />
      <StatTile etiqueta="Ticket promedio" valor={formatMoney(statistics.average)} ayuda="por gasto" />
      <StatTile etiqueta="Categorías" valor={String(statistics.categoryStats.length)} ayuda="con gastos registrados" />
    </StatTileRow>
    </>
  )
}
