import type { Gasto } from '@/types'

type Searchable = Pick<Gasto, 'descripcion' | 'monto' | 'tags'> & { categoria?: { nombre: string } | null; metodo_pago?: { nombre: string } | null }

/** Sin tildes, mayúsculas ni signos: "Café" y "cafe" son lo mismo. */
export const searchText = (text: string) => text.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim()

/** Todas las palabras deben aparecer en la descripción, la categoría, el pago o las etiquetas. Un número también busca por monto. */
export function matchesExpenseSearch(expense: Searchable, query: string): boolean {
  const amount = query.trim().match(/^\$?\s*(\d+(?:[.,]\d{1,2})?)$/)?.[1].replace(',', '.')
  if (amount && (amount.includes('.') ? expense.monto.toFixed(2).startsWith(amount) : Math.trunc(expense.monto) === Number(amount))) return true
  const words = searchText(query).split(' ').filter(Boolean)
  if (words.length === 0) return !query.trim()
  const text = searchText([expense.descripcion, expense.categoria?.nombre, expense.metodo_pago?.nombre, ...(expense.tags ?? [])].filter(Boolean).join(' '))
  return words.every(word => text.includes(word))
}

/** Los más recientes primero, con el total de coincidencias para ofrecer "ver todos". */
export function searchExpenses<T extends Searchable & { id: number; fecha: string }>(expenses: readonly T[], query: string, limit = 6): { items: T[]; total: number } {
  if (!query.trim()) return { items: [], total: 0 }
  const found = expenses.filter(expense => matchesExpenseSearch(expense, query)).sort((a, b) => b.fecha.localeCompare(a.fecha) || b.id - a.id)
  return { items: found.slice(0, limit), total: found.length }
}
