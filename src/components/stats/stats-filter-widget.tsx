"use client"

import { useState, useEffect } from "react"
import { ChevronDown, ChevronLeft, ChevronRight } from "lucide-react"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Input } from "@/components/ui/input"
import { Button } from "@/components/ui/button"
import { BottomSheet } from "@/components/ui/bottom-sheet"

interface FilterOptions {
  filterType: "year-month" | "year" | "month" | "custom" | "all"
  year: string
  month: string
  dateFrom: string
  dateTo: string
}

interface StatsFilterWidgetProps {
  onFiltersChange: (filters: FilterOptions) => void
}

const months = [
  { value: "enero", label: "Enero" },
  { value: "febrero", label: "Febrero" },
  { value: "marzo", label: "Marzo" },
  { value: "abril", label: "Abril" },
  { value: "mayo", label: "Mayo" },
  { value: "junio", label: "Junio" },
  { value: "julio", label: "Julio" },
  { value: "agosto", label: "Agosto" },
  { value: "septiembre", label: "Septiembre" },
  { value: "octubre", label: "Octubre" },
  { value: "noviembre", label: "Noviembre" },
  { value: "diciembre", label: "Diciembre" },
]

const FIRST_YEAR = 2023

export function StatsFilterWidget({ onFiltersChange }: StatsFilterWidgetProps) {
  // Obtener mes y año actual
  const getCurrentMonthYear = () => {
    const now = new Date()
    const monthNames = [
      "enero", "febrero", "marzo", "abril", "mayo", "junio",
      "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre"
    ]
    return {
      month: monthNames[now.getMonth()],
      year: now.getFullYear().toString()
    }
  }

  const { month: currentMonth, year: currentYear } = getCurrentMonthYear()

  const [filters, setFilters] = useState<FilterOptions>({
    filterType: "year-month",
    year: currentYear,
    month: currentMonth,
    dateFrom: "",
    dateTo: "",
  })

  const [sheetOpen, setSheetOpen] = useState(false)

  // Effect to notify parent when filters change
  useEffect(() => {
    onFiltersChange(filters)
  }, [filters, onFiltersChange])

  const handleFilterTypeChange = (value: FilterOptions["filterType"]) => {
    setFilters(prev => ({ ...prev, filterType: value }))
  }

  const handleFilterChange = (key: keyof FilterOptions, value: string) => {
    setFilters(prev => ({ ...prev, [key]: value }))
  }

  const thisYear = Number(currentYear)
  const years = Array.from({ length: thisYear - FIRST_YEAR + 1 }, (_, i) => String(thisYear - i))
  const monthIndex = months.findIndex(month => month.value === filters.month)
  const step = (offset: -1 | 1) => {
    const target = new Date(Number(filters.year), monthIndex + offset, 1)
    setFilters(prev => ({ ...prev, year: String(target.getFullYear()), month: months[target.getMonth()].value }))
  }
  const isFirst = Number(filters.year) <= FIRST_YEAR && monthIndex === 0
  const isLatest = Number(filters.year) > thisYear || (filters.year === currentYear && monthIndex >= months.findIndex(month => month.value === currentMonth))

  const stepYear = (offset: -1 | 1) => handleFilterChange("year", String(Number(filters.year) + offset))
  const monthLabel = months[monthIndex]?.label
  const shortDate = (date: string) => date ? `${Number(date.slice(8))} ${months[Number(date.slice(5, 7)) - 1]?.label.slice(0, 3).toLowerCase()} ${date.slice(0, 4)}` : "…"
  const periodLabel = { "year-month": `${monthLabel} ${filters.year}`, year: `Año ${filters.year}`, month: `Todos los ${monthLabel?.toLowerCase()}s`, all: "Todo el historial",
    custom: filters.dateFrom || filters.dateTo ? `${shortDate(filters.dateFrom)} – ${shortDate(filters.dateTo)}` : "Elige las fechas" }[filters.filterType]
  const byMonth = filters.filterType === "year-month"
  const canStep = byMonth || filters.filterType === "year"
  const arrow = (offset: -1 | 1) => {
    const Icon = offset < 0 ? ChevronLeft : ChevronRight
    const disabled = offset < 0 ? (byMonth ? isFirst : Number(filters.year) <= FIRST_YEAR) : (byMonth ? isLatest : Number(filters.year) >= thisYear)
    return <Button type="button" variant="ghost" size="icon" className="shrink-0" aria-label={`${byMonth ? "Mes" : "Año"} ${offset < 0 ? "anterior" : "siguiente"}`} disabled={disabled} onClick={() => byMonth ? step(offset) : stepYear(offset)}><Icon aria-hidden="true" /></Button>
  }

  const fields = (
    <>
          <Select
            value={filters.filterType}
            onValueChange={handleFilterTypeChange}
          >
            <SelectTrigger aria-label="Tipo de período" className="w-full sm:w-[180px]">
              <SelectValue placeholder="Seleccionar filtro" />
            </SelectTrigger>
            <SelectContent className="bg-card">
              <SelectItem value="all">Todo el historial</SelectItem>
              <SelectItem value="year-month">Año y mes</SelectItem>
              <SelectItem value="year">Solo año</SelectItem>
              <SelectItem value="month">Solo mes</SelectItem>
              <SelectItem value="custom">Rango personalizado</SelectItem>
            </SelectContent>
          </Select>

          {/* Controles adicionales según el tipo de filtro */}
          {(filters.filterType === "year-month" || filters.filterType === "year") && (
            <Select
              value={filters.year}
              onValueChange={(value) => handleFilterChange("year", value)}
            >
              <SelectTrigger aria-label="Año" className="w-[calc(50%-0.375rem)] sm:w-[100px]">
                <SelectValue placeholder="Año" />
              </SelectTrigger>
              <SelectContent>
                {years.map((year) => (
                  <SelectItem key={year} value={year}>
                    {year}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          )}

          {(filters.filterType === "year-month" || filters.filterType === "month") && (
            <Select
              value={filters.month}
              onValueChange={(value) => handleFilterChange("month", value)}
            >
              <SelectTrigger aria-label="Mes" className="w-[calc(50%-0.375rem)] sm:w-[140px]">
                <SelectValue placeholder="Mes" />
              </SelectTrigger>
              <SelectContent>
                {months.map((month) => (
                  <SelectItem key={month.value} value={month.value}>
                    {month.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          )}

          {filters.filterType === "custom" && (
            <div className="flex w-full min-w-0 items-center gap-2 sm:w-auto">
              <Input
                type="date"
                aria-label="Desde"
                value={filters.dateFrom}
                onChange={(e) => handleFilterChange("dateFrom", e.target.value)}
                className="min-w-0 flex-1 sm:w-auto sm:flex-none"
              />
              <span className="text-muted-foreground">-</span>
              <Input
                type="date"
                aria-label="Hasta"
                value={filters.dateTo}
                onChange={(e) => handleFilterChange("dateTo", e.target.value)}
                className="min-w-0 flex-1 sm:w-auto sm:flex-none"
              />
            </div>
          )}
    </>
  )

  return (
    <>
      {/* Teléfono: el período en una línea; tocarlo abre las demás opciones. */}
      <div role="group" aria-label="Período" className="flex items-center rounded-lg border border-input bg-card shadow-xs sm:hidden">
        {canStep && arrow(-1)}
        <button type="button" aria-haspopup="dialog" onClick={() => setSheetOpen(true)} className="flex h-11 min-w-0 flex-1 items-center justify-center gap-1.5 rounded-lg px-3 text-sm font-semibold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring">
          <span className="sr-only">Cambiar período: </span><span className="truncate" aria-live="polite">{periodLabel}</span><ChevronDown aria-hidden="true" className="size-4 shrink-0 text-muted-foreground" />
        </button>
        {canStep && arrow(1)}
      </div>
      <BottomSheet open={sheetOpen} onOpenChange={setSheetOpen} title="Período" description="Elige qué fechas analizar."
        footer={<Button type="button" className="flex-1" onClick={() => setSheetOpen(false)}>Ver {periodLabel === "Elige las fechas" ? "estadísticas" : periodLabel.charAt(0).toLowerCase() + periodLabel.slice(1)}</Button>}>
        <div className="flex flex-wrap items-center gap-3">{fields}</div>
      </BottomSheet>

      <div role="group" aria-label="Período" className="hidden flex-wrap items-center gap-2 sm:flex">
          {fields}
          {byMonth && <div className="flex gap-2">
            <Button type="button" variant="outline" size="icon" aria-label="Mes anterior" disabled={isFirst} onClick={() => step(-1)}><ChevronLeft aria-hidden="true" /></Button>
            <Button type="button" variant="outline" size="icon" aria-label="Mes siguiente" disabled={isLatest} onClick={() => step(1)}><ChevronRight aria-hidden="true" /></Button>
          </div>}
      </div>
    </>
  )
}
