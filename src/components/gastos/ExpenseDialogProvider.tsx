"use client"

import { createContext, useCallback, useContext, useRef, useState, type ReactNode } from "react"
import { CopyPlus } from "lucide-react"
import type { Gasto } from "@/types"
import { Button, type ButtonProps } from "@/components/ui/button"

export type ExpenseKind = "normal" | "recurrente"

type ExpenseRequest = { kind: ExpenseKind; pathname: string; repeat?: Gasto }

const ExpenseDialogContext = createContext<{
  request: ExpenseRequest | null
  openExpense: (kind?: ExpenseKind, trigger?: HTMLElement, repeat?: Gasto) => void
  closeExpense: () => void
  restoreFocus: () => void
} | null>(null)

export function ExpenseDialogProvider({ children }: { children: ReactNode }) {
  const [request, setRequest] = useState<ExpenseRequest | null>(null)
  const trigger = useRef<HTMLElement | null>(null)
  const openExpense = useCallback((kind: ExpenseKind = "normal", opener?: HTMLElement, repeat?: Gasto) => {
    trigger.current = opener ?? null
    setRequest({ kind, pathname: window.location.pathname, repeat })
  }, [])
  const closeExpense = useCallback(() => setRequest(null), [])
  const restoreFocus = useCallback(() => {
    if (trigger.current?.isConnected) return trigger.current.focus({ preventScroll: true })
    // Solo uno de los dos es visible según el ancho; enfocar el oculto no hace nada.
    for (const id of ["new-expense-trigger", "new-expense-trigger-mobile"]) document.getElementById(id)?.focus({ preventScroll: true })
  }, [])

  return <ExpenseDialogContext.Provider value={{ request, openExpense, closeExpense, restoreFocus }}>{children}</ExpenseDialogContext.Provider>
}

export function useExpenseDialog() {
  const context = useContext(ExpenseDialogContext)
  if (!context) throw new Error("ExpenseDialogProvider is required")
  return context
}

export function NewExpenseButton({ kind = "normal", onClick, ...props }: ButtonProps & { kind?: ExpenseKind }) {
  const { openExpense } = useExpenseDialog()
  return <Button {...props} type="button" aria-haspopup="dialog" onClick={event => {
    onClick?.(event)
    if (!event.defaultPrevented) openExpense(kind, event.currentTarget)
  }} />
}

/** Abre el formulario con los datos de este gasto y la fecha de hoy. */
export function RepeatExpenseButton({ expense }: { expense: Gasto }) {
  const context = useContext(ExpenseDialogContext)
  if (!context) return null
  return <Button type="button" size="icon-sm" variant="ghost" title="Repetir con fecha de hoy" aria-haspopup="dialog" aria-label={`Repetir gasto: ${expense.descripcion}`} onClick={event => context.openExpense("normal", event.currentTarget, expense)}>
    <CopyPlus aria-hidden="true" className="h-4 w-4" />
  </Button>
}
