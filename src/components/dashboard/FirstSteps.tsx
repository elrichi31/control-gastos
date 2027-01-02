"use client"

import { useState } from "react"
import { Check, Receipt, Repeat, Wallet, X, type LucideIcon } from "lucide-react"
import { useExpenseDialog } from "@/components/gastos/ExpenseDialogProvider"
import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"

const HIDDEN_KEY = "first-steps-hidden"
/** Con más gastos que estos la cuenta ya no es nueva y la guía estorba. */
const NEW_ACCOUNT_LIMIT = 10

export type StepsDone = { expense: boolean; budget: boolean; recurring: boolean }

export function isNewAccount(expenses: number, done: StepsDone) {
  return expenses <= NEW_ACCOUNT_LIMIT && !(done.expense && done.budget && done.recurring)
}

/** Guía de una cuenta nueva: tres pasos que se hacen sin salir del resumen. */
export function FirstSteps({ done, onBudget, onHide }: { done: StepsDone; onBudget: () => void; onHide: () => void }) {
  const { openExpense } = useExpenseDialog()
  const steps: { key: keyof StepsDone; icon: LucideIcon; title: string; text: string; action: string; run: (trigger: HTMLElement) => void }[] = [
    { key: "expense", icon: Receipt, title: "Anota tu primer gasto", text: "El café de hoy sirve. Toma unos segundos.", action: "Anotar gasto", run: trigger => openExpense("normal", trigger) },
    { key: "budget", icon: Wallet, title: "Di cuánto quieres gastar este mes", text: "Con un solo monto verás cuánto te queda por día.", action: "Fijar monto", run: onBudget },
    { key: "recurring", icon: Repeat, title: "Agrega un pago que se repite", text: "Internet, Netflix o el arriendo: se anota solo en su fecha.", action: "Agregar pago", run: trigger => openExpense("recurrente", trigger) },
  ]
  const next = steps.find(step => !done[step.key])?.key
  const count = steps.filter(step => done[step.key]).length

  return (
    <section aria-labelledby="first-steps-title">
      <Card className="overflow-hidden">
        <div className="flex items-start justify-between gap-3 px-5 pb-4 pt-5">
          <div className="min-w-0">
            <h2 id="first-steps-title" className="text-base font-semibold">{count === 0 ? "Empieza en tres pasos" : count === 1 ? "Vas 1 de 3" : "Te falta uno"}</h2>
            <p className="mt-0.5 text-[13px] text-muted-foreground">{count === 2 ? "Con este queda lista tu cuenta." : "Hazlos en el orden que quieras."}</p>
          </div>
          <Button type="button" variant="ghost" size="icon-sm" className="-mr-2 -mt-2 shrink-0" aria-label="Ocultar los primeros pasos" title="Ocultar" onClick={onHide}><X aria-hidden="true" /></Button>
        </div>
        <ol className="divide-y divide-border border-t border-border">
          {steps.map(({ key, icon: Icon, title, text, action, run }) => (
            <li key={key} className="flex items-center gap-3 px-5 py-4">
              <span aria-hidden="true" className={`grid size-10 shrink-0 place-items-center rounded-xl ${done[key] ? "bg-primary text-primary-foreground" : "bg-primary/10 text-primary"}`}>{done[key] ? <Check className="size-5" /> : <Icon className="size-5" />}</span>
              <div className="flex min-w-0 flex-1 flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <div className="min-w-0">
                  <p className={`text-sm font-medium ${done[key] ? "text-muted-foreground" : ""}`}>{title}{done[key] && <span className="sr-only"> (hecho)</span>}</p>
                  {!done[key] && <p className="mt-0.5 text-[13px] text-muted-foreground">{text}</p>}
                </div>
                {!done[key] && <Button type="button" size="sm" variant={key === next ? "default" : "outline"} className="self-start sm:self-auto" aria-haspopup="dialog" onClick={event => run(event.currentTarget)}>{action}</Button>}
              </div>
            </li>
          ))}
        </ol>
      </Card>
    </section>
  )
}

/** Solo se usa cuando ya cargaron los datos, siempre en el navegador. */
export function useFirstStepsHidden() {
  const [hidden, setHidden] = useState(() => typeof window !== "undefined" && localStorage.getItem(HIDDEN_KEY) === "true")
  return [hidden, () => { localStorage.setItem(HIDDEN_KEY, "true"); setHidden(true) }] as const
}
