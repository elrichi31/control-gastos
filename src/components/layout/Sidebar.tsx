"use client"

import { Suspense, useEffect, useState } from "react"
import Link from "next/link"
import { usePathname, useSearchParams } from "next/navigation"
import { Home, Calculator, BarChart3, ChevronDown, Receipt, Repeat, CircleUser, Plug, Mail, Search, Tags, TrendingUp, X, type LucideIcon } from "lucide-react"
import { BethaLogo } from "@/components/brand/BethaLogo"
import { BethaMark } from "@/components/brand/BethaMark"
import { AccountMenu } from "@/components/layout/AccountMenu"
import { useEmailImportEnabled } from "@/hooks/useEmailImportEnabled"
import { cn } from "@/lib/utils"
import dynamic from "next/dynamic"
const MobileDrawer = dynamic(() => import("./MobileDrawer").then(m => m.MobileDrawer), { ssr: false })

export type NavPage = { name: string; href: string; icon: LucideIcon }
/** `href` solo si el grupo entero es una página con vistas; sus hijas comparten esa ruta. */
type NavGroup = { name: string; icon: LucideIcon; href?: string; defaultOpen?: boolean; pages: NavPage[] }

export const navSections: { title: string; items: (NavPage | NavGroup)[] }[] = [
	{
		title: "General",
		items: [
			{ name: "Resumen", href: "/dashboard", icon: Home },
			{
				name: "Estadísticas", href: "/estadisticas", icon: BarChart3,
				pages: [
					{ name: "Análisis", href: "/estadisticas", icon: BarChart3 },
					{ name: "Proyecciones", href: "/estadisticas?vista=proyecciones", icon: TrendingUp },
				],
			},
		],
	},
	{
		title: "Dinero",
		items: [
			{
				name: "Gastos", icon: Receipt, defaultOpen: true,
				pages: [
					{ name: "Detalle de gastos", href: "/detalle-gastos", icon: Receipt },
					{ name: "Recurrentes", href: "/gastos-recurrentes", icon: Repeat },
					{ name: "Desde correo", href: "/gastos-correo", icon: Mail },
				],
			},
			{ name: "Presupuesto", href: "/presupuesto", icon: Calculator },
			{ name: "Categorías y pagos", href: "/categorias", icon: Tags },
		],
	},
	{
		title: "Cuenta",
		items: [{ name: "Mi cuenta", href: "/cuenta", icon: CircleUser }, { name: "Conexiones MCP", href: "/conexiones", icon: Plug }],
	},
]

/** La importación de correo solo existe para la cuenta que la tiene configurada. */
export function visibleSections(emailEnabled: boolean) {
	if (emailEnabled) return navSections
	return navSections.map(section => ({ ...section, items: section.items.map(item => "pages" in item ? { ...item, pages: item.pages.filter(page => page.href !== "/gastos-correo") } : item) }))
}

export const pagesOf = (item: NavPage | NavGroup): NavPage[] => "pages" in item ? item.pages : [item]

export function isOnPath(pathname: string | null, href: string) {
	const path = href.split("?")[0]
	return pathname === path || Boolean(pathname?.startsWith(path + "/"))
}

/** Aparte y con Suspense: leer la URL en el menú impediría prerenderizar las páginas. */
function ViewParam({ onChange }: { onChange: (view: string | null) => void }) {
	const view = useSearchParams().get("vista")
	useEffect(() => onChange(view), [view, onChange])
	return null
}

interface SidebarProps {
	isOpen: boolean
	onClose: () => void
	isMobile: boolean
	isCollapsed: boolean
	onSearch: () => void
}

const focusRing = "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring"

export function Sidebar({ isOpen, onClose, isMobile, isCollapsed, onSearch }: SidebarProps) {
	const pathname = usePathname()
	const sections = visibleSections(useEmailImportEnabled())
	const [view, setView] = useState<string | null>(null)
	const [openGroups, setOpenGroups] = useState<Record<string, boolean>>({})
	// En móvil el drawer siempre va expandido.
	const collapsed = !isMobile && isCollapsed
	const row = cn(
		"flex w-full items-center gap-3 rounded-lg px-2.5 text-left text-sm transition-colors", focusRing,
		isMobile ? "h-11" : "h-9",
		collapsed && "justify-center px-0",
	)
	const idle = "text-sidebar-muted hover:bg-sidebar-accent/60 hover:text-foreground"

	const isActive = (page: NavPage) => isOnPath(pathname, page.href) && new URLSearchParams(page.href.split("?")[1]).get("vista") === view
	const activeGroup = navSections.flatMap(s => s.items).find(item => "pages" in item && item.pages.some(p => isOnPath(pathname, p.href)))?.name

	// Al llegar a una página de un grupo, el grupo se abre aunque antes se hubiera cerrado.
	useEffect(() => { if (activeGroup) setOpenGroups(groups => ({ ...groups, [activeGroup]: true })) }, [activeGroup])

	const pageLink = (page: NavPage, nested = false) => {
		const active = isActive(page)
		return (
			<Link
				key={page.href}
				href={page.href}
				onClick={isMobile ? onClose : undefined}
				title={collapsed ? page.name : undefined}
				aria-label={page.name}
				aria-current={active ? "page" : undefined}
				className={cn(row, active ? "bg-sidebar-accent font-medium text-foreground" : idle)}
			>
				{!nested && <page.icon aria-hidden="true" className="size-[18px] shrink-0" />}
				{!collapsed && <span className="truncate">{page.name}</span>}
			</Link>
		)
	}

	const content = (
		<>
			<Suspense fallback={null}><ViewParam onChange={setView} /></Suspense>
			<div className={cn("flex items-center gap-2 px-5 pb-3 pt-5", collapsed && "justify-center px-0")}>
				{collapsed ? (
					<BethaMark size={28} className="shrink-0 text-primary" />
				) : (
					<div className="min-w-0 flex-1"><BethaLogo size={18} /></div>
				)}
				{isMobile && (
					<button onClick={onClose} aria-label="Cerrar menú" className={cn("-my-2 grid size-11 shrink-0 place-items-center rounded-lg", idle, focusRing)}>
						<X className="size-4" />
					</button>
				)}
			</div>

			<div className="px-2.5 pb-1">
				<button type="button" onClick={() => { if (isMobile) onClose(); onSearch() }} title={collapsed ? "Buscar (Ctrl K)" : undefined} aria-label="Buscar" aria-haspopup="dialog" aria-keyshortcuts="Control+K Meta+K" className={cn(row, idle)}>
					<Search aria-hidden="true" className="size-[18px] shrink-0" />
					{!collapsed && <>Buscar{!isMobile && <kbd aria-hidden="true" className="ml-auto font-sans text-xs">Ctrl K</kbd>}</>}
				</button>
			</div>

			<nav aria-label="Navegación principal" className="min-h-0 flex-1 overflow-y-auto px-2.5 pb-3">
				{sections.map((section, i) => (
					<div key={section.title} className={cn("space-y-0.5", collapsed && i > 0 && "mt-2 border-t border-sidebar-border pt-2")}>
						{!collapsed && <p className="px-2.5 pb-1 pt-4 text-[11px] font-medium uppercase tracking-wider text-sidebar-muted">{section.title}</p>}
						{section.items.map(item => {
							if (!("pages" in item)) return pageLink(item)
							// Colapsado no hay sitio para desplegar: cada página va con su icono.
							if (collapsed) return item.pages.map(page => pageLink(page))
							const inGroup = item.name === activeGroup
							const open = openGroups[item.name] ?? (item.defaultOpen || inGroup)
							const id = `menu-${item.name.toLowerCase().normalize("NFD").replace(/[^a-z]/g, "")}`
							return (
								<div key={item.name}>
									<button type="button" aria-expanded={open} aria-controls={id} onClick={() => setOpenGroups(groups => ({ ...groups, [item.name]: !open }))} className={cn(row, inGroup ? "font-medium text-foreground hover:bg-sidebar-accent/60" : idle)}>
										<item.icon aria-hidden="true" className="size-[18px] shrink-0" />
										<span className="truncate">{item.name}</span>
										<ChevronDown aria-hidden="true" className={cn("ml-auto size-4 shrink-0 text-sidebar-muted transition-transform motion-reduce:transition-none", open && "rotate-180")} />
									</button>
									<div id={id} hidden={!open} className="ml-[18px] mt-0.5 space-y-0.5 border-l border-sidebar-border pl-2.5">
										{item.pages.map(page => pageLink(page, true))}
									</div>
								</div>
							)
						})}
					</div>
				))}
			</nav>

			<div className="border-t border-sidebar-border p-2.5">
				<AccountMenu collapsed={collapsed} onNavigate={isMobile ? onClose : undefined} />
			</div>
		</>
	)

	if (isMobile) return isOpen ? <MobileDrawer isOpen={isOpen} onClose={onClose}>{content}</MobileDrawer> : null

	return (
		<aside
			className={cn(
				"fixed inset-y-3 left-3 z-40 hidden flex-col rounded-2xl border border-sidebar-border bg-sidebar shadow-lg shadow-black/5 transition-[width] duration-300 ease-out motion-reduce:transition-none lg:flex",
				collapsed ? "w-16" : "w-60",
			)}
		>
			{content}
		</aside>
	)
}
