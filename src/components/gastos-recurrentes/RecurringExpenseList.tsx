"use client"

import { CategoryBadge } from "@/components/gastos/CategoryBadge"
import { formatMoney } from "@/lib/utils"

import { useState, useMemo } from "react"
import { NewExpenseButton } from "@/components/gastos/ExpenseDialogProvider"
import { Card, CardContent } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { RowsSkeleton, SkeletonStatus, StatTilesSkeleton } from "@/components/ui/skeleton"
import { Switch } from "@/components/ui/switch"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { Trash2, Repeat, Edit, Plus, SkipForward, Sparkles } from "lucide-react"
import { GastoRecurrente, MESES, costoAnual } from "@/types/recurring-expense"
import { fetchRecurringExpenses, deleteRecurringExpense, updateRecurringExpense, createRecurringExpense, fetchRecurringPrices, fetchRecurringPlan, skipRecurringCharge } from "@/services/recurring-expenses"
import { useRemoteQuery, useRemoteMutation } from "@/hooks/useRemoteData"
import { useExpenseCatalogs } from "@/hooks/useExpenseQueries"
import { queryKeys } from "@/lib/query/client"
import { useExpensesStore } from "@/hooks/useExpensesStore"
import { detectSubscriptions, type DetectorExpense, type SubscriptionSuggestion } from "@/lib/subscription-detector"
import { ActionMenu } from "@/components/ui/action-menu"
import { StatTile, StatTileRow } from "@/components/stats/stat-tile"
import { ConfirmModal } from "@/components/ui/confirm-modal"
import { EditRecurringExpenseModal } from "@/components/gastos-recurrentes/EditRecurringExpenseModal"
import { fetchRecurringEmailStatus } from '@/services/email-import'
import { RecurringEmailIndicator } from './RecurringEmailIndicator'
import { toast } from "sonner"
import { format, parseISO, addDays } from "date-fns"
import { es } from "date-fns/locale"

const DISMISSED_KEY = "recurrentes.sugerencias.descartadas"

const DIAS_SEMANA: Record<number, string> = {
  1: "Lunes",
  2: "Martes",
  3: "Miércoles",
  4: "Jueves",
  5: "Viernes",
  6: "Sábado",
  7: "Domingo",
}

export function RecurringExpenseList() {
  const list = useRemoteQuery([...queryKeys.recurring, 'list'], fetchRecurringExpenses)
  const catalogs = useExpenseCatalogs()
  const expenses = list.data ?? []
  const categories = catalogs.data?.categories ?? []
  const paymentMethods = catalogs.data?.paymentMethods ?? []
  const loading = list.isPending || catalogs.isPending
  const month = format(new Date(), 'yyyy-MM')
  const dates = useRemoteQuery([...queryKeys.recurring, 'schedule', month], () => fetchRecurringPlan(month))
  const nextDates = Object.fromEntries((dates.data?.rules ?? []).map(rule => [rule.id, rule.proxima_fecha ?? null]))
  const priceQuery = useRemoteQuery([...queryKeys.recurring, 'prices'], fetchRecurringPrices)
  const prices = priceQuery.data ?? []
  const emails = useRemoteQuery([...queryKeys.recurring, 'email'], fetchRecurringEmailStatus)
  const emailStatuses = emails.data ?? null
  const emailError = emails.error?.message ?? ''
  const loadEmailStatuses = () => emails.refetch()
  const changed = [queryKeys.recurring, queryKeys.monthPlan, queryKeys.forecast, queryKeys.expenses, queryKeys.budgets]
  const create = useRemoteMutation(createRecurringExpense, changed)
  const remove = useRemoteMutation(deleteRecurringExpense, changed)
  const update = useRemoteMutation(({ id, data }: { id: number; data: Partial<GastoRecurrente> }) => updateRecurringExpense(id, data), changed)
  const skip = useRemoteMutation(skipRecurringCharge, changed)
  const [deleteId, setDeleteId] = useState<number | null>(null)
  const [editExpense, setEditExpense] = useState<GastoRecurrente | null>(null)
  // El interruptor cambia al tocarlo, sin esperar la respuesta del servidor.
  const [toggling, setToggling] = useState<{ id: number; activo: boolean } | null>(null)
  const [skipTarget, setSkipTarget] = useState<GastoRecurrente | null>(null)
  const { gastos: storedExpenses } = useExpensesStore()
  const [dismissed, setDismissed] = useState<string[]>(() => {
    try { return JSON.parse(localStorage.getItem(DISMISSED_KEY) || "[]") } catch { return [] }
  })
  const manualExpenses = useMemo<DetectorExpense[]>(() => storedExpenses.map(e => ({
    descripcion: e.descripcion, monto: Number(e.monto), fecha: e.fecha, categoria_id: e.categoria_id,
    metodo_pago_id: e.metodo_pago_id ?? e.metodo_pago?.id ?? null, is_recurrent: e.is_recurrent,
  })), [storedExpenses])

  const handleSkip = async () => {
    if (!skipTarget) return
    const target = skipTarget
    if (skip.isPending) return
    try {
      const body = await skip.mutateAsync(target.id)
      setSkipTarget(null)
      toast.success(`Se omitió el cobro del ${format(parseISO(body.omitida), "d MMM", { locale: es })} de ${target.descripcion}`)
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "No se pudo saltar el cobro")
    }
  }

  const dismissSuggestion = (clave: string) => {
    const next = [...dismissed, clave]
    setDismissed(next)
    try { localStorage.setItem(DISMISSED_KEY, JSON.stringify(next)) } catch {}
  }

  const handleConvert = async (s: SubscriptionSuggestion) => {
    const metodo = s.metodo_pago_id ?? paymentMethods[0]?.id
    if (!metodo) return toast.error("Primero crea un método de pago")
    try {
      // Starts tomorrow so the charges already logged by hand are not duplicated.
      await create.mutateAsync({
        descripcion: s.descripcion, monto: s.monto, categoria_id: s.categoria_id, metodo_pago_id: metodo,
        frecuencia: "mensual", dia_mes: s.dia_mes, fecha_inicio: format(addDays(new Date(), 1), "yyyy-MM-dd"),
      })
      // La sugerencia se va ya, sin esperar a que se recargue la lista: volver a tocarla crearía otro.
      setDismissed(previous => [...previous, s.clave])
      toast.success(`${s.descripcion} ahora es recurrente. Ya no hace falta registrarlo a mano.`)
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "No se pudo crear el gasto recurrente")
    }
  }

  const handleToggleActive = async ({ id, descripcion, activo }: GastoRecurrente) => {
    setToggling({ id, activo: !activo })
    try {
      await update.mutateAsync({ id, data: { activo: !activo } })
      toast.success(activo ? `${descripcion} quedó en pausa` : `${descripcion} vuelve a registrarse solo`)
    } catch (error) {
      console.error("Error al cambiar estado:", error)
      toast.error("No se pudo cambiar el estado. Intenta de nuevo.")
    } finally {
      setToggling(null)
    }
  }
  const isActive = (expense: GastoRecurrente) => toggling?.id === expense.id ? toggling.activo : expense.activo
  const activeSwitch = (expense: GastoRecurrente) => <Switch
    checked={isActive(expense)}
    disabled={toggling !== null}
    onCheckedChange={() => void handleToggleActive(expense)}
    aria-label={`Activar ${expense.descripcion}`}
    className="disabled:opacity-100"
  />

  const handleDelete = async () => {
    if (!deleteId || remove.isPending) return

    try {
      await remove.mutateAsync(deleteId)
      toast.success("Gasto recurrente eliminado")
      setDeleteId(null)
    } catch (error) {
      console.error("Error al eliminar:", error)
      toast.error("No se pudo eliminar. Intenta de nuevo.")
    }
  }

  const getCategoryName = (id: number) => {
    return categories.find(c => c.id === id)?.nombre || "Sin categoría"
  }

  const getPaymentMethodName = (id: number) => {
    return paymentMethods.find(p => p.id === id)?.nombre || "Sin método"
  }

  /** "Mensual · día 13" / "Semanal · lunes" */
  const frecuenciaBase = (expense: GastoRecurrente) => {
    let text = expense.frecuencia.charAt(0).toUpperCase() + expense.frecuencia.slice(1)
    if (expense.frecuencia === "semanal" && expense.dia_semana) text += ` · ${DIAS_SEMANA[expense.dia_semana].toLowerCase()}`
    if (expense.frecuencia === "mensual" && expense.dia_mes) text += expense.dia_mes >= 31 ? " · último día" : ` · día ${expense.dia_mes}`
    if (expense.frecuencia === "anual" && expense.dia_mes && expense.mes_anual) text += ` · ${expense.dia_mes} de ${MESES[expense.mes_anual - 1].toLowerCase()}`
    return text
  }

  /** "13 nov" / "Pausado" / "Finalizado"; null mientras se calcula. */
  const proximoCobro = (expense: GastoRecurrente) => {
    if (!expense.activo) return "Pausado"
    if (!(expense.id in nextDates)) return null
    const next = nextDates[expense.id]
    return next ? format(parseISO(next), "d MMM", { locale: es }) : "Finalizado"
  }

  /** "Mensual · día 13 · próximo 13 nov" / "Semanal · lunes · pausado" */
  const describeFrecuencia = (expense: GastoRecurrente) => {
    const text = frecuenciaBase(expense)
    const next = proximoCobro(expense)
    if (!next) return text
    return !expense.activo ? `${text} · pausado` : nextDates[expense.id] ? `${text} · próximo ${next}` : `${text} · finalizado`
  }

  /** "antes $20.00 · nov 2026" for the latest amount change of a rule. */
  const describePrecio = (expense: GastoRecurrente) => {
    const last = prices.find(p => p.gasto_recurrente_id === expense.id)
    if (!last) return null
    const arrow = last.monto_nuevo > last.monto_anterior ? "↑" : "↓"
    return `${arrow} antes ${formatMoney(last.monto_anterior)} · ${format(parseISO(last.cambiado_en), "MMM yyyy", { locale: es })}`
  }

  const canSkip = (expense: GastoRecurrente) => expense.activo && !!nextDates[expense.id]

  const handleEdit = async (id: number, data: Partial<GastoRecurrente>) => {
    try {
      await update.mutateAsync({ id, data })
      toast.success("Gasto recurrente actualizado")
    } catch (error) {
      console.error("Error al editar:", error)
      toast.error("No se pudieron guardar los cambios. Tus datos siguen aquí; vuelve a intentar.")
      throw error
    }
  }

  if (list.error || catalogs.error) return <div role="alert" className="space-y-3"><p>No se pudieron cargar los recurrentes.</p><Button onClick={() => { void list.refetch(); void catalogs.refetch() }}>Reintentar</Button></div>

  if (loading) {
    return (
      <SkeletonStatus label="Cargando gastos recurrentes" className="space-y-4">
        <StatTilesSkeleton />
        <Card className="overflow-hidden"><RowsSkeleton wide /></Card>
      </SkeletonStatus>
    )
  }

  const suggestions = detectSubscriptions(manualExpenses, expenses.map(e => e.descripcion), format(new Date(), "yyyy-MM-dd"))
    .filter(s => !dismissed.includes(s.clave))

  const converting = (s: SubscriptionSuggestion) => create.isPending && create.variables?.descripcion === s.descripcion
  const suggestionsCard = suggestions.length > 0 && (
    <Card className="mb-4">
      <CardContent className="p-4">
        <div className="flex items-center gap-2 mb-1">
          <Sparkles className="w-4 h-4 text-muted-foreground" />
          <h3 className="text-sm font-semibold text-foreground">Posibles suscripciones sin registrar</h3>
        </div>
        <p className="text-xs text-muted-foreground mb-3">
          Los registras a mano cada mes con el mismo monto. Conviértelos en recurrentes para que se registren solos.
        </p>
        <div className="divide-y divide-border">
          {suggestions.map(s => (
            <div key={s.clave} className="flex items-center justify-between gap-3 py-2 flex-wrap">
              <div className="min-w-0">
                <p className="text-sm font-medium text-foreground truncate">{s.descripcion}</p>
                <p className="text-xs text-muted-foreground">
                  <span className="tabular-nums">{formatMoney(s.monto)}</span> · día {s.dia_mes} · {s.meses} meses seguidos · {getCategoryName(s.categoria_id)}
                </p>
              </div>
              <div className="flex items-center gap-1.5 shrink-0">
                <Button size="sm" variant="ghost" onClick={() => dismissSuggestion(s.clave)}>Descartar</Button>
                <Button size="sm" disabled={create.isPending} loading={converting(s)} onClick={() => handleConvert(s)}>{converting(s) ? "Convirtiendo…" : "Convertir en recurrente"}</Button>
              </div>
            </div>
          ))}
        </div>
      </CardContent>
    </Card>
  )

  if (expenses.length === 0) {
    return (
      <>
      {suggestionsCard}
      <Card className="border-dashed">
        <CardContent className="flex flex-col items-center justify-center py-16">
          <Repeat className="w-8 h-8 text-muted-foreground mb-3" />
          <h3 className="text-base font-semibold text-foreground mb-1">
            No tienes gastos recurrentes
          </h3>
          <p className="text-sm text-muted-foreground text-center max-w-sm mb-5">
            Los gastos recurrentes se registran solos cada semana o cada mes.
          </p>
            <NewExpenseButton kind="recurrente" size="sm">
              <Plus className="w-4 h-4" />
              Crear gasto recurrente
            </NewExpenseButton>
        </CardContent>
      </Card>
      </>
    )
  }

  // Weekly x 52, monthly x 12, yearly x 1 (costoAnual); the monthly figure is that / 12.
  const totalAnual = expenses.filter(e => e.activo).reduce((sum, e) => sum + costoAnual(e), 0)
  const totalMensual = totalAnual / 12

  // Soonest charge first; paused and finished rules go last.
  const rank = (e: GastoRecurrente) => (e.activo && nextDates[e.id]) || "9999"
  const sortedExpenses = [...expenses].sort((a, b) => rank(a).localeCompare(rank(b)))

  const activeCount = expenses.filter(e => e.activo).length
  const upcoming = expenses.filter(e => e.activo && nextDates[e.id]).sort((a, b) => nextDates[a.id]!.localeCompare(nextDates[b.id]!))[0]
  const tiles: { label: string; value: string; hint: string }[] = [
    { label: "Al mes", value: formatMoney(totalMensual), hint: "aprox., solo activos" },
    { label: "Al año", value: formatMoney(totalAnual), hint: "solo activos" },
    { label: "Activos", value: String(activeCount), hint: `de ${expenses.length} en total` },
    { label: "Próximo cobro", value: upcoming ? format(parseISO(nextDates[upcoming.id]!), "d MMM", { locale: es }) : "—", hint: upcoming ? upcoming.descripcion : "sin cobros próximos" },
  ]

  return (
    <>
      {suggestionsCard}
      <StatTileRow className="mb-4 shrink-0">
        {tiles.map(tile => <StatTile key={tile.label} etiqueta={tile.label} valor={tile.value} ayuda={tile.hint} />)}
      </StatTileRow>
      {/* Ocupa lo que miden sus filas y, si no caben, scrollea por dentro. */}
      <Card className="overflow-hidden lg:flex lg:min-h-0 lg:flex-col">
        {emailError && <div role="alert" className="flex flex-wrap items-center gap-2 border-b px-4 py-2 text-xs text-muted-foreground"><span className="min-w-0 flex-1">{emailError}</span><Button variant="ghost" size="sm" onClick={() => void loadEmailStatuses()}>Reintentar</Button></div>}
        {/* Tabla para desktop */}
        <div className="hidden md:block lg:flex lg:min-h-0 lg:flex-col">
          <Table>
            <TableHeader>
              <TableRow className="hover:bg-transparent">
                <TableHead className="h-10 pl-5 text-xs font-medium">Descripción</TableHead>
                <TableHead className="h-10 text-xs font-medium">Frecuencia</TableHead>
                <TableHead className="h-10 text-xs font-medium">Próximo cobro</TableHead>
                <TableHead className="h-10 text-xs font-medium">Categoría</TableHead>
                <TableHead className="h-10 text-xs font-medium">Método</TableHead>
                <TableHead className="h-10 text-right text-xs font-medium">Monto</TableHead>
                <TableHead className="h-10 text-center text-xs font-medium">Activo</TableHead>
                <TableHead className="h-10 w-[80px] pr-5 text-right text-xs font-medium">
                  <span className="sr-only">Acciones</span>
                </TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {sortedExpenses.map((expense) => (
                <TableRow
                  key={expense.id}
                  className={`group ${isActive(expense) ? "" : "opacity-55"}`}
                >
                  <TableCell className="py-2.5 pl-5 font-medium text-foreground">
                    <button type="button" onClick={() => setEditExpense(expense)} title="Editar" className="rounded-sm text-left underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-ring">{expense.descripcion}</button>
                    {describePrecio(expense) && <div className="text-xs font-normal text-muted-foreground tabular-nums">{describePrecio(expense)}</div>}
                    {emailStatuses?.[expense.id] && <RecurringEmailIndicator status={emailStatuses[expense.id]} />}
                  </TableCell>
                  <TableCell className="py-2.5 text-muted-foreground whitespace-nowrap">
                    {frecuenciaBase(expense)}
                  </TableCell>
                  <TableCell className="py-2.5 whitespace-nowrap tabular-nums">
                    <span className={expense.activo && nextDates[expense.id] ? "text-foreground" : "text-muted-foreground"}>{proximoCobro(expense) ?? "—"}</span>
                  </TableCell>
                  <TableCell className="py-2.5">
                    <CategoryBadge name={getCategoryName(expense.categoria_id)} />
                  </TableCell>
                  <TableCell className="py-2.5 text-muted-foreground whitespace-nowrap">
                    {getPaymentMethodName(expense.metodo_pago_id)}
                  </TableCell>
                  <TableCell className="py-2.5 text-right font-medium text-foreground tabular-nums whitespace-nowrap">
                    {formatMoney(expense.monto)}
                    <div className="text-xs font-normal text-muted-foreground">{formatMoney(costoAnual(expense))}/año</div>
                  </TableCell>
                  <TableCell className="py-2.5">
                    <div className="flex justify-center">
                      {activeSwitch(expense)}
                    </div>
                  </TableCell>
                  <TableCell className="py-2.5 pr-5">
                    <div className="flex items-center justify-end gap-0.5">
                      {canSkip(expense) && (
                        <Button size="icon-sm" variant="ghost"
                          type="button"
                          onClick={() => setSkipTarget(expense)}
                          title="Saltar el próximo cobro"
                          aria-label={`Saltar el próximo cobro de ${expense.descripcion}`}
                        >
                          <SkipForward className="w-3.5 h-3.5" />
                        </Button>
                      )}
                      <Button size="icon-sm" variant="ghost"
                        type="button"
                        onClick={() => setEditExpense(expense)}
                        title="Editar"
                        aria-label={`Editar ${expense.descripcion}`}
                      >
                        <Edit className="w-3.5 h-3.5" />
                      </Button>
                      <Button size="icon-sm" variant="ghost-destructive"
                        type="button"
                        onClick={() => setDeleteId(expense.id)}
                        title="Eliminar"
                        aria-label={`Eliminar ${expense.descripcion}`}
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </Button>
                    </div>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>

        {/* En móvil la tabla no cabe: cada recurrente es una fila y tocarla abre el editor. */}
        <ul aria-label="Gastos recurrentes" className="divide-y divide-border md:hidden">
          {sortedExpenses.map(expense => (
            <li key={expense.id} className="relative py-3 pl-4 pr-2">
              <button type="button" aria-haspopup="dialog" aria-label={`Editar ${expense.descripcion}`} onClick={() => setEditExpense(expense)}
                className="absolute inset-0 transition-colors hover:bg-foreground/[0.03] active:bg-foreground/[0.06] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring" />
              <div className={`flex items-start justify-between gap-3 pr-2 ${isActive(expense) ? "" : "opacity-55"}`}>
                <div className="min-w-0">
                  <p className="truncate text-sm font-medium text-foreground">{expense.descripcion}</p>
                  <p className="mt-0.5 text-xs text-muted-foreground">{describeFrecuencia(expense)}</p>
                  {describePrecio(expense) && <p className="text-xs text-muted-foreground tabular-nums">{describePrecio(expense)}</p>}
                  {emailStatuses?.[expense.id] && <div className="relative"><RecurringEmailIndicator status={emailStatuses[expense.id]} /></div>}
                </div>
                <div className="shrink-0 text-right">
                  <p className="text-sm font-medium text-foreground tabular-nums">{formatMoney(expense.monto)}</p>
                  <p className="mt-0.5 text-xs text-muted-foreground tabular-nums">{formatMoney(costoAnual(expense))}/año</p>
                </div>
              </div>
              <div className="mt-1 flex items-center gap-2">
                <div className={`flex min-w-0 flex-1 items-center gap-1.5 ${isActive(expense) ? "" : "opacity-55"}`}>
                  <span className="shrink-0"><CategoryBadge name={getCategoryName(expense.categoria_id)} /></span>
                  <span className="truncate text-xs text-muted-foreground">{getPaymentMethodName(expense.metodo_pago_id)}</span>
                </div>
                <div className="relative flex shrink-0 items-center gap-1">
                  {activeSwitch(expense)}
                  <ActionMenu vertical label={`Acciones de ${expense.descripcion}`} items={[
                    { label: "Editar", icon: Edit, onSelect: () => setEditExpense(expense) },
                    ...(canSkip(expense) ? [{ label: "Saltar próximo cobro", icon: SkipForward, onSelect: () => setSkipTarget(expense) }] : []),
                    { label: "Eliminar", icon: Trash2, destructive: true, onSelect: () => setDeleteId(expense.id) },
                  ]} />
                </div>
              </div>
            </li>
          ))}
        </ul>
      </Card>

      {editExpense && <EditRecurringExpenseModal key={editExpense.id} expense={editExpense} onClose={() => setEditExpense(null)} onSave={handleEdit} />}

      <ConfirmModal
        open={deleteId !== null}
        onCancel={() => setDeleteId(null)}
        onConfirm={handleDelete}
        busy={remove.isPending}
        title="¿Eliminar este gasto recurrente?"
        message={`${expenses.find(e => e.id === deleteId)?.descripcion ?? "Este gasto"} dejará de registrarse solo. Los gastos que ya se registraron se conservan.`}
      />

      <ConfirmModal
        open={skipTarget !== null}
        onCancel={() => setSkipTarget(null)}
        onConfirm={handleSkip}
        busy={skip.isPending}
        busyLabel="Saltando…"
        title="¿Saltar el próximo cobro?"
        message={skipTarget && nextDates[skipTarget.id]
          ? `No se registrará el cobro de ${skipTarget.descripcion} del ${format(parseISO(nextDates[skipTarget.id]!), "d 'de' MMMM", { locale: es })}. Los siguientes siguen normales. No se puede deshacer.`
          : ""}
        confirmLabel="Saltar cobro"
      />
    </>
  )
}
