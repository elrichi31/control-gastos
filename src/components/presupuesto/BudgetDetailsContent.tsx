// Componente para manejo del contenido principal del detalle de presupuesto
import React, { useRef, useState } from "react"
import { CopyPlus, Plus } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import { ListCardSkeleton, Skeleton } from "@/components/ui/skeleton"
import { Spinner } from "@/components/ui/spinner"
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog"
import { CategoryDetail } from "@/components/presupuesto/CategoryDetail"
import { getBudgetIndicator } from "@/components/presupuesto/BudgetIndicator"
import { categoryIcon, categoryTile, categoryTone } from "@/lib/expense-icons"
import { expensesHref } from "@/lib/expense-filter-state"
import { formatMoney } from "@/lib/utils"
import { PresupuestoCategoriaDetalle, CategoriaDB } from "@/lib/constants"
import type { MovimientoPresupuesto } from "@/types"

interface BudgetDetailsContentProps {
  // Datos
  presupuestoCategorias: PresupuestoCategoriaDetalle[]
  availableCategories: CategoriaDB[]
  metodosPago: readonly { id: number; nombre: string }[]
  loading: boolean
  /** El mes ya tiene un monto fijado: repartirlo por categorías es opcional. */
  hasLimit?: boolean
  /** Acción en curso en useBudgetDetailsData. */
  pending: string | null

  // Estado de modales
  isCategoryDialogOpen: boolean
  setIsCategoryDialogOpen: (open: boolean) => void

  // Funciones de categorías
  onAddCategory: (categoryId: number) => void
  onDeleteCategory: (categoryId: number) => void
  onCopyFromPreviousMonth: () => void

  // Funciones de gastos
  onEditExpense: (expense: MovimientoPresupuesto, categoryId: number) => void
  onDeleteExpense: (expense: MovimientoPresupuesto) => void
  onAddExpenseClick: (categoryId: number) => void

  // Funciones de cálculo
  getCategoryTotal: (categoryId: number) => number
  getBudgetByCategory: (categoryId: number) => number

  // Info del presupuesto
  mes: number
  anio: number
}

const TEXT: Record<string, string> = { "bg-chart-2": "text-chart-2", "bg-chart-3": "text-orange-800 dark:text-chart-3", "bg-chart-5": "text-chart-5", "bg-muted-foreground": "text-muted-foreground" }

export const BudgetDetailsContent: React.FC<BudgetDetailsContentProps> = ({
  presupuestoCategorias,
  availableCategories,
  metodosPago,
  loading,
  hasLimit = false,
  pending,
  isCategoryDialogOpen,
  setIsCategoryDialogOpen,
  onAddCategory,
  onDeleteCategory,
  onCopyFromPreviousMonth,
  onEditExpense,
  onDeleteExpense,
  onAddExpenseClick,
  getCategoryTotal,
  getBudgetByCategory,
  mes,
  anio,
}) => {
  const [selectedId, setSelectedId] = useState<number | null>(null)
  const detailRef = useRef<HTMLDivElement>(null)
  const select = (id: number) => {
    setSelectedId(id)
    // Con una sola columna el detalle queda debajo de todas las categorías: sin esto parece que no pasó nada.
    if (!window.matchMedia("(min-width: 1280px)").matches) requestAnimationFrame(() => detailRef.current?.scrollIntoView({ block: "start", behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" }))
  }

  if (loading) {
    return (
      <div aria-hidden="true" className="space-y-5">
        <Skeleton className="h-5 w-32" />
        <div className="grid items-start gap-4 xl:grid-cols-[minmax(0,1fr)_26rem]">
          <div className="grid gap-4 sm:grid-cols-2">
            {[0, 1, 2, 3].map(i => (
              <Card key={i} className="h-[165px] p-4">
                <div className="flex items-center gap-3"><Skeleton className="size-10 rounded-xl" /><div className="space-y-2"><Skeleton className="w-24" /><Skeleton className="h-3 w-20" /></div></div>
                <Skeleton className="mt-5 h-6 w-32" /><Skeleton className="mt-4 h-1.5 w-full rounded-full" /><Skeleton className="mt-3 h-3 w-full" />
              </Card>
            ))}
          </div>
          <ListCardSkeleton className="hidden xl:block" />
        </div>
      </div>
    )
  }

  const hayCategorias = Array.isArray(presupuestoCategorias) && presupuestoCategorias.length > 0

  // Estado vacío: las dos formas de arrancar un mes, una al lado de la otra
  if (!hayCategorias) {
    return (
      <div className="rounded-xl border border-dashed border-border bg-muted/30 px-6 py-12 text-center">
        <h3 className="text-base font-semibold text-foreground">{hasLimit ? "¿Quieres repartirlo por categorías?" : "Este mes aún no tiene categorías"}</h3>
        <p className="text-sm text-muted-foreground mt-1 max-w-sm mx-auto">
          {hasLimit ? "Es opcional: sirve para saber en qué se va y recibir avisos por categoría." : "Agrega categorías una por una o copia la estructura del mes anterior."}
        </p>
        <div className="flex flex-col sm:flex-row gap-2 justify-center mt-5">
          {availableCategories.length > 0 && (
            <Dialog open={isCategoryDialogOpen} onOpenChange={setIsCategoryDialogOpen}>
              <DialogTrigger asChild>
                <Button size="sm">
                  <Plus className="w-4 h-4" />
                  Agregar categoría
                </Button>
              </DialogTrigger>
              <SelectorCategorias categories={availableCategories} onAdd={onAddCategory} pending={pending} />
            </Dialog>
          )}
          <Button size="sm" variant="outline" loading={pending === "copy"} onClick={onCopyFromPreviousMonth}>
            <CopyPlus className="w-4 h-4" />
            {pending === "copy" ? "Copiando…" : "Copiar mes anterior"}
          </Button>
        </div>
      </div>
    )
  }

  // Primero lo más cerca (o más allá) de su límite; lo que no tiene monto va al final.
  const usage = (cat: PresupuestoCategoriaDetalle) => {
    const budget = getBudgetByCategory(cat.categoria_id)
    return budget > 0 ? getCategoryTotal(cat.categoria_id) / budget : -1
  }
  const ordered = [...presupuestoCategorias].sort((a, b) => usage(b) - usage(a))
  const selected = ordered.find(cat => cat.id === selectedId) ?? ordered[0]

  return (
    <div className="space-y-5">
      <div className="flex items-baseline justify-between gap-3">
        <h2 className="text-base font-semibold tracking-tight">Por categoría</h2>
        <span className="text-xs text-muted-foreground">Elige una para ver y ajustar su presupuesto</span>
      </div>

      <div className="grid items-start gap-4 xl:grid-cols-[minmax(0,1fr)_26rem]">
      <div className="grid gap-4 sm:grid-cols-2">
        {ordered.map(cat => {
          const name = cat.categoria.nombre
          const Icon = categoryIcon(name)
          const budget = getBudgetByCategory(cat.categoria_id)
          const spent = getCategoryTotal(cat.categoria_id)
          const state = getBudgetIndicator(budget, spent)
          const left = budget - spent
          const active = cat.id === selected.id
          return (
            <button key={cat.id} type="button" aria-pressed={active} onClick={() => select(cat.id)}
              className={`min-w-0 rounded-xl border bg-card p-4 text-left transition-[border-color,box-shadow,scale] duration-150 ease-out active:scale-[0.99] motion-reduce:active:scale-100 focus-visible:outline-2 focus-visible:outline-ring ${active ? "border-foreground shadow-sm" : "border-border hover:border-foreground/30"}`}>
              <div className="flex items-center gap-3">
                <span aria-hidden="true" className={`grid size-10 shrink-0 place-items-center rounded-xl ${categoryTile(name)}`}><Icon className={`size-5 ${categoryTone(name)}`} /></span>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-semibold">{name}</p>
                  <p className="text-xs text-muted-foreground">{cat.movimientos.length} {cat.movimientos.length === 1 ? "gasto previsto" : "gastos previstos"}</p>
                </div>
                {budget > 0 && <span className={`shrink-0 rounded-full px-2 py-0.5 text-xs font-medium tabular-nums ${state.tone}`}>{Math.round(state.percentage)}%</span>}
              </div>
              <p className="mt-4 text-2xl font-bold tabular-nums">{formatMoney(spent)}{budget > 0 && <span className="ml-1.5 text-xs font-normal text-muted-foreground">de {formatMoney(budget)}</span>}</p>
              {budget > 0 ? (
                <>
                  <div role="progressbar" aria-label={`Consumo de ${name}`} aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.min(100, Math.round(state.percentage))} className="mt-3 h-1.5 overflow-hidden rounded-full bg-muted">
                    <div className={`h-full rounded-full transition-[width] duration-500 ease-out motion-reduce:transition-none ${state.bar}`} style={{ width: `${Math.min(100, state.percentage)}%` }} />
                  </div>
                  <div className="mt-2 flex items-center justify-between gap-2 text-xs">
                    <span className={TEXT[state.bar]}>{state.label}</span>
                    <span className="tabular-nums text-muted-foreground"><span className={`font-semibold ${left < 0 ? "text-chart-5" : "text-chart-2"}`}>{formatMoney(Math.abs(left))}</span> {left < 0 ? "de más" : "disponible"}</span>
                  </div>
                </>
              ) : <p className="mt-3 text-xs text-muted-foreground">Sin monto presupuestado</p>}
            </button>
          )
        })}

        {availableCategories.length > 0 && (
          <Dialog open={isCategoryDialogOpen} onOpenChange={setIsCategoryDialogOpen}>
            <DialogTrigger asChild>
              <button type="button" className="flex min-h-36 flex-col items-center justify-center gap-2 rounded-xl border border-dashed border-border text-sm text-muted-foreground transition-colors hover:border-foreground/40 hover:text-foreground focus-visible:outline-2 focus-visible:outline-ring">
                <Plus aria-hidden="true" className="size-4" />
                Nueva categoría
              </button>
            </DialogTrigger>
            <SelectorCategorias categories={availableCategories} onAdd={onAddCategory} pending={pending} />
          </Dialog>
        )}
      </div>

      <div ref={detailRef} className="scroll-mt-[calc(4.5rem+env(safe-area-inset-top))] xl:sticky xl:top-[4.5rem]">
      <CategoryDetail
        key={selected.id}
        categoria={selected}
        presupuestado={getBudgetByCategory(selected.categoria_id)}
        gastado={getCategoryTotal(selected.categoria_id)}
        metodosPago={metodosPago}
        onAddExpenseClick={() => onAddExpenseClick(selected.id)}
        onEditExpense={onEditExpense}
        onDeleteExpense={onDeleteExpense}
        onDeleteCategory={onDeleteCategory}
        removing={pending === "delete-category"}
        expensesLink={expensesHref({ from: `${anio}-${String(mes).padStart(2, "0")}-01`, to: `${anio}-${String(mes).padStart(2, "0")}-${new Date(anio, mes, 0).getDate()}`, category: selected.categoria_id })}
      />
      </div>
      </div>
    </div>
  )
}

function SelectorCategorias({
  categories,
  onAdd,
  pending,
}: {
  categories: CategoriaDB[]
  onAdd: (id: number) => void
  pending: string | null
}) {
  return (
    <DialogContent className="max-w-sm">
      <DialogHeader>
        <DialogTitle className="text-base font-semibold">Seleccionar categoría</DialogTitle>
      </DialogHeader>
      <div className="space-y-1.5 max-h-96 overflow-y-auto -mx-1 px-1">
        {categories.map(category => (
          <button
            key={category.id}
            className="w-full flex items-center gap-3 rounded-md border border-border px-3 py-2.5 text-sm text-foreground text-left transition-colors hover:bg-muted disabled:cursor-not-allowed disabled:opacity-60"
            disabled={pending !== null}
            aria-busy={pending === `add-category:${category.id}` || undefined}
            onClick={() => onAdd(category.id)}
          >
            {category.icono && <span className="text-base">{category.icono}</span>}
            {category.nombre}
            {pending === `add-category:${category.id}` && <Spinner className="ml-auto" />}
          </button>
        ))}
      </div>
    </DialogContent>
  )
}
