"use client"

import { useState, useEffect, useMemo, useRef } from "react"
import { ChevronDown, LoaderCircle, type LucideIcon } from "lucide-react"
import { toast } from "sonner"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { HorizontalScroll } from "@/components/ui/horizontal-scroll"
import { Button } from "@/components/ui/button"
import { ExpenseTagsField } from '@/components/gastos/ExpenseTags'
import { ForeignTaxField } from '@/components/gastos/ForeignTaxField'
import { computeForeignTax, emptyForeignTax, foreignTaxFromStored, parseStoredForeignTax, storedForeignTax, validateForeignTax, withForeignTag } from '@/lib/foreign-tax'
import { formatMoney } from '@/lib/utils'
import { AUTO_EXPENSE_TAG, parseExpenseTags } from '@/lib/expense-tags'
import { categoryIcon, categoryTone, paymentIcon } from '@/lib/expense-icons'
import type { Gasto } from "@/types"
import { createExpense } from "@/services/expenses"
import { fetchBudgetsByYear } from "@/services/budget-general"
import { fetchPresupuestoCategorias } from "@/services/budget"
import { budgetCrossing, categoryUsage } from "@/lib/month-planning"
import { useExpenseCatalogs } from "@/hooks/useExpenseQueries"
import { useRemoteMutation, useCachedRead, type CachedRead } from "@/hooks/useRemoteData"
import { isOffline } from "@/hooks/useOnline"
import { queryKeys } from "@/lib/query/client"
import { frequentExpenses, predictExpenseSelection, resolveExpenseSelection, type SuggestionHistory } from "@/lib/expense-suggestions"

const NONE: never[] = []
const localIso = (offset = 0) => new Date(Date.now() + offset * 86400000 - new Date().getTimezoneOffset() * 60000).toISOString().split("T")[0]
const today = () => localIso()
const pill = (active: boolean) => `inline-flex shrink-0 whitespace-nowrap min-h-10 sm:min-h-9 items-center gap-1.5 rounded-full border px-3.5 text-[13px] transition-[color,background-color,border-color,scale] duration-150 ease-out active:scale-[0.97] motion-reduce:active:scale-100 focus-visible:outline-2 focus-visible:outline-ring ${active ? 'border-primary bg-primary/10 font-medium text-foreground ring-1 ring-inset ring-primary' : 'border-input bg-card text-muted-foreground hover:border-muted-foreground/50 hover:bg-accent hover:text-foreground'}`

/** Avisa si el gasto recién guardado cruza el 80% o el 100% del presupuesto de su categoría. Es solo una ayuda: nunca falla visiblemente. */
async function warnBudgetCrossing(read: CachedRead, saved: { categoryId: number; date: string; total: number }, expenses: readonly { categoria_id: number; monto: number; fecha: string }[]) {
  try {
    const year = Number(saved.date.slice(0, 4)), month = Number(saved.date.slice(5, 7))
    const budget = (await read([...queryKeys.budgets, String(year), 'thresholds'], () => fetchBudgetsByYear(String(year), false))).find(b => b.anio === year && b.mes === month)
    if (!budget) return
    const category = categoryUsage(await read([...queryKeys.budgetDetails, String(budget.id), 'thresholds'], () => fetchPresupuestoCategorias(String(budget.id))), expenses, saved.date.slice(0, 7)).find(c => c.categoria_id === saved.categoryId)
    if (!category) return
    // ponytail: `expenses` es la lista previa al guardado; dos guardados antes de que refresque pueden saltarse un aviso.
    const after = category.gastado + saved.total
    const crossing = budgetCrossing(category.gastado, after, category.presupuestado)
    if (crossing === 'near') toast.warning(`Llevas el ${Math.round(after / category.presupuestado * 100)}% del presupuesto de ${category.nombre} (${formatMoney(after)} de ${formatMoney(category.presupuestado)}).`)
    else if (crossing === 'exceeded') toast.warning(`Te pasaste del presupuesto de ${category.nombre} por ${formatMoney(after - category.presupuestado)}.`)
  } catch { /* el aviso es opcional */ }
}

/** Datos de un gasto anterior para registrarlo otra vez hoy; el origen "auto" es del correo, no de la copia. */
const draftFrom = (expense: Gasto) => ({
  description: expense.descripcion,
  amount: String(parseStoredForeignTax(expense.impuesto_exterior)?.base ?? expense.monto),
  categoryId: String(expense.categoria_id ?? expense.categoria?.id ?? ""),
  date: today(),
  paymentMethodId: expense.metodo_pago?.id ? String(expense.metodo_pago.id) : "",
  tags: (expense.tags ?? []).filter(tag => tag !== AUTO_EXPENSE_TAG).join(", "),
})

export function ExpenseForm({ repeat, history = [], expenses = [], onSuccess, onCancel, onSubmittingChange }: { fetchExpenses: () => void | Promise<void>; repeat?: Gasto; history?: readonly SuggestionHistory[]; expenses?: readonly { categoria_id: number; monto: number; fecha: string }[]; onSuccess?: () => void; onCancel?: () => void; onSubmittingChange?: (busy: boolean) => void }) {
  const [formData, setFormData] = useState(() => repeat ? draftFrom(repeat) : { description: "", amount: "", categoryId: "", date: today(), paymentMethodId: "", tags: "" })
  const [isSubmitting, setIsSubmitting] = useState(false)
  const submitting = useRef(false)
  const formRef = useRef<HTMLFormElement>(null)
  const amountRef = useRef<HTMLInputElement>(null)
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [submitError, setSubmitError] = useState<string | null>(null)
  const read = useCachedRead()
  const catalogs = useExpenseCatalogs()
  const categories = catalogs.data?.categories ?? NONE
  const paymentMethods = catalogs.data?.paymentMethods ?? NONE
  const optionsLoading = catalogs.isPending
  const optionsError = catalogs.error?.message ?? null
  const loadOptions = () => catalogs.refetch()
  const create = useRemoteMutation(createExpense, [queryKeys.expenses, queryKeys.monthPlan, queryKeys.budgets, queryKeys.forecast])
  const [foreignTax, setForeignTax] = useState(() => foreignTaxFromStored(repeat?.impuesto_exterior))
  useEffect(() => { if (window.matchMedia('(hover: hover) and (pointer: fine)').matches) amountRef.current?.focus({ preventScroll: true }) }, [])

  const suggestion = useMemo(() => predictExpenseSelection(formData.description, history, categories, paymentMethods), [formData.description, history, categories, paymentMethods])
  const selection = resolveExpenseSelection(formData, suggestion)
  const frequent = useMemo(() => frequentExpenses(history, categories, paymentMethods, today()), [history, categories, paymentMethods])
  const applyFrequent = (item: (typeof frequent)[number]) => {
    // Un monto ya escrito se respeta: es el dato que más cambia de una vez a otra.
    setFormData(previous => ({ ...previous, description: item.descripcion, amount: previous.amount || String(item.monto), categoryId: item.categoryId, paymentMethodId: item.paymentMethodId }))
    setErrors({})
  }
  const suggestedCategory = !formData.categoryId && Boolean(suggestion.categoryId)
  const suggestedPayment = !formData.paymentMethodId && Boolean(suggestion.paymentMethodId)

  useEffect(() => {
    setErrors(previous => {
      if (!(selection.categoryId && previous.categoryId) && !(selection.paymentMethodId && previous.paymentMethodId)) return previous
      return { ...previous, categoryId: selection.categoryId ? "" : previous.categoryId, paymentMethodId: selection.paymentMethodId ? "" : previous.paymentMethodId }
    })
  }, [selection.categoryId, selection.paymentMethodId])

  const change = (key: keyof typeof formData, value: string) => {
    setFormData(previous => ({ ...previous, [key]: value }))
    setErrors(previous => previous[key] ? { ...previous, [key]: "" } : previous)
  }
  const fieldError = (key: string) => errors[key] ? <p id={`${key}-error`} className="text-destructive text-sm">{errors[key]}</p> : null
  const changeForeignTax = (value: typeof foreignTax) => {
    setForeignTax(value)
    setErrors(previous => previous.foreignTax ? { ...previous, foreignTax: "" } : previous)
  }
  const amountValue = Number(formData.amount)
  const breakdown = computeForeignTax(amountValue, foreignTax)
  const categoryName = categories.find(cat => String(cat.id) === selection.categoryId)?.nombre
  const monthTotal = selection.categoryId ? expenses.filter(item => String(item.categoria_id) === selection.categoryId && item.fecha.slice(0, 7) === formData.date.slice(0, 7)).reduce((sum, item) => sum + item.monto, 0) + breakdown.total : 0
  const ready = !optionsLoading && !optionsError && categories.length > 0 && paymentMethods.length > 0
  const focusField = (target: HTMLElement | null) => {
    formRef.current?.querySelectorAll<HTMLElement>('[data-expense-scroll-area]').forEach(area => area.scrollTo({ top: 0 }))
    target?.focus({ preventScroll: true })
  }

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (submitting.current || !ready) return
    const newErrors: Record<string, string> = {}
    let tags: string[] = []
    try { tags = parseExpenseTags(formData.tags) } catch (error) { newErrors.tags = (error as Error).message }
    const amount = Number(formData.amount)
    if (!formData.amount || !Number.isFinite(amount) || amount <= 0 || Math.abs(amount * 100 - Math.round(amount * 100)) > 0.000001) newErrors.amount = "Ingresa un monto mayor a 0, con hasta 2 decimales"
    if (!formData.description.trim()) newErrors.description = "La descripción es obligatoria"
    if (!formData.date) newErrors.date = "La fecha es obligatoria"
    if (!selection.categoryId) newErrors.categoryId = "Selecciona una categoría"
    if (!selection.paymentMethodId) newErrors.paymentMethodId = "Selecciona un método de pago"
    const foreignError = validateForeignTax(foreignTax)
    if (foreignError) newErrors.foreignTax = foreignError
    setErrors(newErrors)
    setSubmitError(null)
    if (Object.keys(newErrors).length) {
      const first = Object.keys(newErrors)[0]
      if (first === 'tags' || first === 'foreignTax') {
        const details = formRef.current?.querySelector<HTMLDetailsElement>('#expense-extra-details')
        if (details) details.open = true
      }
      const id = first === 'tags' ? 'expense-tags' : first === 'categoryId' ? 'category' : first === 'paymentMethodId' ? 'paymentMethod' : first === 'foreignTax' ? 'foreign-enabled' : first
      formRef.current?.querySelector<HTMLElement>(`#${id}`)?.focus()
      return
    }
    const another = (event.nativeEvent as SubmitEvent).submitter?.getAttribute('value') === 'another'
    submitting.current = true
    setIsSubmitting(true)
    onSubmittingChange?.(true)
    const saved = { categoryId: parseInt(selection.categoryId), date: formData.date, total: computeForeignTax(amount, foreignTax).total }
    try {
      // Con "Compra en el exterior" se guarda el total que cobró el banco, impuestos incluidos.
      await create.mutateAsync({ descripcion: formData.description.trim(), monto: saved.total, categoria_id: parseInt(selection.categoryId), fecha: formData.date, metodo_pago_id: parseInt(selection.paymentMethodId), is_recurrent: false, tags: withForeignTag(tags, foreignTax), impuesto_exterior: storedForeignTax(amount, foreignTax) })
    } catch (error) {
      console.error("Error al agregar gasto:", error)
      setSubmitError(isOffline() ? "Sin conexión. Tus datos siguen aquí; guárdalo cuando vuelva internet." : "No se pudo guardar el gasto. Tus datos siguen aquí; vuelve a intentar.")
      return
    } finally {
      submitting.current = false
      setIsSubmitting(false)
      onSubmittingChange?.(false)
    }
    setFormData({ description: "", amount: "", categoryId: another ? selection.categoryId : "", date: another ? formData.date : today(), paymentMethodId: another ? selection.paymentMethodId : "", tags: "" })
    if (!another) setForeignTax(emptyForeignTax())
    setErrors({})
    toast.success("Gasto guardado")
    void warnBudgetCrossing(read, saved, expenses)
    if (another) requestAnimationFrame(() => focusField(amountRef.current))
    else onSuccess?.()
  }

  return (
    <form ref={formRef} onSubmit={handleSubmit} noValidate aria-busy={isSubmitting} className="flex min-h-0 min-w-0 flex-1 flex-col">
      <fieldset disabled={isSubmitting} className="contents">
        {(optionsLoading || optionsError || submitError || (!optionsLoading && !ready)) && <div className="shrink-0 space-y-2 px-5 pt-4 sm:px-7">
          {optionsLoading && <p role="status" className="text-xs text-muted-foreground">Cargando categorías y métodos de pago…</p>}
          {optionsError && <div role="alert" className="space-y-2"><p className="text-sm text-destructive">{optionsError}</p><Button type="button" variant="outline" size="sm" disabled={isSubmitting} onClick={() => void loadOptions()}>Reintentar</Button></div>}
          {!optionsLoading && !optionsError && !ready && <p role="alert" className="text-sm text-muted-foreground">Necesitas al menos una categoría y un método de pago para registrar gastos.</p>}
          {submitError && <p role="alert" className="text-sm text-destructive">{submitError}</p>}
        </div>}

        <div className="flex min-h-0 flex-1 flex-col">
          <div data-expense-scroll-area="" className="min-h-0 flex-1 space-y-4 overflow-y-auto overscroll-contain px-5 py-4 sm:space-y-5 sm:py-5 sm:px-7">
            {frequent.length > 0 && !formData.description && <div className="min-w-0 space-y-2">
              <p id="frequent-label" className="text-xs font-medium text-muted-foreground">Repetir uno frecuente</p>
              <HorizontalScroll role="group" aria-labelledby="frequent-label" className="-mx-1 flex flex-nowrap gap-2 px-1 py-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
                {frequent.map(item => <button key={item.descripcion} type="button" onClick={() => applyFrequent(item)} className={pill(false)}>{item.descripcion}<span className="tabular-nums text-foreground">{formatMoney(item.monto)}</span></button>)}
              </HorizontalScroll>
            </div>}

            <div className="grid grid-cols-2 items-start gap-3 sm:gap-5">
              <div className="min-w-0 space-y-2">
                <FieldLabel htmlFor="amount">{foreignTax.enabled ? 'Precio sin impuestos' : 'Monto'}</FieldLabel>
                <div className="relative">
                  <span aria-hidden="true" className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground">$</span>
                  <Input ref={amountRef} id="amount" type="number" inputMode="decimal" min="0.01" step="0.01" placeholder="0.00" value={formData.amount} onChange={e => change('amount', e.target.value)} onWheel={e => e.currentTarget.blur()} aria-invalid={Boolean(errors.amount)} aria-describedby={errors.amount ? 'amount-error' : 'amount-hint'} className="pl-7 pr-2 font-semibold tabular-nums sm:pr-14 [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none" />
                  <span aria-hidden="true" className="pointer-events-none absolute right-3 top-1/2 hidden -translate-y-1/2 text-xs font-medium text-muted-foreground sm:block">USD</span>
                </div>
                {errors.amount ? fieldError('amount') : <p id="amount-hint" className="hidden text-xs text-muted-foreground sm:block">{foreignTax.enabled ? 'Los impuestos se suman al importe que registres.' : 'El importe total de tu compra.'}</p>}
              </div>
              <div className="min-w-0 space-y-2">
                <FieldLabel htmlFor="date">Fecha</FieldLabel>
                <Input id="date" type="date" value={formData.date} onChange={e => change('date', e.target.value)} aria-invalid={Boolean(errors.date)} aria-describedby={errors.date ? 'date-error' : undefined} className="w-full min-w-0 px-2 text-[13px] dark:[color-scheme:dark]" />
                {errors.date ? fieldError('date') : <div className="flex gap-1.5">
                  {[["Hoy", 0], ["Ayer", -1]].map(([label, offset]) => {
                    const value = localIso(Number(offset))
                    return <button key={label} type="button" aria-pressed={formData.date === value} onClick={() => change('date', value)} className={`min-h-9 flex-1 rounded-lg border px-2 text-xs transition-colors focus-visible:outline-2 focus-visible:outline-ring sm:min-h-7 ${formData.date === value ? 'border-primary bg-primary/10 font-medium text-foreground' : 'border-input text-muted-foreground hover:bg-accent hover:text-foreground'}`}>{label}</button>
                  })}
                </div>}
              </div>
            </div>

            <div className="min-w-0 space-y-2">
              <FieldLabel htmlFor="description">Descripción</FieldLabel>
              <Input id="description" placeholder="Ej. Almuerzo, supermercado, gasolina" value={formData.description} onChange={e => change('description', e.target.value)} aria-invalid={Boolean(errors.description)} aria-describedby={errors.description ? 'description-error' : 'description-hint'} />
              {errors.description ? fieldError('description') : <p id="description-hint" className="text-xs leading-relaxed text-muted-foreground">Sugerimos categoría y pago según tu historial.</p>}
            </div>

            <div className="min-w-0 space-y-2">
              <FieldLabel id="category-label">Categoría</FieldLabel>
              <ChipGroup id="category" labelledBy="category-label" value={selection.categoryId} onChange={value => change('categoryId', value)} invalid={Boolean(errors.categoryId)} describedBy={errors.categoryId ? 'categoryId-error' : suggestedCategory ? 'category-suggestion' : undefined}
                options={categories.map(cat => ({ value: String(cat.id), label: cat.nombre, icon: categoryIcon(cat.nombre), tone: categoryTone(cat.nombre) }))} />
              {suggestedCategory && <p id="category-suggestion" className="text-muted-foreground text-xs" role="status">Sugerida por tu historial. Puedes cambiarla.</p>}
              {fieldError('categoryId')}
            </div>

            <div className="min-w-0 space-y-2">
              <FieldLabel id="paymentMethod-label">Método de pago</FieldLabel>
              <ChipGroup id="paymentMethod" labelledBy="paymentMethod-label" value={selection.paymentMethodId} onChange={value => change('paymentMethodId', value)} invalid={Boolean(errors.paymentMethodId)} describedBy={errors.paymentMethodId ? 'paymentMethodId-error' : suggestedPayment ? 'payment-suggestion' : undefined}
                options={paymentMethods.map(method => ({ value: String(method.id), label: method.nombre, icon: paymentIcon(method.nombre) }))} />
              {suggestedPayment && <p id="payment-suggestion" className="text-muted-foreground text-xs" role="status">Sugerido por tu historial. Puedes cambiarlo.</p>}
              {fieldError('paymentMethodId')}
            </div>

            <details id="expense-extra-details" className="group space-y-4">
              <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-3 text-sm font-medium focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring [&::-webkit-details-marker]:hidden">
                <span>Etiquetas y compra en el exterior <span className="ml-1 font-normal text-muted-foreground">· opcional</span></span>
                <ChevronDown aria-hidden="true" className="size-4 text-muted-foreground transition-transform group-open:rotate-180 motion-reduce:transition-none" />
              </summary>
              <div className="space-y-4 pt-2">
                <ExpenseTagsField value={formData.tags} onChange={value => change("tags", value)} error={errors.tags} />
                <ForeignTaxField base={amountValue} value={foreignTax} onChange={changeForeignTax} error={errors.foreignTax} />
              </div>
            </details>
          </div>
          <div className="shrink-0 space-y-2 border-t bg-card px-5 pb-[max(0.75rem,env(safe-area-inset-bottom))] pt-3 sm:px-7 sm:py-4">
            <div className="flex items-center justify-between gap-3">
              <div className="min-w-0">
                <p className="text-xs text-muted-foreground">Total</p>
                <p className="text-2xl font-semibold leading-tight tabular-nums">{formatMoney(breakdown.total)}</p>
              </div>
              <div className="flex shrink-0 items-center gap-2">
                {onCancel && <Button size="form" type="button" variant="outline" className="hidden sm:inline-flex" disabled={isSubmitting} onClick={onCancel}>Cancelar</Button>}
                {/* Primero en el DOM: Enter en un campo guarda y cierra, no "agregar otro". */}
                <Button size="form" type="submit" value="save" className="min-w-36" disabled={!ready || isSubmitting}>{isSubmitting ? <><LoaderCircle aria-hidden="true" className="animate-spin" />Guardando…</> : "Guardar gasto"}</Button>
              </div>
            </div>
            <div className="flex flex-wrap items-center justify-between gap-x-3">
              <p className="min-w-0 flex-1 basis-48 text-xs text-muted-foreground">{categoryName && breakdown.total > 0 && <>Llevarás <span className="font-semibold tabular-nums text-foreground">{formatMoney(monthTotal)}</span> en {categoryName} ese mes.</>}</p>
              <Button size="sm" type="submit" value="another" variant="ghost" className="w-full text-muted-foreground sm:-mr-3 sm:w-auto" disabled={!ready || isSubmitting} title="Guarda y deja la misma categoría, pago y fecha para registrar otro rápido">Guardar y agregar otro</Button>
            </div>
          </div>
        </div>
      </fieldset>
    </form>
  )
}

/** Etiqueta de campo; sirve como <label> o como título de un grupo. */
function FieldLabel({ htmlFor, id, children }: { htmlFor?: string; id?: string; children: React.ReactNode }) {
  const className = "text-sm font-medium"
  return htmlFor ? <Label htmlFor={htmlFor} className={className}>{children}</Label> : <p id={id} className={className}>{children}</p>
}

/** Selección única como chips: todas las opciones a la vista, un clic en vez de abrir un menú. */
function ChipGroup({ id, labelledBy, value, onChange, options, invalid, describedBy }: {
  id: string
  labelledBy: string
  value: string
  onChange: (value: string) => void
  options: { value: string; label: string; icon?: LucideIcon; tone?: string }[]
  invalid: boolean
  describedBy?: string
}) {
  // En una sola fila, la opción elegida o sugerida puede quedar fuera de la vista.
  useEffect(() => {
    const row = document.getElementById(id), chip = row?.querySelector<HTMLElement>('[aria-checked="true"]')
    if (!row || !chip || row.scrollWidth <= row.clientWidth) return
    const offset = chip.getBoundingClientRect().left - row.getBoundingClientRect().left
    if (offset < 0 || offset + chip.offsetWidth > row.clientWidth) row.scrollTo({ left: row.scrollLeft + offset - 16 })
  }, [id, value])

  return (
    <HorizontalScroll id={id} role="radiogroup" tabIndex={-1} aria-labelledby={labelledBy} aria-invalid={invalid} aria-describedby={describedBy}
      onKeyDown={event => {
        if (!['ArrowRight', 'ArrowDown', 'ArrowLeft', 'ArrowUp', 'Home', 'End'].includes(event.key) || options.length === 0) return
        event.preventDefault()
        const current = options.findIndex(option => option.value === value)
        const next = event.key === 'Home' ? 0 : event.key === 'End' ? options.length - 1
          : (Math.max(0, current) + (event.key === 'ArrowLeft' || event.key === 'ArrowUp' ? -1 : 1) + options.length) % options.length
        onChange(options[next].value)
        event.currentTarget.querySelectorAll<HTMLButtonElement>('[role="radio"]')[next]?.focus()
      }}
      className={`-mx-1 flex flex-nowrap gap-2 sm:flex-wrap rounded-lg px-1 py-1 outline-none [scrollbar-width:none] [&::-webkit-scrollbar]:hidden ${invalid ? 'ring-1 ring-destructive ring-offset-4 ring-offset-card' : ''}`}>
      {options.map(option => {
        const active = option.value === value
        return (
          <button key={option.value} type="button" role="radio" aria-checked={active} tabIndex={active || (!value && option === options[0]) ? 0 : -1} onClick={() => onChange(option.value)} className={pill(active)}>
            {option.icon && <option.icon aria-hidden="true" className={`size-3.5 ${option.tone ?? ''}`} />}
            {option.label}
          </button>
        )
      })}
    </HorizontalScroll>
  )
}
