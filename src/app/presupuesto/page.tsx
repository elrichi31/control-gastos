"use client"

import { useState } from "react"
import { PageShell, PageHeader } from "@/components/ui/page-layout"
import { Card } from "@/components/ui/card"
import { Skeleton, SkeletonStatus, StatTilesSkeleton } from "@/components/ui/skeleton"
import { PageTitle } from "@/components/layout/PageTitle"
import { YearSelector } from "@/components/presupuesto/YearSelector"
import { BudgetContent } from "@/components/presupuesto/BudgetContent"
import { useBudgetData } from "@/hooks/useBudgetData"
import { useBudgetValidation } from "@/hooks/useBudgetValidation"

export default function HomePage() {
  const currentYear = new Date().getFullYear().toString()
  const [selectedYear, setSelectedYear] = useState<string>(currentYear)
  const [isMonthDialogOpen, setIsMonthDialogOpen] = useState(false)
  
  // Hooks personalizados para manejo de datos y validación
  const budgetData = useBudgetData(selectedYear)
  const validation = useBudgetValidation(selectedYear, budgetData.monthsByYear)

  // Manejo de cambio de año
  const handleYearChange = (year: string) => {
    setSelectedYear(year)
  }

  // Manejo de agregar mes con validación
  const handleAddMonth = async (monthValue: string): Promise<boolean> => {
    const { isValid, errorMsg } = validation.validateAddMonth(monthValue)
    
    if (!isValid) {
      budgetData.setErrorMsg(errorMsg)
      return false
    }
    
    return await budgetData.addMonth(monthValue)
  }

  return (
    <PageShell>
      <PageTitle customTitle={`Presupuestos ${selectedYear} - BethaSpend`} />

      {/* Título y selector de año en la misma línea; en móvil se apilan */}
      <PageHeader title="Presupuesto" description="Planifica y sigue tu gasto mes a mes."
        actions={<YearSelector selectedYear={selectedYear} setSelectedYear={handleYearChange} />} />

      {budgetData.errorMsg && (
        <div className="rounded-xl border border-destructive/40 bg-destructive/10 px-4 py-3 mb-4">
          <p className="text-sm text-destructive">{budgetData.errorMsg}</p>
        </div>
      )}

      {budgetData.isLoading ? (
        <SkeletonStatus label="Cargando presupuestos" className="space-y-6">
          <div><Skeleton className="mb-3 h-5 w-36" /><StatTilesSkeleton /></div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 sm:gap-4 lg:grid-cols-3 xl:grid-cols-4">
            {[0, 1, 2, 3].map(i => (
              <Card key={i} className="h-[194px] p-4">
                <div className="flex justify-between"><Skeleton className="h-5 w-24" /><Skeleton className="h-5 w-16 rounded-full" /></div>
                <Skeleton className="mt-6 h-3 w-28" /><Skeleton className="mt-3 h-6 w-32" /><Skeleton className="mt-3 h-3 w-20" />
                <div className="mt-4 border-t border-border/70 pt-4"><Skeleton className="h-3 w-36" /></div>
              </Card>
            ))}
          </div>
        </SkeletonStatus>
      ) : (
        <BudgetContent
          selectedYear={selectedYear}
          monthsByYear={budgetData.monthsByYear}
          dataByYear={budgetData.dataByYear}
          isMonthDialogOpen={isMonthDialogOpen}
          setIsMonthDialogOpen={setIsMonthDialogOpen}
          onAddMonth={handleAddMonth}
          onRemoveMonth={budgetData.removeMonth}
          canAddMonth={validation.canAddMonth}
          currentMonth={validation.currentMonth}
          availableMonths={validation.getAvailableMonths()}
          addingMonth={budgetData.addingMonth}
          removingMonth={budgetData.removingMonth}
          areAllMonthsUsed={validation.areAllMonthsUsed}
        />
      )}
    </PageShell>
  )
}
