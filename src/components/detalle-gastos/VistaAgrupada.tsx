'use client'

import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Receipt } from 'lucide-react'
import type { Expense } from '@/services/expenses'
import { GrupoGastos } from './GrupoGastos'
import type { ExpenseSort } from './ExpenseTableHead'
import type { GastoGroup } from '../../hooks/useGastosGrouping'

interface VistaAgrupadaProps {
  gastos: Expense[]
  groupedGastos: GastoGroup[]
  activeFiltersCount: number
  expandedGroups: Set<string>
  formatMoney: (amount: number) => string
  formatDate: (dateString: string) => string
  onDeleteGasto: (id: string) => void
  onToggleGroup: (groupTitle: string) => void
  sort?: ExpenseSort
}

export function VistaAgrupada({ 
  gastos,
  groupedGastos,
  activeFiltersCount,
  expandedGroups,
  formatMoney, 
  formatDate, 
  onDeleteGasto,
  onToggleGroup,
  sort
}: VistaAgrupadaProps) {
  return (
    <Card className="bg-card border-border lg:fill-y">
      <CardHeader>
        <CardTitle className="flex items-center justify-between text-foreground">
          <span>Resultados ({gastos.length} gastos en {groupedGastos.length} grupos)</span>
        </CardTitle>
      </CardHeader>
      <CardContent className="p-0 lg:fill-y lg:overflow-auto scrollbar-hidden">
        {groupedGastos.length === 0 ? (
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
          <div className="space-y-4 p-4">
            {groupedGastos.map((group) => (
              <GrupoGastos
                key={group.key}
                group={group}
                isExpanded={expandedGroups.has(group.key)}
                onToggle={onToggleGroup}
                formatMoney={formatMoney}
                formatDate={formatDate}
                onDeleteGasto={onDeleteGasto}
                sort={sort}
              />
            ))}
          </div>
        )}
      </CardContent>
    </Card>
  )
}
