// src/services/budget-general.ts
import { MONTH_PLAN_ERROR } from './recurring-expenses'

export interface BudgetMonth {
  id: number
  anio: number
  mes: number
  total: number
  gastos_registrados: number
  tendencia: string | null
  estado: string
  /** Monto único fijado para el mes; null si el presupuesto es la suma de las categorías. */
  limite?: number | string | null
}

export interface MonthlyDataGrid {
  [key: string]: {
    total: number
    expenses: number
    status: "completed" | "in-progress" | "pending"
    trend: "up" | "down" | "stable"
    previousMonth: number
    id: number
  }
}

/**
 * Obtiene todos los presupuestos de un año específico
 */
export async function fetchBudgetsByYear(year: string, includeExpenseCount: boolean = true): Promise<BudgetMonth[]> {
  try {
    const params = new URLSearchParams({ anio: year })
    if (includeExpenseCount) {
      params.append('include_expense_count', 'true')
    }
    
    const response = await fetch(`/api/presupuestos?${params.toString()}`)
    if (!response.ok) {
      throw new Error('Error al obtener presupuestos')
    }
    return await response.json()
  } catch (error) {
    console.error('Error fetching budgets:', error)
    throw error
  }
}

/**
 * Crea un nuevo presupuesto mensual
 */
export async function createBudget(data: {
  anio: number
  mes: number
  total: number
  gastos_registrados: number
  tendencia: string | null
  estado: string
  limite?: number
}): Promise<BudgetMonth> {
  try {
    const response = await fetch('/api/presupuestos', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(data),
    })

    if (!response.ok) {
      const errorData = await response.json()
      throw new Error(errorData.error || 'Error al crear presupuesto')
    }

    return await response.json()
  } catch (error) {
    console.error('Error creating budget:', error)
    throw error
  }
}

/** Todos los presupuestos, de cualquier año. */
export async function fetchAllBudgets(): Promise<BudgetMonth[]> {
  const response = await fetch('/api/presupuestos', { cache: 'no-store' })
  if (!response.ok) throw new Error('Error al obtener presupuestos')
  return response.json()
}

async function putBudget(body: object): Promise<void> {
  const response = await fetch('/api/presupuestos', { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) })
  if (!response.ok) throw new Error((await response.json().catch(() => ({}))).error || 'No se pudo guardar el presupuesto')
}

/** Fija el monto del mes; sin `id` crea también el presupuesto. */
export async function saveBudgetLimit(anio: number, mes: number, limite: number, id?: number): Promise<void> {
  if (id) return putBudget({ presupuesto_mensual_id: id, limite })
  await createBudget({ anio, mes, total: limite, limite, gastos_registrados: 0, tendencia: null, estado: getBudgetStateString(anio, mes) })
}

/** Quita el monto único: el presupuesto vuelve a ser lo planeado por categoría. */
export const clearBudgetLimit = (id: number, planned: number) => putBudget({ presupuesto_mensual_id: id, limite: null, total: planned })

/**
 * Elimina un presupuesto por año y mes
 */
export async function deleteBudget(year: string, month: number): Promise<void> {
  try {
    const response = await fetch(`/api/presupuestos?anio=${year}&mes=${month}`, {
      method: 'DELETE',
      headers: { 'Content-Type': 'application/json' },
    })

    if (!response.ok) {
      const errorData = await response.json()
      throw new Error(errorData.error || 'Error al eliminar presupuesto')
    }
  } catch (error) {
    console.error('Error deleting budget:', error)
    throw error
  }
}

/**
 * Mapea el estado del backend a los estados del frontend
 */
export function mapBudgetStatus(estado: string, year: number, month: number): "completed" | "in-progress" | "pending" {
  const now = new Date()
  const currentYear = now.getFullYear()
  const currentMonth = now.getMonth() + 1

  // Si es un mes anterior al actual, debe estar "completado"
  if (year < currentYear || (year === currentYear && month < currentMonth)) {
    return "completed"
  }

  // Para el mes actual, "En progreso" = "in-progress"
  if (year === currentYear && month === currentMonth) {
    return "in-progress"
  }

  // Para meses futuros, aunque el estado sea "En progreso", mostrar como "pending"
  if (estado === "Completado" || estado === "completed" || estado.toLowerCase().includes("complet") || estado.toLowerCase().includes("finalizado")) return "completed"
  if (estado === "En progreso" && year === currentYear && month === currentMonth) return "in-progress"
  return "pending"
}

/**
 * Mapea la tendencia del backend a los tipos del frontend
 */
export function mapBudgetTrend(tendencia: string | null): "up" | "down" | "stable" {
  if (tendencia === "up" || tendencia === "UP") return "up"
  if (tendencia === "down" || tendencia === "DOWN") return "down"
  return "stable"
}

/**
 * Obtiene el estado correcto considerando si es un mes pasado
 */
export function getBudgetStateString(year: number, month: number): string {
  const now = new Date()
  const currentYear = now.getFullYear()
  const currentMonth = now.getMonth() + 1

  // Si es un mes anterior al actual, debe estar "Finalizado"
  if (year < currentYear || (year === currentYear && month < currentMonth)) {
    return "Completado"
  }

  // Para el mes actual, "En progreso"
  if (year === currentYear && month === currentMonth) {
    return "En progreso"
  }

  // Para meses futuros, usar "En progreso" también (ya que "Pendiente" no funciona)
  return "En progreso"
}

/**
 * Obtiene todos los años que tienen presupuestos registrados
 */
export async function fetchAvailableYears(): Promise<number[]> {
  try {
    const response = await fetch('/api/presupuestos')
    if (!response.ok) {
      throw new Error('Error al obtener presupuestos')
    }
    const budgets: BudgetMonth[] = await response.json()

    // Extraer años únicos y ordenarlos
    const years = [...new Set(budgets.map(b => b.anio))].sort((a, b) => a - b)

    // Siempre incluir el año actual y el siguiente
    const currentYear = new Date().getFullYear()
    const nextYear = currentYear + 1

    if (!years.includes(currentYear)) {
      years.push(currentYear)
    }
    if (!years.includes(nextYear)) {
      years.push(nextYear)
    }

    return years.sort((a, b) => a - b)
  } catch (error) {
    console.error('Error fetching available years:', error)
    // En caso de error, retornar al menos el año actual y siguiente
    const currentYear = new Date().getFullYear()
    return [currentYear, currentYear + 1]
  }
}

/** Presupuestos del año para el plan del mes del dashboard. */
export async function fetchBudgetsForMonthPlan(year: number, signal: AbortSignal): Promise<unknown> {
  const response = await fetch(`/api/presupuestos?anio=${year}`, { signal, cache: 'no-store' })
  if (!response.ok) throw new Error(MONTH_PLAN_ERROR)
  return response.json()
}
