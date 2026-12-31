"use client"

import { useCallback } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { deleteExpense } from '@/services/expenses'
import { invalidateExpenseData, queryKeys } from '@/lib/query/client'
import { scheduleDelete, undoDelete, UNDO_MS } from '@/lib/pending-deletes'
import type { Gasto } from '@/types'

/** Quita el gasto de la vista y deja unos segundos para arrepentirse antes de borrarlo de verdad. */
export function useUndoableDelete() {
  const client = useQueryClient()
  return useCallback((expense: Pick<Gasto, 'id' | 'descripcion'>) => {
    const toastId = `delete-${expense.id}`
    scheduleDelete(expense.id, async ({ keepalive }) => {
      toast.dismiss(toastId)
      try {
        await deleteExpense(expense.id, { keepalive })
      } catch (error) {
        toast.error(`No se pudo eliminar "${expense.descripcion}". Sigue en tu lista.`)
        throw error
      }
      // Fuera de la caché antes de dejar de ocultarlo, para que no parpadee mientras se recarga.
      client.setQueryData<Gasto[]>(queryKeys.expenses, list => list?.filter(item => item.id !== expense.id))
      void invalidateExpenseData(client)
    })
    toast(`Eliminaste "${expense.descripcion}"`, {
      id: toastId,
      duration: UNDO_MS,
      action: { label: 'Deshacer', onClick: () => { if (!undoDelete(expense.id)) toast.error('Ya se había eliminado.') } },
    })
  }, [client])
}
