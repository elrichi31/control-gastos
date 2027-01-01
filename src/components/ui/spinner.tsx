import { LoaderCircle } from "lucide-react"
import { cn } from "@/lib/utils"

/** Único indicador giratorio de la app. Es decorativo: el texto de al lado dice qué está pasando. */
export function Spinner({ className }: { className?: string }) {
  return <LoaderCircle aria-hidden="true" data-spinner="" className={cn("size-4 shrink-0 animate-spin motion-reduce:animate-none", className)} />
}

/** Aviso mientras se descarga una ventana (next/dynamic): el mismo sitio y aspecto en toda la app. */
export function OpeningNotice({ children = "Abriendo…" }: { children?: React.ReactNode }) {
  return (
    <div role="status" className="fixed inset-x-0 top-20 z-50 mx-auto flex w-fit max-w-[calc(100vw-2rem)] items-center gap-2 rounded-lg border bg-popover px-4 py-3 text-sm text-popover-foreground shadow-lg">
      <Spinner />{children}
    </div>
  )
}
