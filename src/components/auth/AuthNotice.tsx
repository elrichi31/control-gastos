import type { ReactNode } from "react"
import { cn } from "@/lib/utils"

/** Aviso de los formularios de acceso: error o confirmación. */
export function AuthNotice({ tone = "success", children }: { tone?: "error" | "success"; children: ReactNode }) {
  return <div role={tone === "error" ? "alert" : "status"} className={cn("rounded-lg border p-3 text-sm", tone === "error" ? "border-destructive/30 bg-destructive/10 text-destructive" : "border-primary/20 bg-primary/10 text-foreground")}>{children}</div>
}
