"use client"

import { useCallback, useMemo, useSyncExternalStore } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useSession } from 'next-auth/react'
import { fetchExpenses } from '@/services/expenses'
import { invalidateExpenseData, queryKeys } from '@/lib/query/client'
import { noPendingDeletes, pendingDeletes, subscribePendingDeletes } from '@/lib/pending-deletes'
import type { Gasto } from '@/types'

const EMPTY: Gasto[] = []

/** Compatibility interface for existing consumers; TanStack owns remote state. */
export function useExpensesStore() {
  const { status } = useSession()
  const client = useQueryClient()
  const query = useQuery({
    queryKey: queryKeys.expenses,
    queryFn: ({ signal }) => fetchExpenses(signal),
    enabled: status === 'authenticated',
  })
  const refresh = useCallback(() => invalidateExpenseData(client), [client])
  // Lo recién borrado desaparece de listas y totales mientras aún se puede deshacer.
  const hidden = useSyncExternalStore(subscribePendingDeletes, pendingDeletes, noPendingDeletes)
  const gastos = useMemo(() => {
    const all = query.data ?? EMPTY
    return hidden.size ? all.filter(gasto => !hidden.has(gasto.id)) : all
  }, [query.data, hidden])
  return {
    gastos,
    loading: query.isPending,
    error: query.error?.message ?? null,
    refresh,
  }
}
