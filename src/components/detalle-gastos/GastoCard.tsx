'use client'

import { CategoryBadge } from "@/components/gastos/CategoryBadge"
import React from 'react'
import { ExpenseTags } from '@/components/gastos/ExpenseTags'
import { RepeatExpenseButton } from '@/components/gastos/ExpenseDialogProvider'
import { DeleteExpenseButton } from '@/components/gastos/DeleteExpenseButton'
import { EditExpenseOverlay } from '@/components/gastos/EditExpenseOverlay'
import type { Gasto } from '@/types'

interface GastoCardProps {
  gasto: Gasto
  onDeleteGasto: (gastoId: string) => void
  formatMoney: (amount: number) => string
  formatDate: (date: string) => string
  /** Dentro de un día la fecha ya está en el encabezado. */
  hideDate?: boolean
}

export const GastoCard: React.FC<GastoCardProps> = ({ gasto, onDeleteGasto, formatMoney, formatDate, hideDate }) => (
  <div className="relative flex items-start gap-3 px-5 py-3">
    <EditExpenseOverlay expense={gasto} />
    <div className="min-w-0 flex-1">
      <h4 className="text-sm font-medium text-foreground break-words">{gasto.descripcion}</h4>
      <ExpenseTags tags={gasto.tags} />
      <div className="mt-2 flex flex-wrap items-center gap-x-2 gap-y-1.5 text-xs text-muted-foreground">
        <CategoryBadge name={gasto.categoria?.nombre} />
        {!hideDate && <span>{formatDate(gasto.fecha)}</span>}
        <span className="max-w-full truncate" title={gasto.metodo_pago?.nombre}>{gasto.metodo_pago?.nombre || 'Sin método de pago'}</span>
      </div>
    </div>
    <div className="shrink-0 flex flex-col items-end gap-1">
      <span className="text-sm font-medium text-foreground tabular-nums whitespace-nowrap">{formatMoney(gasto.monto)}</span>
      <div className="relative flex"><RepeatExpenseButton expense={gasto} /><DeleteExpenseButton descripcion={gasto.descripcion} onDelete={() => onDeleteGasto(gasto.id.toString())} /></div>
    </div>
  </div>
)
