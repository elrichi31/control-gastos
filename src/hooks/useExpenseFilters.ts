// src/hooks/useExpenseFilters.ts
import { useState, useMemo, useEffect } from 'react'
import { initialFilters, countActiveExpenseFilters, filtersFromQuery, readExpenseFilters, writeExpenseFilters, type FilterOptions } from '@/lib/expense-filter-state'
export type { FilterOptions } from '@/lib/expense-filter-state'
import { startOfYear, endOfYear } from 'date-fns'
import { toLocalDateFromString } from '@/lib/utils'
import { AUTO_EXPENSE_TAG } from '@/lib/expense-tags'
import type { Expense } from '@/services/expenses'

export function useExpenseFilters(gastos: Expense[], userId?: string) {
  const [state, setState] = useState({ ownerId: userId, filters: initialFilters })
  const filters = state.ownerId === userId ? state.filters : initialFilters
  const [showAdvancedFilters, setShowAdvancedFilters] = useState(false)

  useEffect(() => {
    let restored = initialFilters
    try { restored = readExpenseFilters(window.sessionStorage, userId) } catch { /* Storage may be blocked. */ }
    // Un enlace del resumen o de estadísticas trae sus filtros; se guardan y la dirección queda limpia.
    const linked = userId ? filtersFromQuery(new URLSearchParams(window.location.search)) : null
    if (linked) {
      restored = linked
      try { writeExpenseFilters(window.sessionStorage, userId, linked) } catch { /* Storage may be blocked. */ }
      window.history.replaceState(null, '', window.location.pathname)
    }
    setState({ ownerId: userId, filters: restored })
  }, [userId])

  const updateFilters = (next: FilterOptions) => {
    setState({ ownerId: userId, filters: next })
    try { writeExpenseFilters(window.sessionStorage, userId, next) } catch { /* Keep controls usable without storage. */ }
  }
  const handleFilterChange = (key: keyof FilterOptions, value: string) => {
    updateFilters({ ...filters, [key]: value })
  }
  /** Encabezado de la tabla: la misma columna invierte el orden; otra empieza por lo más útil. */
  const toggleSort = (sortBy: FilterOptions['sortBy']) => updateFilters({ ...filters, sortBy, sortOrder: filters.sortBy === sortBy
    ? (filters.sortOrder === 'desc' ? 'asc' : 'desc') : sortBy === 'date' || sortBy === 'amount' ? 'desc' : 'asc' })
  const clearFilters = (dateRange: FilterOptions['dateRange'] = 'current-month') => {
    updateFilters({ ...initialFilters, dateRange })
  }
  const activeFiltersCount = countActiveExpenseFilters(filters)

  const filteredGastos = useMemo(() => {
    let filtered = [...gastos]

    // Filtro por texto de búsqueda
    if (filters.search) {
      const searchLower = filters.search.toLowerCase()
      filtered = filtered.filter(gasto => 
        gasto.descripcion.toLowerCase().includes(searchLower) ||
        gasto.categoria.nombre.toLowerCase().includes(searchLower) ||
        (gasto.metodo_pago?.nombre.toLowerCase().includes(searchLower)) ||
        (gasto.tags?.some(tag => tag.toLowerCase().includes(searchLower.replace(/^#/, ''))))
      )
    }

    // Filtro por categoría
    if (filters.category) {
      filtered = filtered.filter(gasto => 
        gasto.categoria_id.toString() === filters.category
      )
    }

    // Filtro por método de pago
    if (filters.paymentMethod) {
      filtered = filtered.filter(gasto => 
        gasto.metodo_pago?.id?.toString() === filters.paymentMethod
      )
    }

    // Filtro por origen: los importados del correo llevan el tag "auto"
    if (filters.origin) {
      const wantsEmail = filters.origin === 'email'
      filtered = filtered.filter(gasto => (gasto.tags?.includes(AUTO_EXPENSE_TAG) ?? false) === wantsEmail)
    }

    // Filtro por monto mínimo
    if (filters.minAmount) {
      const minAmount = parseFloat(filters.minAmount)
      if (!isNaN(minAmount)) {
        filtered = filtered.filter(gasto => gasto.monto >= minAmount)
      }
    }

    // Filtro por monto máximo
    if (filters.maxAmount) {
      const maxAmount = parseFloat(filters.maxAmount)
      if (!isNaN(maxAmount)) {
        filtered = filtered.filter(gasto => gasto.monto <= maxAmount)
      }
    }

    // Filtro por rango de fechas

    let dateFrom: Date | null = null
    let dateTo: Date | null = null

    if (filters.dateRange === "current-month") {
      // Usar la fecha actual y asegurar que el rango cubra todo el mes
      const today = new Date()
      dateFrom = new Date(today.getFullYear(), today.getMonth(), 1) // primer día del mes
      dateTo = new Date(today.getFullYear(), today.getMonth() + 1, 0) // último día del mes
    } else if (filters.dateRange === "year") {
      // Use the specific year if provided, otherwise current year
      const targetYear = filters.year ? parseInt(filters.year) : new Date().getFullYear()
      if (!isNaN(targetYear)) {
        dateFrom = startOfYear(new Date(targetYear, 0, 1))
        dateTo = endOfYear(new Date(targetYear, 0, 1))
      }
    } else if (filters.dateRange === "all-time") {
      // No date filtering for all-time
      dateFrom = null
      dateTo = null
    } else if (filters.dateRange === "custom") {
      dateFrom = filters.dateFrom ? toLocalDateFromString(filters.dateFrom) : null
      dateTo = filters.dateTo ? toLocalDateFromString(filters.dateTo) : null
    }

    if (dateFrom || dateTo) {
      filtered = filtered.filter(gasto => {
        // Usar la utilidad existente que maneja bien las fechas
        const gastoDate = toLocalDateFromString(gasto.fecha)
        return (!dateFrom || gastoDate >= dateFrom) && (!dateTo || gastoDate <= dateTo)
      })
    }

    // Ordenamiento
    filtered.sort((a, b) => {
      let comparison = 0
      
      switch (filters.sortBy) {
        case 'date':
          comparison = new Date(a.fecha).getTime() - new Date(b.fecha).getTime()
          break
        case 'amount':
          comparison = a.monto - b.monto
          break
        case 'description':
          comparison = a.descripcion.localeCompare(b.descripcion)
          break
        case 'category':
          comparison = a.categoria.nombre.localeCompare(b.categoria.nombre)
          break
        default:
          comparison = 0
      }

      return filters.sortOrder === 'desc' ? -comparison : comparison
    })

    return filtered
  }, [gastos, filters])

  return {
    filters,
    filteredGastos,
    showAdvancedFilters,
    activeFiltersCount,
    handleFilterChange,
    toggleSort,
    clearFilters,
    setShowAdvancedFilters
  }
}
