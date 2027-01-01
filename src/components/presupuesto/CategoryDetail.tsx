"use client"

import Link from "next/link"
import { useState } from "react"
import { Pencil, Plus, Search, Trash2 } from "lucide-react"
import { ActionMenu } from "@/components/ui/action-menu"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { ExpenseTags } from "@/components/gastos/ExpenseTags"
import { categoryIcon, categoryTile, categoryTone, paymentIcon } from "@/lib/expense-icons"
import { formatMoney } from "@/lib/utils"
import type { MovimientoPresupuesto, PresupuestoCategoriaDetalle } from "@/types/budget"

const startOfDay = (date: Date) => new Date(date.getFullYear(), date.getMonth(), date.getDate())

/** "24/10/2026" y su distancia a hoy en palabras. */
function describeDate(fecha: string, now = new Date()) {
  const [year, month, day] = fecha.slice(0, 10).split("-").map(Number)
  if (!year) return { label: fecha, relative: "" }
  const diff = Math.round((startOfDay(now).getTime() - new Date(year, month - 1, day).getTime()) / 86400000)
  const relative = diff === 0 ? "Hoy" : diff === 1 ? "Ayer" : diff === -1 ? "Mañana" : diff > 0 ? `Hace ${diff} días` : `En ${-diff} días`
  return { label: `${String(day).padStart(2, "0")}/${String(month).padStart(2, "0")}/${year}`, relative }
}

function RowMenu({ name, onEdit, onDelete }: { name: string; onEdit: () => void; onDelete: () => void }) {
  return <ActionMenu vertical label={`Acciones de ${name}`} items={[{ label: "Editar", icon: Pencil, onSelect: onEdit }, { label: "Eliminar", icon: Trash2, onSelect: onDelete, destructive: true }]} />
}

/** Lo que se planea gastar en la categoría: su suma es el presupuesto. Los gastos reales están en el detalle. */
export function CategoryDetail({ categoria, presupuestado, gastado, metodosPago, expensesLink, onAddExpenseClick, onEditExpense, onDeleteExpense, onDeleteCategory, removing = false }: {
  categoria: PresupuestoCategoriaDetalle
  presupuestado: number
  gastado: number
  metodosPago: readonly { id: number; nombre: string }[]
  expensesLink: string
  onAddExpenseClick: () => void
  onEditExpense: (expense: MovimientoPresupuesto, categoryId: number) => void
  onDeleteExpense: (expense: MovimientoPresupuesto) => void
  onDeleteCategory: (categoriaId: number) => void
  removing?: boolean
}) {
  const [query, setQuery] = useState("")
  const name = categoria.categoria.nombre
  const Icon = categoryIcon(name)
  const movimientos = categoria.movimientos ?? []
  const shown = movimientos.filter(item => item.descripcion.toLowerCase().includes(query.trim().toLowerCase()))
  const left = presupuestado - gastado
  const paymentName = (id: number) => metodosPago.find(method => method.id === id)?.nombre ?? "Sin método"

  return (
    <section aria-label={`Presupuesto de ${name}`} className="flex flex-col overflow-hidden rounded-2xl border border-border bg-card xl:max-h-[calc(100dvh-6rem)]">
      <div className="space-y-4 p-4 sm:p-5">
        <div className="flex min-w-0 items-center gap-3">
          <span aria-hidden="true" className={`grid size-11 shrink-0 place-items-center rounded-xl ${categoryTile(name)}`}><Icon className={`size-5 ${categoryTone(name)}`} /></span>
          <div className="min-w-0 flex-1">
            <h3 className="truncate text-base font-semibold">{name}</h3>
            <p className="text-xs tabular-nums text-muted-foreground">Gastado {formatMoney(gastado)} de {formatMoney(presupuestado)}{presupuestado > 0 && <> · <span className={left < 0 ? "text-chart-5" : "text-chart-2"}>{left < 0 ? `${formatMoney(-left)} de más` : `${formatMoney(left)} disponible`}</span></>}</p>
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button type="button" size="sm" className="flex-1" onClick={onAddExpenseClick}><Plus aria-hidden="true" className="size-4" />Agregar previsto</Button>
          <Button asChild size="sm" variant="outline" className="flex-1"><Link href={expensesLink}>Ver gastos reales</Link></Button>
        </div>
        {movimientos.length > 5 && <div className="relative">
          <Search aria-hidden="true" className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input aria-label="Buscar gasto previsto" placeholder="Buscar" value={query} onChange={event => setQuery(event.target.value)} className="pl-9" />
        </div>}
      </div>

      {movimientos.length === 0 ? (
        <div className="border-t border-border px-5 py-8 text-center">
          <p className="text-sm text-muted-foreground">Aún no planeaste gastos en esta categoría. Lo que agregues aquí será su presupuesto.</p>
          <Button type="button" variant="ghost" size="sm" className="mt-2 text-destructive" loading={removing} onClick={() => onDeleteCategory(categoria.categoria_id)}>{removing ? "Quitando…" : "Quitar categoría"}</Button>
        </div>
      ) : (
        <>
          <p className="border-t border-border px-4 pb-1 pt-3 text-xs font-medium text-muted-foreground sm:px-5">Gastos previstos</p>
          <ul className="min-h-0 flex-1 divide-y divide-border overflow-y-auto">
            {shown.length === 0 && <li className="px-5 py-8 text-center text-sm text-muted-foreground">Ningún gasto previsto coincide con “{query}”.</li>}
            {shown.map(item => {
              const date = describeDate(item.fecha)
              const PaymentIcon = paymentIcon(paymentName(item.metodo_pago_id))
              return (
                <li key={item.id} className="flex items-center gap-2 py-2.5 pl-4 pr-2 sm:pl-5">
                  <div className="min-w-0 flex-1">
                    <p className="break-words text-sm font-medium">{item.descripcion}</p>
                    <ExpenseTags tags={item.tags} className="mt-0.5" />
                    <p className="mt-0.5 flex flex-wrap items-center gap-x-2 text-xs text-muted-foreground"><span className="tabular-nums" title={date.relative}>{date.label}</span><span className="inline-flex items-center gap-1"><PaymentIcon aria-hidden="true" className="size-3.5" />{paymentName(item.metodo_pago_id)}</span></p>
                  </div>
                  <p className="shrink-0 text-sm font-semibold tabular-nums">{formatMoney(item.monto)}</p>
                  <RowMenu name={item.descripcion} onEdit={() => onEditExpense(item, categoria.id)} onDelete={() => onDeleteExpense(item)} />
                </li>
              )
            })}
          </ul>
        </>
      )}
    </section>
  )
}
