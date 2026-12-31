"use client"

import { useEffect, useState } from "react"
import { X, Download, Smartphone, Share2, Plus } from "lucide-react"
import { Button } from "@/components/ui/button"

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>
}

const CLOSED_KEY = "pwa-install-prompt-closed"

function Shell({ onClose, title, text, aboveNav, children }: { onClose: () => void; aboveNav: boolean; title: string; text: string; children: React.ReactNode }) {
  return (
    <div role="dialog" aria-label={title} className={`fixed inset-x-3 ${aboveNav ? "bottom-[calc(4.25rem+env(safe-area-inset-bottom))]" : "bottom-[max(0.75rem,env(safe-area-inset-bottom))]"} z-50 animate-in slide-in-from-bottom-5 motion-reduce:animate-none`}>
      <div className="relative rounded-xl border border-border bg-popover p-4 text-popover-foreground shadow-lg">
        <button
          type="button"
          onClick={onClose}
          className="absolute right-2 top-2 flex h-9 w-9 items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-accent hover:text-foreground focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-ring"
          aria-label="Cerrar"
        >
          <X className="h-4 w-4" />
        </button>
        <div className="flex items-start gap-3 pr-8">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-primary/15 text-primary">
            <Smartphone className="h-5 w-5" />
          </div>
          <div className="min-w-0">
            <h3 className="text-sm font-semibold">{title}</h3>
            <p className="mt-0.5 text-xs text-muted-foreground">{text}</p>
          </div>
        </div>
        {children}
      </div>
    </div>
  )
}

const Step = ({ n, children }: { n: number; children: React.ReactNode }) => (
  <li className="flex items-center gap-3 rounded-lg bg-muted px-3 py-2 text-xs">
    <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-primary text-[10px] font-bold text-primary-foreground">{n}</span>
    <span>{children}</span>
  </li>
)

export function PWAInstallPrompt({ aboveNav = false }: { aboveNav?: boolean }) {
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(null)
  const [showPrompt, setShowPrompt] = useState(false)
  const [isIOS, setIsIOS] = useState(false)
  const [showIOSInstructions, setShowIOSInstructions] = useState(false)

  useEffect(() => {
    const installed = window.matchMedia("(display-mode: standalone)").matches || (window.navigator as any).standalone === true
    // Solo celulares: en escritorio el navegador ya ofrece instalar desde la barra de direcciones.
    const isMobile = window.matchMedia("(max-width: 767px)").matches
    if (installed || !isMobile || localStorage.getItem(CLOSED_KEY) === "true") return

    const iOS = /iPad|iPhone|iPod/.test(navigator.userAgent) && !(window as any).MSStream
    setIsIOS(iOS)

    if (iOS) {
      const timer = setTimeout(() => setShowIOSInstructions(true), 5000)
      return () => clearTimeout(timer)
    }

    let timer: ReturnType<typeof setTimeout> | undefined
    const handler = (e: Event) => {
      e.preventDefault()
      setDeferredPrompt(e as BeforeInstallPromptEvent)
      timer = setTimeout(() => setShowPrompt(true), 3000)
    }
    window.addEventListener("beforeinstallprompt", handler)
    return () => {
      window.removeEventListener("beforeinstallprompt", handler)
      clearTimeout(timer)
    }
  }, [])

  const handleInstallClick = async () => {
    if (!deferredPrompt) return
    deferredPrompt.prompt()
    await deferredPrompt.userChoice
    setDeferredPrompt(null)
    setShowPrompt(false)
  }

  const handleClose = () => {
    setShowPrompt(false)
    setShowIOSInstructions(false)
    localStorage.setItem(CLOSED_KEY, "true")
  }

  if (showIOSInstructions && isIOS) {
    return (
      <Shell aboveNav={aboveNav} onClose={handleClose} title="Instalar BethaSpend" text="Añade esta app a tu pantalla de inicio">
        <ol className="mt-3 space-y-2">
          <Step n={1}>Toca <Share2 className="mx-1 inline h-3 w-3" /><strong>Compartir</strong> abajo</Step>
          <Step n={2}>Selecciona <Plus className="mx-1 inline h-3 w-3" /><strong>Añadir a pantalla de inicio</strong></Step>
          <Step n={3}>Toca <strong>Añadir</strong> para confirmar</Step>
        </ol>
        <Button onClick={handleClose} variant="outline" className="mt-3 w-full">Entendido</Button>
      </Shell>
    )
  }

  if (!showPrompt || !deferredPrompt) return null

  return (
    <Shell aboveNav={aboveNav} onClose={handleClose} title="Instalar BethaSpend" text="Instala la app en tu dispositivo y ábrela con un toque">
      <div className="mt-4 flex gap-2">
        <Button onClick={handleClose} variant="outline" className="flex-1">Ahora no</Button>
        <Button onClick={handleInstallClick} className="flex-1"><Download />Instalar</Button>
      </div>
    </Shell>
  )
}
