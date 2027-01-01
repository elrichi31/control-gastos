"use client"

import type React from "react"
import { Suspense, useEffect, useState } from "react"
import { ExpenseDialogProvider } from "@/components/gastos/ExpenseDialogProvider"
import { ExpenseDialogHost } from "@/components/gastos/ExpenseDialogHost"
import { usePathname } from "next/navigation"
import { Sidebar } from "@/components/layout/Sidebar"
import { TopBar } from "@/components/layout/TopBar"
import { QuickSearchHost } from "@/components/layout/QuickSearchHost"
import { BottomNav } from "@/components/layout/BottomNav"
import { OfflineNotice } from "@/components/layout/OfflineNotice"
import { flushPendingDeletes } from "@/lib/pending-deletes"
import { PageTitle } from "@/components/layout/PageTitle"
import dynamic from "next/dynamic"
import { MobileRedirect } from "@/components/layout/MobileRedirect"
import { useSidebar } from "@/hooks/useSidebar"
import { cn } from "@/lib/utils"


const Toaster = dynamic(() => import("@/components/ui/sonner").then(m => m.Toaster), { ssr: false })
const PWAInstallPrompt = dynamic(() => import("./PWAInstallPrompt").then(m => m.PWAInstallPrompt), { ssr: false })

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname()
  const [searchOpen, setSearchOpen] = useState(false)
  const { isOpen, toggle, close, isMobile, isCollapsed, toggleCollapse } = useSidebar()

  // Rutas que no necesitan el layout principal (sin sidebar)
  const isAuthRoute = pathname?.startsWith('/auth')
  const isLandingPage = pathname === '/'
  const isPublicRoute = isAuthRoute || isLandingPage

  // En móvil el sistema puede cerrar la app en segundo plano: lo borrado se confirma al ocultarla.
  useEffect(() => {
    const flush = () => { if (document.visibilityState === 'hidden') void flushPendingDeletes(true) }
    const leave = () => void flushPendingDeletes(true)
    document.addEventListener('visibilitychange', flush)
    window.addEventListener('pagehide', leave)
    return () => { document.removeEventListener('visibilitychange', flush); window.removeEventListener('pagehide', leave) }
  }, [])

  // Ancho del panel flotante más su separación a cada lado.
  const getMainMargin = () => {
    if (isMobile) return "ml-0"
    if (isCollapsed) return "lg:ml-[5.5rem]"
    return "lg:ml-[16.5rem]"
  }

  return <>
    <PageTitle />
    
    {isPublicRoute ? (
      // Layout simple para landing y páginas de autenticación
      <main className="min-h-screen">{children}</main>
    ) : (
      // Layout principal con sidebar
      <ExpenseDialogProvider>
      <a href="#contenido" className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[60] focus:rounded-lg focus:bg-primary focus:px-4 focus:py-2.5 focus:text-sm focus:font-medium focus:text-primary-foreground">Saltar al contenido</a>
      <div className="flex min-h-screen">
        <Sidebar
          isOpen={isOpen}
          onClose={close}
          isMobile={isMobile}
          isCollapsed={isCollapsed}
          onSearch={() => setSearchOpen(true)}
        />

        <div className={cn("min-w-0 flex-1 pb-[calc(3.5rem+env(safe-area-inset-bottom))] transition-all lg:pb-0 duration-300 ease-in-out motion-reduce:transition-none", getMainMargin())}>
          <TopBar onSearch={() => setSearchOpen(true)} isCollapsed={isCollapsed} onToggleCollapse={toggleCollapse} />
          <OfflineNotice />
          <main id="contenido" tabIndex={-1} className="bg-background outline-none lg:min-h-[calc(100dvh-3.5rem)]">{children}</main>
        </div>
        <BottomNav onMenuClick={toggle} isMenuOpen={isOpen} />
      </div>
      <Suspense fallback={null}><ExpenseDialogHost /></Suspense>
      <QuickSearchHost open={searchOpen} onOpenChange={setSearchOpen} />
      </ExpenseDialogProvider>
    )}

    <Toaster position="top-center" richColors mobileOffset={{ top: "calc(1rem + env(safe-area-inset-top, 0px))" }} />
    <PWAInstallPrompt aboveNav={!isPublicRoute} />
    <MobileRedirect />
  </>
}
