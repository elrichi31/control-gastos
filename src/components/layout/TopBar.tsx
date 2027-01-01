"use client"

import Link from "next/link"
import { usePathname } from "next/navigation"
import { NewExpenseButton } from "@/components/gastos/ExpenseDialogProvider"
import { Button } from "@/components/ui/button"
import { PanelLeft, Plus, Search } from "lucide-react"
import { BethaLogo } from "@/components/brand/BethaLogo"
import { isOnPath, navSections, pagesOf } from "@/components/layout/Sidebar"

interface TopBarProps { onSearch?: () => void; isCollapsed?: boolean; onToggleCollapse?: () => void }

export function TopBar({ onSearch, isCollapsed = false, onToggleCollapse }: TopBarProps = {}) {
  const pathname = usePathname()
  const section = navSections.find(s => s.items.some(i => pagesOf(i).some(p => isOnPath(pathname, p.href))))
  const item = section?.items.find(i => pagesOf(i).some(p => isOnPath(pathname, p.href)))
  // "Gastos / Recurrentes", pero "General / Estadísticas": sus vistas ya se ven en las pestañas de la página.
  const inGroup = item && "pages" in item && !item.href
  const parent = inGroup ? item.name : section?.title
  const current = inGroup ? item.pages.find(p => isOnPath(pathname, p.href)) : item

  return (
    <header className="sticky top-0 z-30 flex h-[calc(3.5rem+env(safe-area-inset-top))] items-center pt-[env(safe-area-inset-top)] gap-3 border-b border-border bg-background/85 px-4 backdrop-blur sm:px-6">
      <div className="flex min-w-0 flex-1 items-center gap-2">
        {/* En móvil el título de la página ya está justo debajo y la barra inferior marca la sección. */}
        <Link href="/dashboard" aria-label="BethaSpend, ir al resumen" className="rounded-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring lg:hidden"><BethaLogo size={16} /></Link>
        {onToggleCollapse && <Button type="button" variant="ghost" size="icon" onClick={onToggleCollapse} aria-label={isCollapsed ? "Expandir menú" : "Colapsar menú"} title={isCollapsed ? "Expandir menú" : "Colapsar menú"} className="-ml-2 text-muted-foreground max-lg:hidden"><PanelLeft aria-hidden="true" /></Button>}
        <nav aria-label="Ruta" className="hidden min-w-0 items-center gap-1.5 text-[13px] lg:flex">
          <span className="hidden text-muted-foreground sm:inline">{parent ?? "General"}</span>
          <span aria-hidden="true" className="hidden text-muted-foreground/50 sm:inline">/</span>
          <span aria-current="page" className="truncate font-medium text-foreground">{current?.name ?? "BethaSpend"}</span>
        </nav>

      </div>

      <div className="ml-auto flex shrink-0 items-center gap-2">
        {onSearch && <Button type="button" variant="ghost" size="icon" onClick={onSearch} aria-label="Buscar" aria-haspopup="dialog" className="lg:hidden"><Search aria-hidden="true" /></Button>}
        <NewExpenseButton id="new-expense-trigger" title="Nuevo gasto (N)" aria-keyshortcuts="N" size="sm" className="shrink-0 gap-1.5 max-lg:hidden">
          <Plus className="size-4" aria-hidden="true" />
          Nuevo gasto
        </NewExpenseButton>
      </div>
    </header>
  )
}
