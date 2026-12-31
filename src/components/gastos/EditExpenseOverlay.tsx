"use client"

import { useState } from 'react'
import dynamic from 'next/dynamic'
import type { Gasto } from '@/types'

// Con `loading` next/dynamic crea su propio Suspense; sin él la carga sube a app/loading.tsx y tapa toda la página.
const EditExpenseDialog = dynamic(() => import('@/components/gastos/EditExpenseDialog').then(m => m.EditExpenseDialog), { loading: () => <p role="status" className="fixed inset-x-4 top-20 z-50 rounded-lg border bg-background p-4 text-center shadow-lg">Abriendo editor…</p> })

/** Botón transparente que cubre su contenedor (`relative`): toda la fila abre el editor. */
export function EditExpenseOverlay({ expense }: { expense: Gasto }) {
  const [open, setOpen] = useState(false)
  return <>
    <button type="button" aria-haspopup="dialog" aria-label={`Editar gasto: ${expense.descripcion}`} onClick={() => setOpen(true)}
      className="absolute inset-0 transition-colors hover:bg-foreground/[0.03] active:bg-foreground/[0.06] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring" />
    {open && <EditExpenseDialog expense={expense} open={open} onOpenChange={setOpen} onSaved={() => {}} />}
  </>
}
