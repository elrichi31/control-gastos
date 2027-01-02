/** Tope de la columna numeric(10,2). */
export const MAX_BUDGET_LIMIT = 99_999_999.99

/** Monto válido para el límite del mes: mayor a 0 y con hasta 2 decimales. */
export function isBudgetLimit(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value) && value > 0 && value <= MAX_BUDGET_LIMIT
    && Math.abs(value * 100 - Math.round(value * 100)) < 0.0001
}

export const BUDGET_LIMIT_ERROR = 'Escribe un monto mayor a 0, con hasta 2 decimales'
