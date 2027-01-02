"use client"

import { EmptyMonths } from "@/components/presupuesto/EmptyMonths"
import { PresupuestoGrid } from "@/components/presupuesto/PresupuestoGrid"
import { allMonths } from "@/lib/constants"
import type { MonthlyDataGrid } from "@/services/budget-general"

interface BudgetContentProps {
  selectedYear: string
  monthsByYear: { [year: string]: string[] }
  dataByYear: { [year: string]: MonthlyDataGrid }
  isMonthDialogOpen: boolean
  setIsMonthDialogOpen: (open: boolean) => void
  onAddMonth: (monthValue: string) => Promise<boolean>
  onRemoveMonth: (monthValue: string) => Promise<boolean>
  // Validation props
  canAddMonth: boolean
  currentMonth: number
  availableMonths: { name: string; value: string; number: number; disabled?: boolean }[]
  areAllMonthsUsed: boolean
  /** Número del mes que se está creando o quitando. */
  addingMonth: number | null
  removingMonth: number | null
}

export function BudgetContent({
  selectedYear,
  monthsByYear,
  dataByYear,
  isMonthDialogOpen,
  setIsMonthDialogOpen,
  onAddMonth,
  onRemoveMonth,
  canAddMonth,
  currentMonth,
  availableMonths,
  areAllMonthsUsed,
  addingMonth,
  removingMonth
}: BudgetContentProps) {
  const currentMonths = monthsByYear[selectedYear] || []
  const monthlyData = dataByYear[selectedYear] || {}

  // Manejo de agregar mes con validación
  const handleAddMonth = async (monthValue: string) => {
    const success = await onAddMonth(monthValue)
    if (success) {
      setIsMonthDialogOpen(false)
    }
  }

  // Si no hay meses creados
  if (currentMonths.length === 0) {
    if (canAddMonth) {
      return (
        <EmptyMonths
          allMonths={availableMonths}
          isOpen={isMonthDialogOpen}
          setIsOpen={setIsMonthDialogOpen}
          onAdd={handleAddMonth}
          addingMonth={addingMonth}
          current={currentMonth > 0 ? { anio: Number(selectedYear), mes: currentMonth } : undefined}
        />
      )
    } else {
      return (
        <div className="text-center py-8">
          <p className="text-muted-foreground">No puedes crear presupuestos para años anteriores.</p>
        </div>
      )
    }
  }

  // Si hay meses creados
  return (
    <>
      <PresupuestoGrid
        activeMonths={currentMonths}
        allMonths={allMonths}
        monthlyData={monthlyData}
        currentMonth={currentMonth}
        onRemoveMonth={onRemoveMonth}
        addingMonth={addingMonth}
        removingMonth={removingMonth}
        availableMonths={availableMonths}
        isMonthDialogOpen={isMonthDialogOpen}
        setIsMonthDialogOpen={setIsMonthDialogOpen}
        onAddMonth={canAddMonth ? handleAddMonth : () => {}}
        canAddMonth={canAddMonth}
        selectedYear={selectedYear}
      />
      
      {/* Mensaje cuando todos los meses están siendo utilizados */}
      {areAllMonthsUsed && (
        <div className="text-center py-8">
          <p className="text-muted-foreground">Todos los meses del año están siendo utilizados</p>
        </div>
      )}
    </>
  )
}
