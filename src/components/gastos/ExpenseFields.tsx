"use client"

import { useEffect, useState } from "react"
import { Plus } from "lucide-react"
import type { LucideIcon } from "lucide-react"
import { Label } from "@/components/ui/label"
import { CatalogNameDialog } from "@/components/categorias/CatalogNameDialog"
import type { CatalogKind } from "@/lib/catalog"
import { HorizontalScroll } from "@/components/ui/horizontal-scroll"

/** Fecha local "YYYY-MM-DD", con un desfase en días respecto de hoy. */
export const localIso = (offset = 0) => new Date(Date.now() + offset * 86400000 - new Date().getTimezoneOffset() * 60000).toISOString().split("T")[0]
export const pill = (active: boolean) => `inline-flex shrink-0 whitespace-nowrap min-h-10 sm:min-h-9 items-center gap-1.5 rounded-full border px-3.5 text-[13px] transition-[color,background-color,border-color,scale] duration-150 ease-out active:scale-[0.97] motion-reduce:active:scale-100 focus-visible:outline-2 focus-visible:outline-ring ${active ? 'border-primary bg-primary/10 font-medium text-foreground ring-1 ring-inset ring-primary' : 'border-input bg-card text-muted-foreground hover:border-muted-foreground/50 hover:bg-accent hover:text-foreground'}`

/** "Hoy" y "Ayer": casi todos los gastos son de uno de esos dos días. */
export function DateShortcuts({ value, onChange }: { value: string; onChange: (value: string) => void }) {
  return <div className="flex gap-1.5">
    {[["Hoy", localIso()], ["Ayer", localIso(-1)]].map(([label, date]) => <button key={label} type="button" aria-pressed={value === date} onClick={() => onChange(date)} className={`min-h-9 flex-1 rounded-lg border px-2 text-xs transition-colors focus-visible:outline-2 focus-visible:outline-ring sm:min-h-7 ${value === date ? 'border-primary bg-primary/10 font-medium text-foreground' : 'border-input text-muted-foreground hover:bg-accent hover:text-foreground'}`}>{label}</button>)}
  </div>
}

/** Etiqueta de campo; sirve como <label> o como título de un grupo. */
export function FieldLabel({ htmlFor, id, children }: { htmlFor?: string; id?: string; children: React.ReactNode }) {
  const className = "text-sm font-medium"
  return htmlFor ? <Label htmlFor={htmlFor} className={className}>{children}</Label> : <p id={id} className={className}>{children}</p>
}

/** Título de un grupo de chips del catálogo, con un acceso para crear una opción propia y dejarla elegida. */
export function CatalogLabel({ id, kind, onCreated, children }: { id: string; kind: CatalogKind; onCreated: (value: string) => void; children: React.ReactNode }) {
  const [creating, setCreating] = useState(false)
  return <div className="flex items-center justify-between gap-3">
    <FieldLabel id={id}>{children}</FieldLabel>
    <button type="button" aria-haspopup="dialog" aria-label={kind === "categoria" ? "Crear categoría" : "Crear método de pago"} onClick={() => setCreating(true)} className="-my-3 -mr-2 inline-flex min-h-11 items-center gap-1 rounded-lg px-2 text-[13px] font-medium text-primary hover:underline focus-visible:outline-2 focus-visible:outline-ring sm:min-h-9">
      <Plus aria-hidden="true" className="size-3.5" />{kind === "categoria" ? "Nueva" : "Nuevo"}
    </button>
    {creating && <CatalogNameDialog kind={kind} onClose={() => setCreating(false)} onSaved={item => onCreated(String(item.id))} />}
  </div>
}

/** Selección única como chips: todas las opciones a la vista, un clic en vez de abrir un menú. */
export function ChipGroup({ id, labelledBy, value, onChange, options, invalid, describedBy }: {
  id: string
  labelledBy: string
  value: string
  onChange: (value: string) => void
  options: { value: string; label: string; icon?: LucideIcon; tone?: string }[]
  invalid: boolean
  describedBy?: string
}) {
  // En una sola fila, la opción elegida o sugerida puede quedar fuera de la vista.
  useEffect(() => {
    const row = document.getElementById(id), chip = row?.querySelector<HTMLElement>('[aria-checked="true"]')
    if (!row || !chip || row.scrollWidth <= row.clientWidth) return
    const offset = chip.getBoundingClientRect().left - row.getBoundingClientRect().left
    if (offset < 0 || offset + chip.offsetWidth > row.clientWidth) row.scrollTo({ left: row.scrollLeft + offset - 16 })
  }, [id, value])

  return (
    <HorizontalScroll id={id} role="radiogroup" tabIndex={-1} aria-labelledby={labelledBy} aria-invalid={invalid} aria-describedby={describedBy}
      onKeyDown={event => {
        if (!['ArrowRight', 'ArrowDown', 'ArrowLeft', 'ArrowUp', 'Home', 'End'].includes(event.key) || options.length === 0) return
        event.preventDefault()
        const current = options.findIndex(option => option.value === value)
        const next = event.key === 'Home' ? 0 : event.key === 'End' ? options.length - 1
          : (Math.max(0, current) + (event.key === 'ArrowLeft' || event.key === 'ArrowUp' ? -1 : 1) + options.length) % options.length
        onChange(options[next].value)
        event.currentTarget.querySelectorAll<HTMLButtonElement>('[role="radio"]')[next]?.focus()
      }}
      className={`-mx-1 flex flex-nowrap gap-2 sm:flex-wrap rounded-lg px-1 py-1 outline-none [scrollbar-width:none] [&::-webkit-scrollbar]:hidden ${invalid ? 'ring-1 ring-destructive ring-offset-4 ring-offset-card' : ''}`}>
      {options.map(option => {
        const active = option.value === value
        return (
          <button key={option.value} type="button" role="radio" aria-checked={active} tabIndex={active || (!value && option === options[0]) ? 0 : -1} onClick={() => onChange(option.value)} className={pill(active)}>
            {option.icon && <option.icon aria-hidden="true" className={`size-3.5 ${option.tone ?? ''}`} />}
            {option.label}
          </button>
        )
      })}
    </HorizontalScroll>
  )
}
