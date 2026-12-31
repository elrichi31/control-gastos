"use client"

import { useState } from "react"
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { RecurringExpenseForm } from "@/components/gastos-recurrentes/RecurringExpenseForm"
import type { GastoRecurrente } from "@/types/recurring-expense"

export function EditRecurringExpenseModal({ expense, onClose, onSave }: {
  expense: GastoRecurrente
  onClose: () => void
  onSave: (id: number, data: Partial<GastoRecurrente>) => Promise<void>
}) {
  const [busy, setBusy] = useState(false)
  return (
    <Dialog open onOpenChange={open => { if (!open && !busy) onClose() }}>
      <DialogContent
        closeButtonDisabled={busy}
        className="flex max-h-[calc(100dvh-1rem)] w-[calc(100vw-1rem)] max-w-lg flex-col gap-0 overflow-hidden p-0 sm:max-w-xl"
        // En el teléfono, enfocar un campo abriría el teclado y taparía el resto de los datos.
        onOpenAutoFocus={event => { if (!window.matchMedia("(hover: hover) and (pointer: fine)").matches) { event.preventDefault(); (event.currentTarget as HTMLElement).focus() } }}
      >
        <DialogHeader className="shrink-0 border-b px-5 py-4 pr-14 text-left sm:px-7">
          <DialogTitle>Editar gasto recurrente</DialogTitle>
          <DialogDescription>Se aplica a los próximos cobros. Los ya registrados no cambian.</DialogDescription>
        </DialogHeader>
        <RecurringExpenseForm expense={expense} onSave={onSave} onSuccess={onClose} onCancel={onClose} onSubmittingChange={setBusy} />
      </DialogContent>
    </Dialog>
  )
}
