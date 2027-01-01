"use client"

import { useState } from "react"
import { useQueryClient } from "@tanstack/react-query"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { isOffline } from "@/hooks/useOnline"
import { MAX_CATALOG_NAME, type CatalogItem, type CatalogKind } from "@/lib/catalog"
import { invalidateCatalogData, queryKeys } from "@/lib/query/client"
import { createCatalogItem, renameCatalogItem } from "@/services/catalog"
import type { ExpenseDetailsCatalogs } from "@/services/expense-details"

const TEXT = {
  categoria: { create: "Nueva categoría", edit: "Renombrar categoría", hint: "Ej. Mascotas", created: "Categoría creada", note: "Solo la verás tú, en gastos, recurrentes y presupuesto." },
  metodo_pago: { create: "Nuevo método de pago", edit: "Renombrar método de pago", hint: "Ej. Visa Produbanco", created: "Método de pago creado", note: "Solo lo verás tú, en gastos, recurrentes y presupuesto." },
}

/** Crea una categoría o método de pago propio o, con `item`, lo renombra. Se monta solo mientras está abierto. */
export function CatalogNameDialog({ kind, item, onClose, onSaved }: { kind: CatalogKind; item?: CatalogItem; onClose: () => void; onSaved?: (item: CatalogItem) => void }) {
  const client = useQueryClient()
  const [name, setName] = useState(item?.nombre ?? "")
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState("")
  const text = TEXT[kind]

  const submit = async (event: React.FormEvent) => {
    event.preventDefault()
    // Los eventos de React atraviesan los portales: sin esto también se enviaría el formulario del gasto.
    event.stopPropagation()
    if (busy) return
    if (!name.trim()) { setError("Escribe un nombre."); return }
    setBusy(true); setError("")
    try {
      const saved = item ? await renameCatalogItem(kind, item.id, name) : await createCatalogItem(kind, name)
      // Se añade ya a la lista para poder elegirla sin esperar otra consulta.
      const list = kind === "categoria" ? "categories" : "paymentMethods"
      client.setQueryData<ExpenseDetailsCatalogs>(queryKeys.catalogs, old => old && { ...old, [list]: [...old[list].filter(x => x.id !== saved.id), saved].sort((a, b) => a.nombre.localeCompare(b.nombre, "es")) })
      if (item) invalidateCatalogData(client)
      else void client.invalidateQueries({ queryKey: queryKeys.catalogs })
      toast.success(item ? "Nombre actualizado" : text.created)
      onSaved?.(saved)
      onClose()
    } catch (cause) {
      setError(isOffline() ? "Sin conexión. Inténtalo cuando vuelva internet." : cause instanceof Error ? cause.message : "No se pudo guardar.")
      setBusy(false)
    }
  }

  return (
    <Dialog open onOpenChange={open => { if (!open && !busy) onClose() }}>
      <DialogContent closeButtonDisabled={busy} className="sm:max-w-md">
        <form onSubmit={submit} noValidate className="space-y-4">
          <DialogHeader className="pr-8 text-left">
            <DialogTitle>{item ? text.edit : text.create}</DialogTitle>
            <DialogDescription>{item ? "El nombre nuevo se verá también en lo que ya registraste." : text.note}</DialogDescription>
          </DialogHeader>
          <div className="space-y-2">
            <Label htmlFor="catalog-name">Nombre</Label>
            <Input id="catalog-name" autoFocus autoComplete="off" maxLength={MAX_CATALOG_NAME} placeholder={text.hint} value={name} onChange={event => { setName(event.target.value); if (error) setError("") }} aria-invalid={Boolean(error)} aria-describedby={error ? "catalog-name-error" : undefined} />
            {error && <p id="catalog-name-error" role="alert" className="text-sm text-destructive">{error}</p>}
          </div>
          <DialogFooter className="gap-2 sm:gap-0">
            <Button size="form" type="button" variant="outline" disabled={busy} onClick={onClose}>Cancelar</Button>
            <Button size="form" type="submit" loading={busy}>{busy ? "Guardando…" : item ? "Guardar" : "Crear"}</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
