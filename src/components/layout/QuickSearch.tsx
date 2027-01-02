"use client"

import { useId, useState } from "react"
import { usePathname, useRouter } from "next/navigation"
import { Plus, Repeat, Search, type LucideIcon } from "lucide-react"
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog"
import { Spinner } from "@/components/ui/spinner"
import { pagesOf, visibleSections } from "@/components/layout/Sidebar"
import { useExpenseDialog } from "@/components/gastos/ExpenseDialogProvider"
import { useEmailImportEnabled } from "@/hooks/useEmailImportEnabled"
import { useGastosFiltrados } from "@/hooks/useGastosFiltrados"
import { EXPENSE_FILTERS_EVENT, expensesHref } from "@/lib/expense-filter-state"
import { searchExpenses, searchText } from "@/lib/expense-search"
import { categoryIcon, categoryTile, categoryTone } from "@/lib/expense-icons"
import { formatDate, formatMoney } from "@/lib/utils"
import type { Gasto } from "@/types"

type Option = { id: string; label: string; detail?: string; amount?: string; icon: LucideIcon; tile?: string; tone?: string; run: () => void }

/** Buscador de toda la app: gastos, secciones y acciones, manejable solo con el teclado. */
export function QuickSearch({ onClose, onEdit }: { onClose: () => void; onEdit: (expense: Gasto) => void }) {
  const [query, setQuery] = useState("")
  const [active, setActive] = useState(0)
  const listId = useId()
  const router = useRouter()
  const pathname = usePathname()
  const { openExpense } = useExpenseDialog()
  const emailEnabled = useEmailImportEnabled()
  const { gastos, loading, error } = useGastosFiltrados()

  const goToExpenses = (href: string) => {
    if (pathname !== "/detalle-gastos") return router.push(href)
    // Ya está en el detalle: la página no se vuelve a montar, así que se le avisa del filtro nuevo.
    window.history.replaceState(null, "", href)
    window.dispatchEvent(new Event(EXPENSE_FILTERS_EVENT))
  }

  const needle = searchText(query)
  const matches = (label: string) => searchText(label).split(" ").some(word => word.startsWith(needle)) || searchText(label).includes(needle)
  const found = searchExpenses(gastos, query)
  const actions: Option[] = [
    { id: "new", label: "Nuevo gasto", icon: Plus, run: () => openExpense("normal") },
    { id: "new-recurring", label: "Nuevo gasto recurrente", icon: Repeat, run: () => openExpense("recurrente") },
  ].filter(option => matches(option.label))
  const pages: Option[] = visibleSections(emailEnabled).flatMap(section => section.items)
    // Las vistas de una misma página llevan su nombre delante: "Estadísticas · Análisis".
    .flatMap(item => pagesOf(item).map(page => "pages" in item && item.href ? { ...page, name: `${item.name} · ${page.name}` } : page)).filter(item => matches(item.name))
    .map(item => ({ id: item.href, label: item.name, icon: item.icon, run: () => router.push(item.href) }))
  const expenses: Option[] = found.items.map(expense => ({
    id: `expense-${expense.id}`, label: expense.descripcion, detail: `${expense.categoria?.nombre ?? "Sin categoría"} · ${formatDate(expense.fecha)}`, amount: formatMoney(expense.monto),
    icon: categoryIcon(expense.categoria?.nombre ?? ""), tile: categoryTile(expense.categoria?.nombre), tone: categoryTone(expense.categoria?.nombre), run: () => onEdit(expense),
  }))
  if (found.total > found.items.length) expenses.push({ id: "all", label: `Ver los ${found.total} gastos`, icon: Search, run: () => goToExpenses(expensesHref({ search: query.trim() })) })
  const groups = [{ title: "Gastos", options: expenses }, { title: "Acciones", options: actions }, { title: "Ir a", options: pages }].filter(group => group.options.length > 0)
  const options = groups.flatMap(group => group.options)
  const current = options[Math.min(active, options.length - 1)]

  const choose = (option: Option) => { onClose(); option.run() }
  const onKeyDown = (event: React.KeyboardEvent) => {
    if (event.nativeEvent.isComposing || options.length === 0) return
    if (event.key === "Enter") { event.preventDefault(); choose(current); return }
    const step = event.key === "ArrowDown" ? 1 : event.key === "ArrowUp" ? -1 : 0
    if (!step) return
    event.preventDefault()
    const next = (options.indexOf(current) + step + options.length) % options.length
    setActive(next)
    document.getElementById(`${listId}-${options[next].id}`)?.scrollIntoView({ block: "nearest" })
  }

  return (
    <Dialog open onOpenChange={open => { if (!open) onClose() }}>
      <DialogContent className="top-[calc(0.75rem+env(safe-area-inset-top))] flex max-h-[min(34rem,calc(100dvh-1.5rem-env(safe-area-inset-top)-env(safe-area-inset-bottom)))] translate-y-0 flex-col gap-0 overflow-hidden p-0 sm:top-[12vh] sm:max-w-xl">
        <DialogTitle className="sr-only">Buscar</DialogTitle>
        <DialogDescription className="sr-only">Busca gastos por nombre, categoría, etiqueta o monto, o ve a otra sección.</DialogDescription>
        <div className="flex shrink-0 items-center gap-3 border-b pl-4 pr-14">
          <Search aria-hidden="true" className="size-4 shrink-0 text-muted-foreground" />
          <input autoFocus type="text" role="combobox" aria-expanded={options.length > 0} aria-controls={listId} aria-autocomplete="list" aria-activedescendant={current ? `${listId}-${current.id}` : undefined}
            aria-label="Buscar gastos o secciones" placeholder="Buscar un gasto, monto o sección…" autoComplete="off" enterKeyHint="go" maxLength={200}
            value={query} onChange={event => { setQuery(event.target.value); setActive(0) }} onKeyDown={onKeyDown}
            className="h-16 min-w-0 flex-1 bg-transparent text-base outline-none placeholder:text-muted-foreground" />
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain p-2">
          {query.trim() && loading && <p role="status" className="flex items-center gap-2 px-3 py-2 text-sm text-muted-foreground"><Spinner />Cargando tus gastos…</p>}
          {query.trim() && error && <p role="alert" className="px-3 py-2 text-sm text-destructive">No se pudieron cargar tus gastos.</p>}
          {query.trim() && !loading && !error && found.total === 0 && <p role="status" className="px-3 py-3 text-sm text-muted-foreground">Ningún gasto coincide con “{query.trim()}”.</p>}
          <div id={listId} role="listbox" aria-label="Resultados">
            {groups.map(group => (
              <div key={group.title} role="group" aria-label={group.title} className="pb-1">
                <p aria-hidden="true" className="px-3 pb-1 pt-2 text-xs font-medium text-muted-foreground">{group.title}</p>
                {group.options.map(option => {
                  const selected = option === current
                  return (
                    <div key={option.id} id={`${listId}-${option.id}`} role="option" aria-selected={selected} onClick={() => choose(option)} onPointerMove={() => { if (!selected) setActive(options.indexOf(option)) }}
                      className={`flex min-h-11 cursor-pointer items-center gap-3 rounded-lg px-3 py-1.5 text-sm ${selected ? "bg-accent text-accent-foreground" : ""}`}>
                      <span aria-hidden="true" className={`grid size-8 shrink-0 place-items-center rounded-lg ${option.tile ?? "bg-muted"}`}><option.icon className={`size-4 ${option.tone ?? "text-muted-foreground"}`} /></span>
                      <span className="min-w-0 flex-1"><span className="block truncate font-medium">{option.label}</span>{option.detail && <span className="block truncate text-xs text-muted-foreground">{option.detail}</span>}</span>
                      {option.amount && <span className="shrink-0 font-medium tabular-nums">{option.amount}</span>}
                    </div>
                  )
                })}
              </div>
            ))}
          </div>
        </div>
        <p aria-hidden="true" className="hidden shrink-0 gap-4 border-t px-4 py-2.5 text-xs text-muted-foreground pointer-fine:flex">
          <span><Key>↑</Key> <Key>↓</Key> moverse</span><span><Key>Enter</Key> abrir</span><span className="ml-auto"><Key>N</Key> nuevo gasto, desde cualquier página</span>
        </p>
      </DialogContent>
    </Dialog>
  )
}

function Key({ children }: { children: React.ReactNode }) {
  return <kbd className="rounded border bg-muted px-1.5 py-0.5 font-sans text-[11px]">{children}</kbd>
}
