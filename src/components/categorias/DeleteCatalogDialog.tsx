"use client"

import { useState } from "react"
import { useQueryClient } from "@tanstack/react-query"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Label } from "@/components/ui/label"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { isOffline } from "@/hooks/useOnline"
import type { CatalogItem, CatalogKind } from "@/lib/catalog"
import { invalidateCatalogData, queryKeys } from "@/lib/query/client"
import { CatalogInUseError, deleteCatalogItem, type CatalogUsage } from "@/services/catalog"
import type { ExpenseDetailsCatalogs } from "@/services/expense-details"

const count = (n: number, one: string, many: string) => n > 0 ? [`${n} ${n === 1 ? one : many}`] : []
export const usageText = (usage: CatalogUsage) => new Intl.ListFormat("es").format([
  ...count(usage.gastos, "gasto", "gastos"), ...count(usage.recurrentes, "recurrente", "recurrentes"), ...count(usage.presupuestos, "dato de presupuesto", "datos de presupuesto"),
])

/** Elimina una opción propia. Si tiene datos, pide a cuál pasarlos: nunca se borra un gasto. */
export function DeleteCatalogDialog({ kind, item, options, onClose }: { kind: CatalogKind; item: CatalogItem; options: readonly { id: number; nombre: string }[]; onClose: () => void }) {
  const client = useQueryClient()
  const [usage, setUsage] = useState<CatalogUsage | null>(null)
  const [moveTo, setMoveTo] = useState("")
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState("")
  const target = options.find(option => String(option.id) === moveTo)

  const remove = async () => {
    if (busy) return
    setBusy(true); setError("")
    try {
      await deleteCatalogItem(kind, item.id, usage ? Number(moveTo) : undefined)
      // Sale de la lista al momento; lo demás se recarga detrás.
      const list = kind === "categoria" ? "categories" : "paymentMethods"
      client.setQueryData<ExpenseDetailsCatalogs>(queryKeys.catalogs, old => old && { ...old, [list]: old[list].filter(x => x.id !== item.id) })
      invalidateCatalogData(client)
      toast.success(target ? `“${item.nombre}” se eliminó y sus datos pasaron a ${target.nombre}` : `“${item.nombre}” se eliminó`)
      onClose()
    } catch (cause) {
      if (cause instanceof CatalogInUseError) setUsage(cause.usage)
      else setError(isOffline() ? "Sin conexión. Inténtalo cuando vuelva internet." : cause instanceof Error ? cause.message : "No se pudo eliminar.")
      setBusy(false)
    }
  }

  return (
    <Dialog open onOpenChange={open => { if (!open && !busy) onClose() }}>
      <DialogContent closeButtonDisabled={busy} className="sm:max-w-md">
        <DialogHeader className="pr-8 text-left">
          <DialogTitle className="leading-snug">¿Eliminar “{item.nombre}”?</DialogTitle>
          <DialogDescription>{usage ? `${kind === "categoria" ? "La" : "Lo"} usas en ${usageText(usage)}. Elige a cuál pasar todo y no se pierde nada.` : "Si tiene gastos, antes te preguntaremos a cuál pasarlos."}</DialogDescription>
        </DialogHeader>
        {usage && <div className="space-y-2">
          <Label htmlFor="catalog-move">Pasar todo a</Label>
          <Select value={moveTo} onValueChange={setMoveTo} disabled={busy}>
            <SelectTrigger id="catalog-move"><SelectValue placeholder={kind === "categoria" ? "Elige una categoría" : "Elige un método de pago"} /></SelectTrigger>
            <SelectContent>{options.map(option => <SelectItem key={option.id} value={String(option.id)}>{option.nombre}</SelectItem>)}</SelectContent>
          </Select>
        </div>}
        {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
        <DialogFooter className="gap-2 sm:gap-0">
          <Button size="form" type="button" variant="outline" disabled={busy} onClick={onClose}>Cancelar</Button>
          <Button size="form" type="button" variant="destructive" loading={busy} disabled={Boolean(usage) && !target} onClick={remove}>{busy ? "Eliminando…" : usage ? "Pasar y eliminar" : "Eliminar"}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
