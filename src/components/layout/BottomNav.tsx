"use client"

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { Calculator, Home, Menu, Plus, Receipt, type LucideIcon } from 'lucide-react'
import { NewExpenseButton } from '@/components/gastos/ExpenseDialogProvider'
import { cn } from '@/lib/utils'

const item = 'flex min-h-14 min-w-0 flex-col items-center justify-center gap-1 text-xs transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring'

/** Navegación al alcance del pulgar; en escritorio la reemplaza la barra lateral. */
export function BottomNav({ onMenuClick, isMenuOpen }: { onMenuClick: () => void; isMenuOpen: boolean }) {
  const pathname = usePathname()
  const isCurrent = (href: string) => pathname === href || Boolean(pathname?.startsWith(href + '/'))
  const link = (name: string, href: string, Icon: LucideIcon) => (
    <Link href={href} aria-current={isCurrent(href) ? 'page' : undefined} className={cn(item, isCurrent(href) ? 'font-semibold text-primary' : 'text-muted-foreground')}>
      <Icon aria-hidden="true" className="size-5" />{name}
    </Link>
  )
  const inMenu = !['/dashboard', '/detalle-gastos', '/presupuesto'].some(isCurrent)
  return (
    <nav aria-label="Navegación inferior" className="fixed inset-x-0 bottom-0 z-30 border-t border-border bg-background/95 pb-[env(safe-area-inset-bottom)] backdrop-blur lg:hidden">
      <div className="mx-auto grid max-w-lg grid-cols-5">
        {link('Resumen', '/dashboard', Home)}
        {link('Gastos', '/detalle-gastos', Receipt)}
        <div className="grid place-items-center">
          <NewExpenseButton id="new-expense-trigger-mobile" size="icon" aria-label="Nuevo gasto" className="size-12 rounded-full shadow-md [&_svg]:size-6"><Plus aria-hidden="true" /></NewExpenseButton>
        </div>
        {link('Presupuesto', '/presupuesto', Calculator)}
        <button type="button" id="mobile-menu-trigger" onClick={onMenuClick} aria-label="Más opciones" aria-haspopup="dialog" aria-expanded={isMenuOpen} aria-controls={isMenuOpen ? 'mobile-navigation' : undefined} className={cn(item, inMenu ? 'font-semibold text-primary' : 'text-muted-foreground')}>
          <Menu aria-hidden="true" className="size-5" />Más
        </button>
      </div>
    </nav>
  )
}
