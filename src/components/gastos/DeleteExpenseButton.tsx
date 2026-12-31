'use client'

import { Button } from '@/components/ui/button'
import { Trash2 } from 'lucide-react'

/** Sin diálogo de confirmación: quien lo usa ofrece "Deshacer" (useUndoableDelete). */
export function DeleteExpenseButton({ descripcion, onDelete }: { descripcion: string; onDelete: () => void }) {
  return (
    <Button size="icon-sm" variant="ghost-destructive" aria-label={`Eliminar gasto: ${descripcion}`} onClick={onDelete}>
      <Trash2 aria-hidden="true" className="h-4 w-4" />
    </Button>
  )
}
