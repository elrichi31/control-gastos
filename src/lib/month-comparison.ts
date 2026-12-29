type Dated = { fecha: string }

const pad = (n: number) => String(n).padStart(2, '0')

/** Parte del mes anterior que se puede comparar con el mes en curso: del día 1 al mismo día de
 *  hoy (o al último, si el mes anterior es más corto). Comparar 14 días contra un mes entero
 *  siempre daría una bajada falsa. Mismo criterio que los KPI de Estadísticas. */
export function comparablePreviousMonth<T extends Dated>(today: string, expenses: readonly T[]) {
  const [year, month, day] = today.split('-').map(Number)
  const lastDay = new Date(Date.UTC(year, month - 1, 0))
  const previousMonth = `${lastDay.getUTCFullYear()}-${pad(lastDay.getUTCMonth() + 1)}`
  const untilDay = Math.min(day, lastDay.getUTCDate())
  const from = `${previousMonth}-01`, to = `${previousMonth}-${pad(untilDay)}`
  return { month: previousMonth, untilDay, expenses: expenses.filter(e => { const date = e.fecha.slice(0, 10); return date >= from && date <= to }) }
}
