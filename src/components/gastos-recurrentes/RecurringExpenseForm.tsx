"use client"

import { useState } from "react"
import { ChevronDown } from "lucide-react"
import { format, parseISO } from "date-fns"
import { es } from "date-fns/locale"
import { toast } from "sonner"
import { Input } from "@/components/ui/input"
import { Button } from "@/components/ui/button"
import { ChipsSkeleton } from "@/components/ui/skeleton"
import { Switch } from "@/components/ui/switch"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { CatalogLabel, ChipGroup, FieldLabel } from "@/components/gastos/ExpenseFields"
import { ForeignTaxField } from "@/components/gastos/ForeignTaxField"
import { createRecurringExpense } from "@/services/recurring-expenses"
import { useExpenseCatalogs } from "@/hooks/useExpenseQueries"
import { useRemoteMutation } from "@/hooks/useRemoteData"
import { queryKeys } from "@/lib/query/client"
import { categoryIcon, categoryTone, paymentIcon } from "@/lib/expense-icons"
import { computeForeignTax, emptyForeignTax, foreignTaxFromStored, parseStoredForeignTax, storedForeignTax, validateForeignTax } from "@/lib/foreign-tax"
import { formatMoney } from "@/lib/utils"
import { costoAnual, MESES, type CreateGastoRecurrenteInput, type Frecuencia, type GastoRecurrente } from "@/types/recurring-expense"

const FRECUENCIAS = [
  { value: "semanal", label: "Semanal" },
  { value: "mensual", label: "Mensual" },
  { value: "anual", label: "Anual" },
]
const DIAS_SEMANA = ["Lunes", "Martes", "Miércoles", "Jueves", "Viernes", "Sábado", "Domingo"].map((label, index) => ({ value: String(index + 1), label }))

const primerDiaMesActual = () => {
  const now = new Date()
  return format(new Date(now.getFullYear(), now.getMonth(), 1), "yyyy-MM-dd")
}

const emptyDraft = () => ({
  description: "",
  amount: "",
  categoryId: "",
  paymentMethodId: "",
  frecuencia: "mensual" as Frecuencia,
  diaSemana: "",
  diaMes: "",
  mesAnual: "",
  fechaInicio: primerDiaMesActual(),
  fechaFin: "",
})

const draftFrom = (expense: GastoRecurrente): ReturnType<typeof emptyDraft> => ({
  description: expense.descripcion,
  // Con compra en el exterior se edita el precio original; el total se recalcula al guardar.
  amount: String(parseStoredForeignTax(expense.impuesto_exterior)?.base ?? expense.monto),
  categoryId: String(expense.categoria_id),
  paymentMethodId: String(expense.metodo_pago_id),
  frecuencia: expense.frecuencia,
  diaSemana: expense.dia_semana ? String(expense.dia_semana) : "",
  diaMes: expense.dia_mes ? String(expense.dia_mes) : "",
  mesAnual: expense.mes_anual ? String(expense.mes_anual) : "",
  fechaInicio: expense.fecha_inicio,
  fechaFin: expense.fecha_fin || "",
})

/** Crea un gasto recurrente o, con `expense`, edita uno existente mediante `onSave`. */
export function RecurringExpenseForm({ expense, onSave, onSuccess, onCancel, onSubmittingChange }: {
  expense?: GastoRecurrente
  onSave?: (id: number, data: Partial<GastoRecurrente>) => Promise<void>
  onSuccess?: () => void
  onCancel?: () => void
  onSubmittingChange?: (busy: boolean) => void
}) {
  const [formData, setFormData] = useState(() => expense ? draftFrom(expense) : emptyDraft())
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [conFechaFin, setConFechaFin] = useState(Boolean(expense?.fecha_fin))
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [foreignTax, setForeignTax] = useState(() => expense ? foreignTaxFromStored(expense.impuesto_exterior) : emptyForeignTax())
  const catalogs = useExpenseCatalogs()
  const categories = catalogs.data?.categories ?? []
  const paymentMethods = catalogs.data?.paymentMethods ?? []
  const create = useRemoteMutation(createRecurringExpense, [queryKeys.recurring, queryKeys.monthPlan, queryKeys.forecast])
  const hadStoredTax = parseStoredForeignTax(expense?.impuesto_exterior) !== null

  const change = (values: Partial<typeof formData>) => {
    setFormData(previous => ({ ...previous, ...values }))
    setErrors(previous => {
      const next = { ...previous }
      for (const key of Object.keys(values)) delete next[key]
      return next
    })
  }
  const fieldError = (key: string) => errors[key] ? <p id={`rec-${key}-error`} className="text-sm text-destructive">{errors[key]}</p> : null
  const describedBy = (key: string) => errors[key] ? `rec-${key}-error` : undefined

  const validate = () => {
    const next: Record<string, string> = {}
    const day = Number(formData.diaMes)
    if (!(parseFloat(formData.amount) > 0)) next.amount = "El monto debe ser mayor a 0"
    if (!formData.description.trim()) next.description = "La descripción es obligatoria"
    if (formData.frecuencia === "semanal" && !formData.diaSemana) next.diaSemana = "Selecciona el día de la semana"
    if (formData.frecuencia === "anual" && !formData.mesAnual) next.mesAnual = "Selecciona el mes"
    if (formData.frecuencia !== "semanal" && !(Number.isInteger(day) && day >= 1 && day <= 31)) next.diaMes = "Ingresa un día entre 1 y 31"
    if (!formData.categoryId) next.categoryId = "Selecciona una categoría"
    if (!formData.paymentMethodId) next.paymentMethodId = "Selecciona un método de pago"
    if (!formData.fechaInicio) next.fechaInicio = "La fecha de inicio es obligatoria"
    if (conFechaFin && !formData.fechaFin) next.fechaFin = "Elige la fecha del último cobro o apaga la opción"
    else if (conFechaFin && formData.fechaFin < formData.fechaInicio) next.fechaFin = "Debe ser posterior a la fecha de inicio"
    const foreignError = validateForeignTax(foreignTax)
    if (foreignError) next.foreignTax = foreignError
    return next
  }

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (isSubmitting) return
    const form = event.currentTarget
    const found = validate()
    setErrors(found)
    const first = Object.keys(found)[0]
    if (first) {
      const details = form?.querySelector<HTMLDetailsElement>("details")
      if (details && first === "foreignTax") details.open = true
      form?.querySelector<HTMLElement>(first === "foreignTax" ? "#rec-foreign-enabled" : `#rec-${first}`)?.focus()
      return
    }
    setIsSubmitting(true)
    onSubmittingChange?.(true)
    try {
      const amount = parseFloat(formData.amount)
      const semanal = formData.frecuencia === "semanal"
      const data: CreateGastoRecurrenteInput = {
        descripcion: formData.description.trim(),
        // Con "Compra en el exterior" cada cobro se registra con los impuestos incluidos.
        monto: computeForeignTax(amount, foreignTax).total,
        categoria_id: parseInt(formData.categoryId),
        metodo_pago_id: parseInt(formData.paymentMethodId),
        frecuencia: formData.frecuencia,
        dia_semana: semanal ? parseInt(formData.diaSemana) : undefined,
        dia_mes: semanal ? undefined : parseInt(formData.diaMes),
        mes_anual: formData.frecuencia === "anual" ? parseInt(formData.mesAnual) : undefined,
        fecha_inicio: formData.fechaInicio,
        fecha_fin: conFechaFin ? formData.fechaFin : null,
        impuesto_exterior: storedForeignTax(amount, foreignTax, hadStoredTax),
      }
      if (expense) await onSave?.(expense.id, data)
      else {
        await create.mutateAsync({ ...data, activo: true })
        toast.success("Gasto recurrente creado")
      }
      onSuccess?.()
    } catch (error) {
      console.error("Error al guardar gasto recurrente:", error)
      // Al editar, `onSave` ya avisó del error.
      if (!expense) toast.error(error instanceof Error ? error.message : "No se pudo crear el gasto recurrente")
    } finally {
      setIsSubmitting(false)
      onSubmittingChange?.(false)
    }
  }

  const total = computeForeignTax(Number(formData.amount), foreignTax).total
  const ready = categories.length > 0 && paymentMethods.length > 0

  return (
    <form onSubmit={handleSubmit} noValidate aria-busy={isSubmitting} className="flex min-h-0 min-w-0 flex-1 flex-col">
      <fieldset disabled={isSubmitting} className="contents">
        <div className="min-h-0 flex-1 space-y-4 overflow-y-auto overscroll-contain px-5 py-4 sm:space-y-5 sm:px-7 sm:py-5">
          {catalogs.error && <div role="alert" className="space-y-2 text-sm"><p>No se pudieron cargar las opciones.</p><Button type="button" size="sm" variant="outline" onClick={() => void catalogs.refetch()}>Reintentar</Button></div>}

          <div className="grid items-start gap-4 sm:grid-cols-2 sm:gap-5">
            <div className="min-w-0 space-y-2">
              <FieldLabel htmlFor="rec-description">Descripción</FieldLabel>
              <Input id="rec-description" placeholder="Ej. Netflix, gimnasio, alquiler" value={formData.description} onChange={event => change({ description: event.target.value })} aria-invalid={Boolean(errors.description)} aria-describedby={describedBy("description")} />
              {fieldError("description")}
            </div>
            <div className="min-w-0 space-y-2">
              <FieldLabel htmlFor="rec-amount">{foreignTax.enabled ? "Precio sin impuestos" : "Monto de cada cobro (USD)"}</FieldLabel>
              <div className="relative">
                <span aria-hidden="true" className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground">$</span>
                <Input id="rec-amount" type="number" inputMode="decimal" min="0.01" step="0.01" placeholder="0.00" value={formData.amount} onChange={event => change({ amount: event.target.value })} onWheel={event => event.currentTarget.blur()} aria-invalid={Boolean(errors.amount)} aria-describedby={describedBy("amount")} className="pl-7 font-semibold tabular-nums" />
              </div>
              {fieldError("amount")}
            </div>
          </div>

          <div className="min-w-0 space-y-2">
            <FieldLabel id="rec-frecuencia-label">Se repite</FieldLabel>
            <ChipGroup id="rec-frecuencia" labelledBy="rec-frecuencia-label" value={formData.frecuencia} invalid={false} options={FRECUENCIAS} onChange={value => change({ frecuencia: value as Frecuencia })} />
          </div>

          {formData.frecuencia === "semanal" ? (
            <div className="min-w-0 space-y-2">
              <FieldLabel id="rec-diaSemana-label">Día del cobro</FieldLabel>
              <ChipGroup id="rec-diaSemana" labelledBy="rec-diaSemana-label" value={formData.diaSemana} invalid={Boolean(errors.diaSemana)} describedBy={describedBy("diaSemana")} options={DIAS_SEMANA} onChange={diaSemana => change({ diaSemana })} />
              {fieldError("diaSemana")}
            </div>
          ) : (
            <div className="grid grid-cols-2 items-start gap-3 sm:gap-5">
              {formData.frecuencia === "anual" && (
                <div className="min-w-0 space-y-2">
                  <FieldLabel htmlFor="rec-mesAnual">Mes</FieldLabel>
                  <Select value={formData.mesAnual} onValueChange={mesAnual => change({ mesAnual })}>
                    <SelectTrigger id="rec-mesAnual" aria-invalid={Boolean(errors.mesAnual)} aria-describedby={describedBy("mesAnual")}><SelectValue placeholder="Elige el mes" /></SelectTrigger>
                    <SelectContent>{MESES.map((mes, index) => <SelectItem key={mes} value={String(index + 1)}>{mes}</SelectItem>)}</SelectContent>
                  </Select>
                  {fieldError("mesAnual")}
                </div>
              )}
              <div className="min-w-0 space-y-2">
                <FieldLabel htmlFor="rec-diaMes">Día del mes</FieldLabel>
                <Input id="rec-diaMes" type="number" inputMode="numeric" min="1" max="31" placeholder="Ej. 15" value={formData.diaMes} onChange={event => change({ diaMes: event.target.value })} onWheel={event => event.currentTarget.blur()} aria-invalid={Boolean(errors.diaMes)} aria-describedby={describedBy("diaMes") ?? "rec-diaMes-hint"} className="tabular-nums" />
                {fieldError("diaMes")}
              </div>
              <p id="rec-diaMes-hint" className={`text-xs text-muted-foreground ${formData.frecuencia === "anual" ? "col-span-2 -mt-1" : "self-center pt-6"}`}>Pon 31 para el último día. En meses más cortos se ajusta solo.</p>
            </div>
          )}

          {catalogs.isPending && <>
            <span role="status" className="sr-only">Cargando categorías y métodos de pago…</span>
            <div className="space-y-2"><FieldLabel>Categoría</FieldLabel><ChipsSkeleton /></div>
            <div className="space-y-2"><FieldLabel>Método de pago</FieldLabel><ChipsSkeleton /></div>
          </>}
          {ready && <>
            <div className="min-w-0 space-y-2">
              <CatalogLabel id="rec-category-label" kind="categoria" onCreated={categoryId => change({ categoryId })}>Categoría</CatalogLabel>
              <ChipGroup id="rec-categoryId" labelledBy="rec-category-label" value={formData.categoryId} invalid={Boolean(errors.categoryId)} describedBy={describedBy("categoryId")} onChange={categoryId => change({ categoryId })}
                options={categories.map(cat => ({ value: String(cat.id), label: cat.nombre, icon: categoryIcon(cat.nombre), tone: categoryTone(cat.nombre) }))} />
              {fieldError("categoryId")}
            </div>
            <div className="min-w-0 space-y-2">
              <CatalogLabel id="rec-payment-label" kind="metodo_pago" onCreated={paymentMethodId => change({ paymentMethodId })}>Método de pago</CatalogLabel>
              <ChipGroup id="rec-paymentMethodId" labelledBy="rec-payment-label" value={formData.paymentMethodId} invalid={Boolean(errors.paymentMethodId)} describedBy={describedBy("paymentMethodId")} onChange={paymentMethodId => change({ paymentMethodId })}
                options={paymentMethods.map(method => ({ value: String(method.id), label: method.nombre, icon: paymentIcon(method.nombre) }))} />
              {fieldError("paymentMethodId")}
            </div>
          </>}

          <div className="space-y-4 rounded-lg border border-input p-3">
            {expense ? (
              <div className="space-y-2">
                <FieldLabel htmlFor="rec-fechaInicio">Fecha de inicio</FieldLabel>
                <Input id="rec-fechaInicio" type="date" value={formData.fechaInicio} onChange={event => change({ fechaInicio: event.target.value })} aria-invalid={Boolean(errors.fechaInicio)} aria-describedby={describedBy("fechaInicio")} className="dark:[color-scheme:dark]" />
                {fieldError("fechaInicio")}
              </div>
            ) : <p className="text-xs text-muted-foreground">Empieza el {format(parseISO(formData.fechaInicio), "d 'de' MMMM", { locale: es })}. Si un cobro de este mes ya pasó, también se registra.</p>}
            <div className="flex items-center justify-between gap-3">
              <label htmlFor="rec-conFechaFin" className="min-w-0 cursor-pointer">
                <span className="block text-sm font-medium">Tiene fecha de fin</span>
                <span className="block text-xs text-muted-foreground">Apagado: se repite hasta que lo pauses o lo elimines.</span>
              </label>
              <Switch id="rec-conFechaFin" checked={conFechaFin} onCheckedChange={checked => { setConFechaFin(checked); change({ fechaFin: checked ? formData.fechaFin : "" }) }} />
            </div>
            {conFechaFin && (
              <div className="space-y-2">
                <FieldLabel htmlFor="rec-fechaFin">Se repite hasta</FieldLabel>
                <Input id="rec-fechaFin" type="date" value={formData.fechaFin} min={formData.fechaInicio} onChange={event => change({ fechaFin: event.target.value })} aria-invalid={Boolean(errors.fechaFin)} aria-describedby={describedBy("fechaFin")} className="dark:[color-scheme:dark]" />
                {fieldError("fechaFin")}
              </div>
            )}
          </div>

          <details open={hadStoredTax} className="group">
            <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-3 text-sm font-medium focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring [&::-webkit-details-marker]:hidden">
              <span>Compra en el exterior <span className="ml-1 font-normal text-muted-foreground">· opcional</span></span>
              <ChevronDown aria-hidden="true" className="size-4 text-muted-foreground transition-transform group-open:rotate-180 motion-reduce:transition-none" />
            </summary>
            <div className="pt-2">
              <ForeignTaxField idPrefix="rec-foreign" base={Number(formData.amount)} value={foreignTax} totalLabel="Total de cada cobro" tagNote={false} error={errors.foreignTax}
                onChange={value => { setForeignTax(value); setErrors(previous => ({ ...previous, foreignTax: "" })) }} />
            </div>
          </details>
        </div>

        <div className="flex shrink-0 items-center justify-between gap-3 border-t bg-card px-5 py-3 sm:px-7 sm:py-4">
          <div className="min-w-0">
            <p className="text-xs text-muted-foreground">Al año</p>
            <p className="truncate text-2xl font-semibold leading-tight tabular-nums">{formatMoney(costoAnual({ frecuencia: formData.frecuencia, monto: total }))}</p>
          </div>
          <div className="flex shrink-0 items-center gap-2">
            {onCancel && <Button size="form" type="button" variant="outline" className="hidden sm:inline-flex" onClick={onCancel}>Cancelar</Button>}
            <Button size="form" type="submit" className="min-w-36" disabled={!ready} loading={isSubmitting}>
              {isSubmitting ? "Guardando…" : expense ? "Guardar cambios" : "Crear recurrente"}
            </Button>
          </div>
        </div>
      </fieldset>
    </form>
  )
}
