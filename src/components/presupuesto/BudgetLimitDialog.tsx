"use client"

import { useState } from "react"
import { useQueryClient } from "@tanstack/react-query"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { isOffline } from "@/hooks/useOnline"
import { useRemoteQuery } from "@/hooks/useRemoteData"
import { BUDGET_LIMIT_ERROR, isBudgetLimit } from "@/lib/budget-limit"
import { allMonths } from "@/lib/constants"
import { queryKeys } from "@/lib/query/client"
import { formatMoney } from "@/lib/utils"
import { clearBudgetLimit, fetchAllBudgets, saveBudgetLimit } from "@/services/budget-general"

interface Props {
  anio: number
  mes: number
  /** Suma de lo planeado por categoría, si se conoce: permite volver a usarla como presupuesto. */
  planned?: number
  onClose: () => void
}

/** "¿Cuánto quieres gastar este mes?": crea el presupuesto del mes o cambia su monto. Se monta solo mientras está abierto. */
export function BudgetLimitDialog({ anio, mes, planned = 0, onClose }: Props) {
  const client = useQueryClient()
  const budgets = useRemoteQuery([...queryKeys.budgets, "all"], fetchAllBudgets)
  const current = budgets.data?.find(b => b.anio === anio && b.mes === mes)
  // El último mes anterior con monto: lo habitual es repetirlo.
  const last = budgets.data?.filter(b => (b.anio < anio || (b.anio === anio && b.mes < mes)) && Number(b.total) > 0)
    .sort((a, b) => b.anio - a.anio || b.mes - a.mes)[0]
  const hasLimit = current?.limite != null
  const [draft, setDraft] = useState<string | null>(null)
  const [busy, setBusy] = useState<"save" | "clear" | null>(null)
  const [error, setError] = useState("")
  const amount = draft ?? (Number(current?.total) > 0 ? String(Number(current!.total)) : "")
  const monthName = allMonths[mes - 1].name.toLowerCase()

  const run = async (kind: "save" | "clear", action: () => Promise<unknown>, done: string) => {
    if (busy) return
    setBusy(kind); setError("")
    try {
      await action()
      for (const queryKey of [queryKeys.budgets, queryKeys.monthPlan, queryKeys.budgetDetails]) void client.invalidateQueries({ queryKey })
      toast.success(done)
      onClose()
    } catch (cause) {
      setError(isOffline() ? "Sin conexión. Inténtalo cuando vuelva internet." : cause instanceof Error ? cause.message : "No se pudo guardar.")
      setBusy(null)
    }
  }
  const submit = (event: React.FormEvent) => {
    event.preventDefault()
    const value = Number(amount)
    if (!isBudgetLimit(value)) { setError(BUDGET_LIMIT_ERROR); return }
    void run("save", () => saveBudgetLimit(anio, mes, value, current?.id), `Presupuesto de ${monthName}: ${formatMoney(value)}`)
  }

  return (
    <Dialog open onOpenChange={open => { if (!open && !busy) onClose() }}>
      <DialogContent closeButtonDisabled={busy !== null} className="sm:max-w-md">
        <form onSubmit={submit} noValidate className="space-y-4">
          <DialogHeader className="pr-8 text-left">
            <DialogTitle>¿Cuánto quieres gastar en {monthName}?</DialogTitle>
            <DialogDescription>Con ese monto verás cuánto te queda y cuánto puedes gastar por día. Repartirlo por categorías es opcional.</DialogDescription>
          </DialogHeader>
          <div className="space-y-2">
            <Label htmlFor="budget-limit">Presupuesto del mes</Label>
            <div className="relative">
              <span aria-hidden="true" className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground">$</span>
              <Input id="budget-limit" autoFocus type="number" inputMode="decimal" min="0.01" step="0.01" placeholder="0.00" value={amount} onWheel={event => event.currentTarget.blur()}
                onChange={event => { setDraft(event.target.value); if (error) setError("") }} aria-invalid={Boolean(error)} aria-describedby={error ? "budget-limit-error" : undefined}
                className="h-12 pl-7 text-lg font-semibold tabular-nums [appearance:textfield] sm:text-lg [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none" />
            </div>
            {error && <p id="budget-limit-error" role="alert" className="text-sm text-destructive">{error}</p>}
            {last && Number(amount) !== Number(last.total) && (
              <Button type="button" variant="outline" size="sm" onClick={() => { setDraft(String(Number(last.total))); setError("") }}>
                Igual que en {allMonths[last.mes - 1].name.toLowerCase()}: {formatMoney(Number(last.total))}
              </Button>
            )}
            {planned > 0 && <p className="text-xs text-muted-foreground">En categorías llevas planeados {formatMoney(planned)}.</p>}
          </div>
          {hasLimit && planned > 0 && (
            <Button type="button" variant="ghost" size="sm" className="-ml-3 text-muted-foreground" disabled={busy !== null} loading={busy === "clear"}
              onClick={() => void run("clear", () => clearBudgetLimit(current!.id, planned), "El presupuesto vuelve a ser la suma de tus categorías")}>
              Usar la suma de las categorías
            </Button>
          )}
          <DialogFooter className="gap-2 sm:gap-0">
            <Button size="form" type="button" variant="outline" disabled={busy !== null} onClick={onClose}>Cancelar</Button>
            <Button size="form" type="submit" disabled={budgets.isPending || busy !== null} loading={busy === "save"}>{busy === "save" ? "Guardando…" : "Guardar presupuesto"}</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
