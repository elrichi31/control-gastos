'use client'

import { Card, CardContent } from '@/components/ui/card'
import { Table, TableBody } from "@/components/ui/table"
import { Receipt } from 'lucide-react'
import type { Expense } from '@/services/expenses'
import { dayTitle, splitByDay } from '@/lib/expense-days'
import { ExpenseTableHead, type ExpenseSort } from './ExpenseTableHead'
import { GastoCard } from './GastoCard'
import { GastoTableRow } from './GastoTableRow'

interface VistaSinAgruparProps {
  gastos: Expense[]
  activeFiltersCount: number
  formatMoney: (amount: number) => string
  formatDate: (dateString: string) => string
  onDeleteGasto: (id: string) => void
  sort?: ExpenseSort
}

export function VistaSinAgrupar({ 
  gastos, 
  activeFiltersCount, 
  formatMoney, 
  formatDate, 
  onDeleteGasto,
  sort
}: VistaSinAgruparProps) {
  const card = (gasto: Expense, hideDate = false) => (
    <GastoCard key={gasto.id} gasto={gasto} hideDate={hideDate} onDeleteGasto={onDeleteGasto} formatMoney={formatMoney} formatDate={formatDate} />
  )
  return (
    <Card className="overflow-clip lg:fill-y">
      <CardContent className="p-0 lg:fill-y">
        {gastos.length === 0 ? (
          <div className="text-center py-12 px-6">
            <Receipt className="w-16 h-16 text-muted-foreground mx-auto mb-4" />
            <h3 className="text-lg font-semibold text-foreground mb-2">
              No se encontraron gastos
            </h3>
            <p className="text-muted-foreground">
              {activeFiltersCount > 0 
                ? "Intenta ajustar los filtros para ver más resultados"
                : "Aún no hay gastos registrados"
              }
            </p>
          </div>
        ) : (
          <>
            {/* Vista de tabla para desktop */}
            <div className="hidden lg:fill-y">
              <Table>
                <ExpenseTableHead sort={sort} />
                <TableBody>
                  {gastos.map((gasto) => (
                    <GastoTableRow
                      key={gasto.id}
                      gasto={gasto}
                      onDeleteGasto={onDeleteGasto}
                      formatMoney={formatMoney}
                      formatDate={formatDate}
                    />
                  ))}
                </TableBody>
              </Table>
            </div>

            {/* Móvil y tablet: por fecha se parte en días con su total; con otro orden va seguida */}
            <div className="lg:hidden divide-y divide-border">
              {!sort || sort.by === 'date' ? splitByDay(gastos).map(({ day, gastos: delDia, total }) => (
                <section key={day} aria-label={dayTitle(day)}>
                  <div className="sticky top-[calc(3.5rem+env(safe-area-inset-top))] z-10 flex items-baseline justify-between gap-3 border-b border-border bg-muted px-5 py-2 text-xs">
                    <h3 className="font-semibold text-foreground">{dayTitle(day)}</h3>
                    <span className="text-muted-foreground tabular-nums">{formatMoney(total)}</span>
                  </div>
                  <div className="divide-y divide-border">{delDia.map(gasto => card(gasto, true))}</div>
                </section>
              )) : gastos.map(gasto => card(gasto))}
            </div>
            <div className="flex divide-x divide-border border-t border-border text-xs text-muted-foreground">
              <p className="px-4 py-2.5"><span className="font-semibold text-foreground tabular-nums">{gastos.length}</span> gastos en vista</p>
              <p className="px-4 py-2.5">Total <span className="font-semibold text-foreground tabular-nums">{formatMoney(gastos.reduce((sum, g) => sum + g.monto, 0))}</span></p>
            </div>
          </>
        )}
      </CardContent>
    </Card>
  )
}
