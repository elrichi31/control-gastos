import { useState } from "react"
import { Calendar, Wallet } from "lucide-react"
import { BudgetLimitDialog } from "@/components/presupuesto/BudgetLimitDialog"
import { Button } from "@/components/ui/button"
import { Spinner } from "@/components/ui/spinner"
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog"

interface EmptyMonthsProps {
  allMonths: { name: string; value: string; number: number; disabled?: boolean }[]
  isOpen: boolean
  setIsOpen: (open: boolean) => void
  onAdd: (monthValue: string) => void
  addingMonth: number | null
  /** Mes en curso, si el año elegido es el actual: se puede fijar su monto directamente. */
  current?: { anio: number; mes: number }
}

export function EmptyMonths({ allMonths, isOpen, setIsOpen, onAdd, addingMonth, current }: EmptyMonthsProps) {
  const [limitOpen, setLimitOpen] = useState(false)
  return (
    <div className="rounded-xl border border-dashed border-primary/25 bg-primary/5 px-5 py-10 text-center">
      <span className="inline-flex h-12 w-12 items-center justify-center rounded-xl bg-primary/10 mb-4"><Calendar aria-hidden="true" className="h-6 w-6 text-primary" /></span>
      <h3 className="text-base font-semibold text-foreground mb-2">Aún no tienes presupuesto</h3>
      <p className="text-sm text-muted-foreground mb-5 max-w-sm mx-auto">Di cuánto quieres gastar en el mes y te mostramos cuánto te queda cada día.</p>
      <div className="flex flex-col items-center gap-2">
      {current && <Button onClick={() => setLimitOpen(true)}><Wallet aria-hidden="true" />Fijar presupuesto de este mes</Button>}
      {limitOpen && current && <BudgetLimitDialog {...current} onClose={() => setLimitOpen(false)} />}
      <Dialog open={isOpen} onOpenChange={setIsOpen}>
        <DialogTrigger asChild>
          <Button variant={current ? "ghost" : "default"}>
            {current ? "Elegir otro mes" : "Elegir un mes"}
          </Button>
        </DialogTrigger>
        <DialogContent className="bg-card border-border mx-4 max-w-md">
          <DialogHeader>
            <DialogTitle className="text-foreground">Seleccionar mes</DialogTitle>
          </DialogHeader>
          <div className="space-y-2 max-h-96 overflow-y-auto">
            {allMonths.map((month) => (
              <button
                key={month.value}
                className="w-full justify-start bg-card hover:bg-muted border border-border rounded-md p-3 text-left flex items-center disabled:opacity-50 disabled:cursor-not-allowed"
                onClick={() => onAdd(month.value)}
                disabled={month.disabled || addingMonth !== null}
                aria-busy={addingMonth === month.number || undefined}
              >
                <Calendar className="w-5 h-5 mr-3 text-muted-foreground" />
                <span className="text-foreground">{month.name}</span>{addingMonth === month.number && <Spinner className="ml-auto" />}
              </button>
            ))}
          </div>
        </DialogContent>
      </Dialog>
      </div>
    </div>
  )
}
