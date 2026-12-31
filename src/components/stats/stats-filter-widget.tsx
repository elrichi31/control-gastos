"use client"

import { useState, useEffect } from "react"
import { X, Filter } from "lucide-react"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Input } from "@/components/ui/input"
import { Badge } from "@/components/ui/badge"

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

const years = ["2023", "2024", "2025", "2026"]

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

  const clearFilters = () => {
    setFilters(prev => ({ ...prev, filterType: "all" }))
  }

  const getActiveFilterLabel = () => {
    switch (filters.filterType) {
      case "year-month":
        return `${filters.month.charAt(0).toUpperCase() + filters.month.slice(1)} ${filters.year}`
      case "year":
        return `Año ${filters.year}`
      case "month":
        return filters.month.charAt(0).toUpperCase() + filters.month.slice(1)
      case "custom":
        if (filters.dateFrom && filters.dateTo) {
          return `${filters.dateFrom} - ${filters.dateTo}`
        }
        return "Rango personalizado"
      default:
        return null
    }
  }

  const activeLabel = getActiveFilterLabel()

  return (
    <div className="bg-card rounded-xl border border-border p-4 shadow-xs">
      <div className="flex flex-col md:flex-row items-start md:items-center gap-4">
        <div className="flex items-center gap-2 text-foreground font-medium min-w-fit">
          <Filter className="h-4 w-4" />
          <span>Filtrar por:</span>
        </div>

        <div className="flex flex-wrap items-center gap-3 flex-1">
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
                value={filters.dateFrom}
                onChange={(e) => handleFilterChange("dateFrom", e.target.value)}
                className="min-w-0 flex-1 sm:w-auto sm:flex-none"
              />
              <span className="text-muted-foreground">-</span>
              <Input
                type="date"
                value={filters.dateTo}
                onChange={(e) => handleFilterChange("dateTo", e.target.value)}
                className="min-w-0 flex-1 sm:w-auto sm:flex-none"
              />
            </div>
          )}
        </div>

        {/* Active Filter Tag */}
        {filters.filterType !== "all" && activeLabel && (
          <div className="flex items-center ml-auto md:ml-0">
            <Badge variant="secondary" className="flex items-center gap-1 px-3 py-1.5 text-sm font-normal bg-primary/10 text-primary border-primary/25">
              {activeLabel}
              <button
                onClick={clearFilters}
                className="ml-1 hover:bg-primary/20 rounded-full p-0.5 transition-colors"
              >
                <X className="h-3 w-3" />
                <span className="sr-only">Eliminar filtro</span>
              </button>
            </Badge>
          </div>
        )}
      </div>
    </div>
  )
}
