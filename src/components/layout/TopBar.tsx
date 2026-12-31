"use client"

import Link from "next/link"
import { usePathname } from "next/navigation"
import { NewExpenseButton } from "@/components/gastos/ExpenseDialogProvider"
import { Button } from "@/components/ui/button"
import { Plus, Search } from "lucide-react"
import { BethaLogo } from "@/components/brand/BethaLogo"
import { navSections } from "@/components/layout/Sidebar"

export function TopBar({ onSearch }: { onSearch?: () => void } = {}) {
  const pathname = usePathname()
  const isCurrent = (href: string) => pathname === href || pathname?.startsWith(href + "/")
  const section = navSections.find(s => s.items.some(i => isCurrent(i.href)))
  const current = section?.items.find(i => isCurrent(i.href))

  return (
    <header className="sticky top-0 z-30 flex h-[calc(3.5rem+env(safe-area-inset-top))] items-center pt-[env(safe-area-inset-top)] gap-3 border-b border-border bg-background/85 px-4 backdrop-blur sm:px-6">
      <div className="flex min-w-0 flex-1 items-center gap-2">
        {/* En móvil el título de la página ya está justo debajo y la barra inferior marca la sección. */}
        <Link href="/dashboard" aria-label="BethaSpend, ir al resumen" className="rounded-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring lg:hidden"><BethaLogo size={16} /></Link>
        <nav aria-label="Ruta" className="hidden min-w-0 items-center gap-1.5 text-[13px] lg:flex">
          <span className="hidden text-muted-foreground sm:inline">{section?.title ?? "General"}</span>
          <span aria-hidden="true" className="hidden text-muted-foreground/50 sm:inline">/</span>
          <span aria-current="page" className="truncate font-medium text-foreground">{current?.name ?? "BethaSpend"}</span>
        </nav>

      </div>

      <div className="ml-auto flex shrink-0 items-center gap-2">
        {onSearch && <>
          <button type="button" onClick={onSearch} aria-haspopup="dialog" aria-keyshortcuts="Control+K Meta+K" className="flex h-9 w-56 items-center gap-2 rounded-lg border border-input bg-card px-3 text-[13px] text-muted-foreground shadow-xs transition-colors hover:border-muted-foreground/50 hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring max-lg:hidden">
            <Search aria-hidden="true" className="size-4" />Buscar<kbd aria-hidden="true" className="ml-auto rounded border bg-muted px-1.5 font-sans text-[11px]">Ctrl K</kbd>
          </button>
          <Button type="button" variant="ghost" size="icon" onClick={onSearch} aria-label="Buscar" aria-haspopup="dialog" className="lg:hidden"><Search aria-hidden="true" /></Button>
        </>}
        <NewExpenseButton id="new-expense-trigger" title="Nuevo gasto (N)" aria-keyshortcuts="N" size="sm" className="shrink-0 gap-1.5 max-lg:hidden">
          <Plus className="size-4" aria-hidden="true" />
          Nuevo gasto
        </NewExpenseButton>
      </div>
    </header>
  )
}
