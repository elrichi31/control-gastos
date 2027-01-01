"use client"

import { MonthCard } from "./MonthCard"
import { AddMonthCard } from "./AddMonthCard"
import { YearSummary } from "./YearSummary"
import dynamic from "next/dynamic"
import { ChartLoading } from "@/components/ui/skeleton"
const BudgetMonthlyChart = dynamic(() => import("./BudgetMonthlyChart").then(m => m.BudgetMonthlyChart), { loading: ChartLoading })

interface MonthData {
  name: string
  value: string
  number: number
}

interface PresupuestoGridProps {
  activeMonths: string[]
  allMonths: MonthData[]
  monthlyData: Record<string, {
    total: number
    expenses: number
    status: "completed" | "in-progress" | "pending"
    trend: "up" | "down" | "stable"
    previousMonth: number
    id: number
  }>
  currentMonth: number
  onRemoveMonth: (monthValue: string) => void
  availableMonths: MonthData[]
  isMonthDialogOpen: boolean
  setIsMonthDialogOpen: (open: boolean) => void
  onAddMonth: (monthValue: string) => void
  canAddMonth: boolean
  selectedYear: string
  addingMonth: number | null
  removingMonth: number | null
}

export function PresupuestoGrid({
  activeMonths,
  allMonths,
  monthlyData,
  currentMonth,
  onRemoveMonth,
  availableMonths,
  isMonthDialogOpen,
  setIsMonthDialogOpen,
  onAddMonth,
  canAddMonth,
  selectedYear,
  addingMonth,
  removingMonth,
}: PresupuestoGridProps) {
  const getActiveMonths = () =>
    allMonths.filter((month) => activeMonths.includes(month.value)).sort((a, b) => a.number - b.number)

  const ordenados = getActiveMonths()

  return (
    <div className="space-y-6">
      <YearSummary
        monthlyData={monthlyData}
        activeMonths={ordenados.map(m => m.value)}
        anio={selectedYear}
      />

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3 sm:gap-4">
      {/* El más reciente primero: es el que se abre a diario */}
      {[...ordenados].reverse().map((month) => {
        const data = monthlyData[month.value] || {
          total: 0,
          expenses: 0,
          status: "pending" as const,
          trend: "stable" as const,
          previousMonth: 0,
        }
        const isCurrentMonth = currentMonth === month.number
        return (
          <MonthCard
            key={month.value}
            month={month}
            data={data}
            isCurrentMonth={isCurrentMonth}
            onRemove={onRemoveMonth}
            removing={removingMonth === month.number}
          />
        )
      })}
      {/* Botón para agregar mes */}
      {canAddMonth && availableMonths.length > 0 && (
        <AddMonthCard
          availableMonths={availableMonths}
          isOpen={isMonthDialogOpen}
          setIsOpen={setIsMonthDialogOpen}
          onAdd={onAddMonth}
          addingMonth={addingMonth}
        />
      )}
      </div>

      <BudgetMonthlyChart monthlyData={monthlyData} activeMonths={activeMonths} year={selectedYear} />
    </div>
  )
}
