'use client'

import { Table, TableBody } from "@/components/ui/table"
import { ChevronDown, ChevronRight } from 'lucide-react'

import { ExpenseTableHead, type ExpenseSort } from './ExpenseTableHead'
import { GastoCard } from './GastoCard'
import { GastoTableRow } from './GastoTableRow'
import type { GastoGroup } from '../../hooks/useGastosGrouping'

interface GrupoGastosProps {
  group: GastoGroup
  isExpanded: boolean
  onToggle: (groupTitle: string) => void
  formatMoney: (amount: number) => string
  formatDate: (dateString: string) => string
  onDeleteGasto: (id: string) => void
  sort?: ExpenseSort
}

export function GrupoGastos({ 
  group, 
  isExpanded,
  onToggle,
  formatMoney, 
  formatDate, 
  onDeleteGasto,
  sort
}: GrupoGastosProps) {
  return (
    <div className="border border-border rounded-xl overflow-hidden">
      <button
        type="button"
        aria-expanded={isExpanded}
        className="flex w-full items-center justify-between p-4 text-left bg-muted hover:bg-accent transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring"
        onClick={() => onToggle(group.key)}
      >
        <span className="flex items-center gap-3">
          {isExpanded ? (
            <ChevronDown aria-hidden="true" className="w-5 h-5 text-muted-foreground" />
          ) : (
            <ChevronRight aria-hidden="true" className="w-5 h-5 text-muted-foreground" />
          )}
          <span>
            <span className="block font-semibold text-foreground">{group.title}</span>
            <span className="block text-sm text-muted-foreground">
              {group.gastos.length} gasto{group.gastos.length !== 1 ? 's' : ''}
            </span>
          </span>
        </span>
        <span className="text-sm font-medium text-foreground tabular-nums">{formatMoney(group.total)}</span>
      </button>
      
      {isExpanded && (
        <div className="border-t border-border">
          {/* Vista de tabla para desktop */}
          <div className="hidden lg:block">
            <Table>
              <ExpenseTableHead sort={sort} />
              <TableBody>
                {group.gastos.map((gasto) => (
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

          {/* Vista de tarjetas para móvil y tablet */}
          <div className="lg:hidden divide-y divide-border">
            {group.gastos.map((gasto) => (
              <GastoCard
                key={gasto.id}
                gasto={gasto}
                onDeleteGasto={onDeleteGasto}
                formatMoney={formatMoney}
                formatDate={formatDate}
              />
            ))}
          </div>
        </div>
      )}
    </div>
  )
}
