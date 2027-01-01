"use client"

import { useEffect, useRef, useState } from "react"
import { ChevronDown, Trash2 } from "lucide-react"
import { toast } from "sonner"
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Button } from "@/components/ui/button"
import { ChipsSkeleton } from "@/components/ui/skeleton"
import { CatalogLabel, ChipGroup, DateShortcuts, FieldLabel } from "@/components/gastos/ExpenseFields"
import { ExpenseTagsField } from "@/components/gastos/ExpenseTags"
import { ForeignTaxField } from "@/components/gastos/ForeignTaxField"
import { FOREIGN_EXPENSE_TAG, computeForeignTax, foreignTaxFromStored, parseStoredForeignTax, storedForeignTax, validateForeignTax, withForeignTag } from "@/lib/foreign-tax"
import { parseExpenseTags } from "@/lib/expense-tags"
import { updateExpense } from "@/services/expenses"
import { useExpenseCatalogs } from "@/hooks/useExpenseQueries"
import { useUndoableDelete } from "@/hooks/useUndoableDelete"
import { useRemoteMutation } from "@/hooks/useRemoteData"
import { isOffline } from "@/hooks/useOnline"
import { queryKeys } from "@/lib/query/client"
import { categoryIcon, categoryTone, paymentIcon } from "@/lib/expense-icons"
import { formatMoney } from "@/lib/utils"
import type { Gasto } from "@/hooks/useGastosFiltrados"

type Props = { expense: Gasto; open: boolean; onOpenChange: (open: boolean) => void; onSaved: () => void | Promise<void> }

const fromExpense = (expense: Gasto) => ({
  description: expense.descripcion,
  // Con compra en el exterior se edita el precio original; el total se recalcula al guardar.
  amount: String(parseStoredForeignTax(expense.impuesto_exterior)?.base ?? expense.monto),
  date: expense.fecha.slice(0, 10),
  categoryId: String(expense.categoria_id ?? expense.categoria?.id ?? ""),
  paymentMethodId: expense.metodo_pago?.id ? String(expense.metodo_pago.id) : "",
  tags: (expense.tags ?? []).join(", "),
})

export function EditExpenseDialog({ expense, open, onOpenChange }: Props) {
  const [formData, setFormData] = useState(() => fromExpense(expense))
  const [foreignTax, setForeignTax] = useState(() => foreignTaxFromStored(expense.impuesto_exterior))
  const hadStoredTax = parseStoredForeignTax(expense.impuesto_exterior) !== null
  // Gastos marcados #exterior antes de guardar el detalle: el monto ya trae los impuestos.
  const legacyForeign = !hadStoredTax && (expense.tags ?? []).includes(FOREIGN_EXPENSE_TAG)
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [submitError, setSubmitError] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)
  const catalogs = useExpenseCatalogs(open)
  const categories = catalogs.data?.categories ?? []
  const paymentMethods = catalogs.data?.paymentMethods ?? []
  const optionsError = Boolean(catalogs.error)
  const update = useRemoteMutation(({ id, data }: { id: number; data: Parameters<typeof updateExpense>[1] }) => updateExpense(id, data), [queryKeys.expenses, queryKeys.monthPlan, queryKeys.budgets, queryKeys.forecast])
  const undoableDelete = useUndoableDelete()
  const formRef = useRef<HTMLFormElement>(null)
  const extrasOpen = (expense.tags ?? []).length > 0 || hadStoredTax

  // Reset the draft every time the dialog opens so a cancelled edit never leaks into the next one.
  useEffect(() => {
    if (!open) return
    setFormData(fromExpense(expense))
    setForeignTax(foreignTaxFromStored(expense.impuesto_exterior))
    setErrors({})
    setSubmitError(null)
  }, [open, expense])

  const change = (key: keyof typeof formData, value: string) => {
    setFormData(previous => ({ ...previous, [key]: value }))
    setErrors(previous => previous[key] ? { ...previous, [key]: "" } : previous)
  }
  const fieldError = (key: string) => errors[key] ? <p id={`edit-${key}-error`} className="text-destructive text-sm">{errors[key]}</p> : null

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (saving) return
    const newErrors: Record<string, string> = {}
    let tags: string[] = []
    try { tags = parseExpenseTags(formData.tags) } catch (error) { newErrors.tags = (error as Error).message }
    const amount = Number(formData.amount)
    if (!formData.amount || !Number.isFinite(amount) || amount <= 0 || Math.abs(amount * 100 - Math.round(amount * 100)) > 0.000001) newErrors.amount = "Ingresa un monto mayor a 0, con hasta 2 decimales"
    if (!formData.description.trim()) newErrors.description = "La descripción es obligatoria"
    if (!formData.date) newErrors.date = "La fecha es obligatoria"
    if (!formData.categoryId) newErrors.categoryId = "Selecciona una categoría"
    if (!formData.paymentMethodId) newErrors.paymentMethodId = "Selecciona un método de pago"
    const foreignError = validateForeignTax(foreignTax)
    if (foreignError) newErrors.foreignTax = foreignError
    setErrors(newErrors)
    setSubmitError(null)
    const first = Object.keys(newErrors)[0]
    if (first) {
      const details = formRef.current?.querySelector<HTMLDetailsElement>("details")
      if (details && (first === "tags" || first === "foreignTax")) details.open = true
      formRef.current?.querySelector<HTMLElement>(`#${first === "tags" ? "expense-tags" : first === "foreignTax" ? "edit-foreign-enabled" : `edit-${first}`}`)?.focus()
      return
    }
    setSaving(true)
    try {
      await update.mutateAsync({ id: expense.id, data: { descripcion: formData.description.trim(), monto: computeForeignTax(amount, foreignTax).total, fecha: formData.date, categoria_id: Number(formData.categoryId), metodo_pago_id: Number(formData.paymentMethodId), tags: foreignTax.enabled ? withForeignTag(tags, foreignTax) : hadStoredTax ? tags.filter(tag => tag !== FOREIGN_EXPENSE_TAG) : tags, impuesto_exterior: storedForeignTax(amount, foreignTax, hadStoredTax) } })
    } catch (error) {
      console.error("Error al actualizar gasto:", error)
      setSubmitError(isOffline() ? "Sin conexión. Tus datos siguen aquí; guárdalos cuando vuelva internet." : "No se pudieron guardar los cambios. Tus datos siguen aquí; vuelve a intentar.")
      setSaving(false)
      return
    }
    setSaving(false)
    onOpenChange(false)
    toast.success("Gasto actualizado")
    // Cache invalidation is owned by the mutation; the parent remains mounted.
  }

  const remove = () => { onOpenChange(false); undoableDelete(expense) }
  const optionsReady = categories.length > 0 && paymentMethods.length > 0

  return (
    <Dialog open={open} onOpenChange={next => { if (!saving) onOpenChange(next) }}>
      <DialogContent
        closeButtonDisabled={saving}
        className="flex w-[calc(100vw-1rem)] max-w-lg flex-col gap-0 overflow-hidden p-0 sm:max-w-xl"
        // En el teléfono, enfocar un campo abriría el teclado y taparía el resto de los datos.
        onOpenAutoFocus={event => { if (!window.matchMedia("(hover: hover) and (pointer: fine)").matches) { event.preventDefault(); (event.currentTarget as HTMLElement).focus() } }}
      >
        <DialogHeader className="shrink-0 border-b px-5 py-4 pr-14 text-left sm:px-7">
          <DialogTitle>Editar gasto</DialogTitle>
          <DialogDescription>Los cambios solo afectan a este gasto.</DialogDescription>
        </DialogHeader>
        <form ref={formRef} onSubmit={handleSubmit} noValidate aria-busy={saving} className="flex min-h-0 min-w-0 flex-1 flex-col">
          <fieldset disabled={saving} className="contents">
            <div className="min-h-0 flex-1 space-y-4 overflow-y-auto overscroll-contain px-5 py-4 sm:space-y-5 sm:px-7 sm:py-5">
              {optionsError && <p role="alert" className="text-sm text-destructive">No se pudieron cargar las categorías y métodos de pago. Cierra y vuelve a intentar.</p>}
              {submitError && <p role="alert" className="text-sm text-destructive">{submitError}</p>}
              <div className="grid grid-cols-2 items-start gap-3 sm:gap-5">
                <div className="min-w-0 space-y-2">
                  <FieldLabel htmlFor="edit-amount">{foreignTax.enabled ? "Precio sin impuestos" : "Monto (USD)"}</FieldLabel>
                  <div className="relative"><span aria-hidden="true" className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground">$</span>
                    <Input id="edit-amount" type="number" inputMode="decimal" min="0.01" step="0.01" value={formData.amount} onChange={e => change("amount", e.target.value)} onWheel={e => e.currentTarget.blur()} aria-invalid={Boolean(errors.amount)} aria-describedby={errors.amount ? "edit-amount-error" : undefined} className="pl-7 font-semibold tabular-nums" />
                  </div>
                  {fieldError("amount")}
                </div>
                <div className="min-w-0 space-y-2">
                  <FieldLabel htmlFor="edit-date">Fecha</FieldLabel>
                  <Input id="edit-date" type="date" value={formData.date} onChange={e => change("date", e.target.value)} aria-invalid={Boolean(errors.date)} aria-describedby={errors.date ? "edit-date-error" : undefined} className="min-w-0 px-2 text-[13px] dark:[color-scheme:dark]" />
                  {errors.date ? fieldError("date") : <DateShortcuts value={formData.date} onChange={value => change("date", value)} />}
                </div>
              </div>
              <div className="min-w-0 space-y-2">
                <FieldLabel htmlFor="edit-description">Descripción</FieldLabel>
                <Input id="edit-description" value={formData.description} onChange={e => change("description", e.target.value)} aria-invalid={Boolean(errors.description)} aria-describedby={errors.description ? "edit-description-error" : undefined} />
                {fieldError("description")}
              </div>
              {!optionsReady && !optionsError && <>
                <span role="status" className="sr-only">Cargando categorías y métodos de pago…</span>
                <div className="space-y-2"><FieldLabel>Categoría</FieldLabel><ChipsSkeleton /></div>
                <div className="space-y-2"><FieldLabel>Método de pago</FieldLabel><ChipsSkeleton /></div>
              </>}
              {optionsReady && <>
                <div className="min-w-0 space-y-2">
                  <CatalogLabel id="edit-category-label" kind="categoria" onCreated={value => change("categoryId", value)}>Categoría</CatalogLabel>
                  <ChipGroup id="edit-categoryId" labelledBy="edit-category-label" value={formData.categoryId} onChange={value => change("categoryId", value)} invalid={Boolean(errors.categoryId)} describedBy={errors.categoryId ? "edit-categoryId-error" : undefined}
                    options={categories.map(cat => ({ value: String(cat.id), label: cat.nombre, icon: categoryIcon(cat.nombre), tone: categoryTone(cat.nombre) }))} />
                  {fieldError("categoryId")}
                </div>
                <div className="min-w-0 space-y-2">
                  <CatalogLabel id="edit-payment-label" kind="metodo_pago" onCreated={value => change("paymentMethodId", value)}>Método de pago</CatalogLabel>
                  <ChipGroup id="edit-paymentMethodId" labelledBy="edit-payment-label" value={formData.paymentMethodId} onChange={value => change("paymentMethodId", value)} invalid={Boolean(errors.paymentMethodId)} describedBy={errors.paymentMethodId ? "edit-paymentMethodId-error" : undefined}
                    options={paymentMethods.map(method => ({ value: String(method.id), label: method.nombre, icon: paymentIcon(method.nombre) }))} />
                  {fieldError("paymentMethodId")}
                </div>
              </>}
              <details open={extrasOpen} className="group space-y-4">
                <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-3 text-sm font-medium focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring [&::-webkit-details-marker]:hidden">
                  <span>Etiquetas y compra en el exterior <span className="ml-1 font-normal text-muted-foreground">· opcional</span></span>
                  <ChevronDown aria-hidden="true" className="size-4 text-muted-foreground transition-transform group-open:rotate-180 motion-reduce:transition-none" />
                </summary>
                <div className="space-y-4 pt-2">
                  <ExpenseTagsField value={formData.tags} onChange={value => change("tags", value)} error={errors.tags} />
                  <ForeignTaxField idPrefix="edit-foreign" notice={legacyForeign && !foreignTax.enabled ? "Este gasto ya incluye impuestos del exterior en su monto. Si lo activas, cambia el monto al precio original para no cobrarlos dos veces." : undefined} base={Number(formData.amount)} value={foreignTax} onChange={value => { setForeignTax(value); setErrors(previous => ({ ...previous, foreignTax: "" })) }} error={errors.foreignTax} />
                </div>
              </details>
            </div>
            <div className="flex shrink-0 items-center gap-2 border-t bg-card px-5 py-3 sm:px-7 sm:py-4">
              <Button size="form" type="button" variant="ghost-destructive" className="-ml-3 px-3" onClick={remove}><Trash2 aria-hidden="true" />Eliminar</Button>
              {foreignTax.enabled && <p className="hidden min-w-0 text-xs text-muted-foreground sm:block">Total <span className="font-semibold tabular-nums text-foreground">{formatMoney(computeForeignTax(Number(formData.amount), foreignTax).total)}</span></p>}
              <Button size="form" type="button" variant="outline" className="ml-auto hidden sm:inline-flex" onClick={() => onOpenChange(false)}>Cancelar</Button>
              <Button size="form" type="submit" disabled={!optionsReady} loading={saving} className="min-w-36 max-sm:ml-auto">{saving ? "Guardando…" : "Guardar cambios"}</Button>
            </div>
          </fieldset>
        </form>
      </DialogContent>
    </Dialog>
  )
}
