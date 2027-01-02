"use client"

import { useEffect, useRef, useState } from "react"
import dynamic from "next/dynamic"
import { useSession, signOut } from "next-auth/react"
import { useTheme } from "next-themes"
import Link from "next/link"
import { ChevronsUpDown, CircleUser, LogOut, Moon, Sun } from "lucide-react"
import { flushPendingDeletes } from "@/lib/pending-deletes"
import { clearPrivateCaches } from "@/lib/pwa/cache-policy"
import { Spinner } from "@/components/ui/spinner"
import { cn } from "@/lib/utils"
const CronStatus = dynamic(() => import("@/components/layout/CronStatus").then(m => m.CronStatus), { ssr: false })

function initials(name?: string | null) {
	return (name ?? "?").split(/\s+/).filter(Boolean).slice(0, 2).map(w => w[0]!.toUpperCase()).join("")
}

const option = "flex min-h-11 w-full items-center gap-3 rounded-lg px-2.5 text-left text-sm transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring lg:min-h-9"

/** Perfil al pie del menú: abre el estado de las automatizaciones, el tema y cerrar sesión. */
export function AccountMenu({ collapsed, onNavigate }: { collapsed: boolean; onNavigate?: () => void }) {
	const { data: session } = useSession()
	const { resolvedTheme, setTheme } = useTheme()
	const [open, setOpen] = useState(false)
	const [leaving, setLeaving] = useState(false)
	const root = useRef<HTMLDivElement>(null)
	const isDark = resolvedTheme === "dark"

	useEffect(() => {
		if (!open) return
		const onPointer = (e: PointerEvent) => { if (!root.current?.contains(e.target as Node)) setOpen(false) }
		const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") { setOpen(false); root.current?.querySelector("button")?.focus() } }
		document.addEventListener("pointerdown", onPointer)
		document.addEventListener("keydown", onKey)
		return () => { document.removeEventListener("pointerdown", onPointer); document.removeEventListener("keydown", onKey) }
	}, [open])

	const handleLogout = async () => {
		if (leaving) return
		setLeaving(true)
		try {
			await flushPendingDeletes()
			await clearPrivateCaches()
			await signOut({ callbackUrl: "/auth/login", redirect: true })
		} catch { setLeaving(false) }
	}

	return (
		<div ref={root} className="relative" onBlur={e => { if (e.relatedTarget && !e.currentTarget.contains(e.relatedTarget)) setOpen(false) }}>
			<button type="button" aria-label={`Tu cuenta: ${session?.user?.name ?? "sin nombre"}`} aria-expanded={open} aria-controls={open ? "menu-cuenta" : undefined} onClick={() => setOpen(!open)}
				className={cn("flex w-full items-center gap-3 rounded-lg p-2 text-left transition-colors hover:bg-sidebar-accent/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring", collapsed && "justify-center px-0")}>
				<span aria-hidden="true" className="grid size-8 shrink-0 place-items-center rounded-full bg-primary/15 text-xs font-semibold text-primary">{initials(session?.user?.name)}</span>
				{!collapsed && <>
					<span className="min-w-0 flex-1 leading-tight">
						<span className="block truncate text-sm font-medium text-foreground">{session?.user?.name ?? "—"}</span>
						<span className="block truncate text-xs text-sidebar-muted">{session?.user?.email}</span>
					</span>
					<ChevronsUpDown aria-hidden="true" className="size-4 shrink-0 text-sidebar-muted" />
				</>}
			</button>
			{open && (
				<div id="menu-cuenta" role="group" aria-label="Tu cuenta" className={cn("absolute bottom-full left-0 z-10 mb-2 rounded-xl border border-border bg-popover p-1.5 text-popover-foreground shadow-lg", collapsed ? "w-64" : "w-full min-w-64")}>
					<div className="pt-1.5"><CronStatus /></div>
					<Link href="/cuenta" onClick={() => { setOpen(false); onNavigate?.() }} className={cn(option, "hover:bg-accent")}><CircleUser aria-hidden="true" className="size-4" />Mi cuenta</Link>
					<button type="button" onClick={() => setTheme(isDark ? "light" : "dark")} className={cn(option, "hover:bg-accent")}>
						{isDark ? <Sun aria-hidden="true" className="size-4" /> : <Moon aria-hidden="true" className="size-4" />}{isDark ? "Modo claro" : "Modo oscuro"}
					</button>
					<button type="button" disabled={leaving} aria-busy={leaving || undefined} onClick={handleLogout} className={cn(option, "text-destructive hover:bg-destructive/10")}>
						{leaving ? <Spinner /> : <LogOut aria-hidden="true" className="size-4" />}{leaving ? "Cerrando sesión…" : "Cerrar sesión"}
					</button>
				</div>
			)}
		</div>
	)
}
