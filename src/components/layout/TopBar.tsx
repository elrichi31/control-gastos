"use client"

import Link from "next/link"
import { usePathname } from "next/navigation"
import { useSession } from "next-auth/react"
import { NewExpenseButton } from "@/components/gastos/ExpenseDialogProvider"
import { Plus } from "lucide-react"
import { BethaLogo } from "@/components/brand/BethaLogo"
import { navSections, initials } from "@/components/layout/Sidebar"

export function TopBar() {
  const pathname = usePathname()
  const { data: session } = useSession()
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
        <NewExpenseButton id="new-expense-trigger" variant="secondary" size="sm" className="shrink-0 gap-1.5 max-lg:hidden">
          <Plus className="size-4" aria-hidden="true" />
          Nuevo gasto
        </NewExpenseButton>
        {session?.user && (
          <div className="hidden items-center gap-2 rounded-full border border-border bg-card py-1 pl-1 pr-3 sm:flex">
            <span className="grid size-6 place-items-center rounded-full bg-primary/15 text-[10px] font-semibold text-primary">
              {initials(session.user.name)}
            </span>
            <span className="max-w-40 truncate text-[13px] font-medium text-foreground">{session.user.name}</span>
          </div>
        )}
      </div>
    </header>
  )
}
