"use client"

import { useEffect, useRef, useState } from "react"
import { MoreHorizontal, MoreVertical, type LucideIcon } from "lucide-react"
import { cn } from "@/lib/utils"

export interface ActionMenuItem {
  label: string
  icon?: LucideIcon
  onSelect: () => void
  destructive?: boolean
  disabled?: boolean
}

/**
 * Menú de acciones (⋯). Se cierra al elegir, con Escape, al hacer clic fuera o al hacer scroll.
 * Usa posición fija para no quedar recortado por tablas con overflow.
 */
export function ActionMenu({ label, items, vertical = false, disabled, className }: {
  label: string
  items: ActionMenuItem[]
  vertical?: boolean
  disabled?: boolean
  className?: string
}) {
  const [pos, setPos] = useState<{ right: number; top?: number; bottom?: number } | null>(null)
  const root = useRef<HTMLDivElement>(null)
  const open = pos !== null
  const Icon = vertical ? MoreVertical : MoreHorizontal

  useEffect(() => {
    if (!open) return
    const close = () => setPos(null)
    const onPointer = (e: PointerEvent) => { if (!root.current?.contains(e.target as Node)) close() }
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") { close(); root.current?.querySelector("button")?.focus() } }
    document.addEventListener("pointerdown", onPointer)
    document.addEventListener("keydown", onKey)
    window.addEventListener("scroll", close, true)
    window.addEventListener("resize", close)
    return () => {
      document.removeEventListener("pointerdown", onPointer)
      document.removeEventListener("keydown", onKey)
      window.removeEventListener("scroll", close, true)
      window.removeEventListener("resize", close)
    }
  }, [open])

  // Al abrir, el foco entra al menú; las flechas lo recorren.
  useEffect(() => { if (open) root.current?.querySelector<HTMLElement>('[role="menuitem"]:not(:disabled)')?.focus({ preventScroll: true }) }, [open])
  const onArrows = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (e.key === "Tab") return setPos(null)
    const options = [...e.currentTarget.querySelectorAll<HTMLElement>('[role="menuitem"]:not(:disabled)')]
    const current = options.indexOf(document.activeElement as HTMLElement)
    const next = e.key === "ArrowDown" ? current + 1 : e.key === "ArrowUp" ? current - 1 : e.key === "Home" ? 0 : e.key === "End" ? options.length - 1 : null
    if (next === null || options.length === 0) return
    e.preventDefault()
    options[(next + options.length) % options.length].focus()
  }

  const toggle = (e: React.MouseEvent<HTMLButtonElement>) => {
    if (open) return setPos(null)
    const rect = e.currentTarget.getBoundingClientRect()
    const right = window.innerWidth - rect.right
    const needed = items.length * 38 + 12
    setPos(rect.bottom + needed > window.innerHeight ? { right, bottom: window.innerHeight - rect.top + 4 } : { right, top: rect.bottom + 4 })
  }

  return (
    <div ref={root} className={cn("relative inline-flex", className)}>
      <button type="button" aria-label={label} aria-haspopup="menu" aria-expanded={open} disabled={disabled} onClick={toggle}
        className="grid h-10 w-10 place-items-center rounded-lg text-muted-foreground transition-colors hover:bg-accent hover:text-foreground focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-ring disabled:pointer-events-none disabled:opacity-50 sm:h-9 sm:w-9">
        <Icon aria-hidden="true" className="h-4 w-4" />
      </button>
      {open && (
        <div role="menu" aria-label={label} onKeyDown={onArrows} style={{ position: "fixed", ...pos }} className="z-50 min-w-40 rounded-lg border border-border bg-popover p-1 text-sm text-popover-foreground shadow-lg animate-in fade-in-0 zoom-in-95 motion-reduce:animate-none">
          {items.map(item => (
            <button key={item.label} type="button" role="menuitem" disabled={item.disabled}
              onClick={() => { setPos(null); item.onSelect() }}
              className={cn("flex min-h-10 w-full items-center gap-2 rounded-md px-2.5 py-2 text-left transition-colors hover:bg-accent focus-visible:bg-accent focus-visible:outline-hidden disabled:opacity-50 sm:min-h-9", item.destructive && "text-destructive")}>
              {item.icon && <item.icon aria-hidden="true" className="h-3.5 w-3.5" />}{item.label}
            </button>
          ))}
        </div>
      )}
    </div>
  )
}
