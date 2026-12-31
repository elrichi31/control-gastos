'use client'

import { CategoryBadge } from "@/components/gastos/CategoryBadge"
import { ExpenseTags } from '@/components/gastos/ExpenseTags'
import { Button } from '@/components/ui/button'
import { RepeatExpenseButton } from '@/components/gastos/ExpenseDialogProvider'
import { DeleteExpenseButton } from '@/components/gastos/DeleteExpenseButton'
import { TableCell, TableRow } from "@/components/ui/table"
import { useState } from 'react'
import dynamic from 'next/dynamic'
import { Pencil } from 'lucide-react'
import { paymentIcon } from '@/lib/expense-icons'
import type { Expense } from '@/services/expenses'

// Con `loading` next/dynamic crea su propio Suspense; sin él la carga sube a app/loading.tsx y tapa toda la página.
const EditExpenseDialog = dynamic(() => import('@/components/gastos/EditExpenseDialog').then(m => m.EditExpenseDialog), { loading: () => <p role="status" className="fixed inset-x-4 top-20 z-50 rounded-lg border bg-background p-4 text-center shadow-lg">Abriendo editor…</p> })

interface GastoTableRowProps {
  gasto: Expense
  onDeleteGasto: (id: string) => void
  formatMoney: (amount: number) => string
  formatDate: (dateString: string) => string
}

export function GastoTableRow({ 
  gasto, 
  onDeleteGasto,
  formatMoney,
  formatDate
}: GastoTableRowProps) {
  const [showEdit, setShowEdit] = useState(false)
  const PaymentIcon = paymentIcon(gasto.metodo_pago?.nombre ?? '')

  return (
    <TableRow>
      <TableCell className="font-medium px-4 py-1.5 w-[180px] min-w-[180px]">
        <button
          type="button"
          onClick={() => setShowEdit(true)}
          title="Editar gasto"
          className="rounded-sm pr-2 text-left text-sm break-words text-foreground underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-ring"
        >
          {gasto.descripcion}
        </button>
        <ExpenseTags tags={gasto.tags} />
      </TableCell>
      <TableCell className="px-3 py-1.5 w-[140px] min-w-[140px]">
        <CategoryBadge name={gasto.categoria?.nombre} fallback="Otros" />
      </TableCell>
      <TableCell className="px-3 py-1.5 w-[150px] min-w-[150px]">
        <div className="flex items-center gap-2 min-w-0 text-muted-foreground">
          <PaymentIcon aria-hidden="true" className="h-4 w-4 shrink-0" />
          <span className="text-xs truncate">
            {gasto.metodo_pago?.nombre || 'Sin método'}
          </span>
        </div>
      </TableCell>
      <TableCell className="px-3 py-1.5 w-[100px] min-w-[100px]">
        <span className="text-xs whitespace-nowrap text-muted-foreground">
          {formatDate(gasto.fecha)}
        </span>
      </TableCell>
      <TableCell className="text-right font-medium text-foreground tabular-nums px-3 py-1.5 w-[100px] min-w-[100px]">
        <span className="text-sm whitespace-nowrap">
          {formatMoney(gasto.monto)}
        </span>
      </TableCell>
      <TableCell className="text-center px-3 py-1.5 w-[100px] min-w-[100px]">
        <div className="flex items-center justify-center gap-1">
        <Button
          size="icon-sm"
          onClick={() => setShowEdit(true)}
          variant="ghost"
          aria-label={`Editar gasto: ${gasto.descripcion}`}
        >
          <Pencil className="h-4 w-4" />
        </Button>
        <RepeatExpenseButton expense={gasto} />
        <DeleteExpenseButton descripcion={gasto.descripcion} onDelete={() => onDeleteGasto(gasto.id.toString())} />
        </div>
        {showEdit && <EditExpenseDialog expense={gasto} open={showEdit} onOpenChange={setShowEdit} onSaved={() => {}} />}
      </TableCell>
    </TableRow>
  )
}
