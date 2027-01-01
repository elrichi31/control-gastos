"use client"
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog"
import { Button } from "@/components/ui/button"

export function ConfirmModal({
  open,
  onConfirm,
  onCancel,
  title = "¿Estás seguro?",
  message = "Esta acción eliminará el gasto permanentemente.",
  confirmLabel = "Eliminar",
  busyLabel = "Eliminando…",
  busy = false,
}: {
  open: boolean
  onConfirm: () => void
  onCancel: () => void
  title?: string
  message?: string
  confirmLabel?: string
  busyLabel?: string
  /** La acción está en curso: la ventana espera abierta y no se puede repetir ni cancelar. */
  busy?: boolean
}) {
  const handleConfirm = () => {
    onConfirm()
  }

  return (
    <Dialog open={open} onOpenChange={(isOpen) => !isOpen && !busy && onCancel()}>
      <DialogContent closeButtonDisabled={busy}>
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
        </DialogHeader>
        <p>{message}</p>
        <DialogFooter className="mt-4 gap-2 sm:gap-0">
          <Button size="form" variant="outline" disabled={busy} onClick={onCancel}>Cancelar</Button>
          <Button size="form" variant="destructive" loading={busy} onClick={handleConfirm}>{busy ? busyLabel : confirmLabel}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
