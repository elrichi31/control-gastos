import { QueryClient } from '@tanstack/react-query'

// One instance per mounted session, never a server-side module singleton.
export function createQueryClient() {
  return new QueryClient({ defaultOptions: {
    queries: { staleTime: 30_000, gcTime: typeof window === 'undefined' ? Infinity : 5 * 60_000, retry: 1 },
    // Sin red, fallar enseguida: por defecto quedarían en pausa y el formulario bloqueado en "Guardando…".
    mutations: { retry: false, networkMode: 'always' },
  } })
}

export const queryKeys = {
  expenses: ['expenses'] as const,
  catalogs: ['expense-catalogs'] as const,
  monthPlan: ['month-plan'] as const,
  forecast: ['expense-forecast'] as const,
  budgets: ['budgets'] as const,
  budgetDetails: ['budget-details'] as const,
  recurring: ['recurring'] as const,
  email: ['email-review'] as const,
  connections: ['connections'] as const,
}

export async function invalidateExpenseData(client: QueryClient) {
  await Promise.all([
    client.invalidateQueries({ queryKey: queryKeys.expenses }),
    client.invalidateQueries({ queryKey: queryKeys.monthPlan }),
    client.invalidateQueries({ queryKey: queryKeys.forecast }),
    client.invalidateQueries({ queryKey: queryKeys.budgets }),
    client.invalidateQueries({ queryKey: queryKeys.recurring }),
    client.invalidateQueries({ queryKey: queryKeys.email }),
  ])
}

/** Renombrar o eliminar una categoría o método cambia los nombres en todas las vistas. */
export function invalidateCatalogData(client: QueryClient) {
  void client.invalidateQueries({ queryKey: queryKeys.catalogs })
  void client.invalidateQueries({ queryKey: queryKeys.budgetDetails })
  void invalidateExpenseData(client)
}
