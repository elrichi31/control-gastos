"use client"

import { Suspense, useState } from "react"
import { useSearchParams } from "next/navigation"
import dynamic from "next/dynamic"
import { StatsFilterWidget } from "@/components/stats/stats-filter-widget"
import { StatTile, StatTileRow } from "@/components/stats/stat-tile"
const EvolutionChart = dynamic(() => import("@/components/stats/evolution-chart").then(m => m.EvolutionChart), { loading: () => <div role="status" aria-label="Cargando gráfico" className="h-80 rounded-xl border border-border bg-card motion-safe:animate-pulse" /> })
import { CategoryRanking } from "@/components/stats/category-ranking"
const PaymentMethodChart = dynamic(() => import("@/components/stats/breakdown-charts").then(m => m.PaymentMethodChart), { loading: () => <div role="status" aria-label="Cargando gráfico" className="h-80 rounded-xl border border-border bg-card motion-safe:animate-pulse" /> })
const WeekdayChart = dynamic(() => import("@/components/stats/breakdown-charts").then(m => m.WeekdayChart), { loading: () => <div role="status" aria-label="Cargando gráfico" className="h-80 rounded-xl border border-border bg-card motion-safe:animate-pulse" /> })
const FixedVsVariable = dynamic(() => import("@/components/stats/breakdown-charts").then(m => m.FixedVsVariable), { loading: () => <div role="status" aria-label="Cargando gráfico" className="h-80 rounded-xl border border-border bg-card motion-safe:animate-pulse" /> })
const ProjectionPanel = dynamic(() => import("@/components/stats/projection-panel").then(m => m.ProjectionPanel), { loading: () => <div role="status" aria-label="Cargando gráfico" className="h-80 rounded-xl border border-border bg-card motion-safe:animate-pulse" /> })
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { TopExpenses } from "@/components/stats/top-expenses"
import { InsightsSummary, WeeklySpending, CategoryChanges, PurchaseSizes } from "@/components/stats/spending-insights"
import { PageShell, PageHeader } from "@/components/ui/page-layout"
import { PageTitle } from "@/components/layout/PageTitle"
import { useGastosFiltrados } from "@/hooks/useGastosFiltrados"
import { useDataProcessing } from "@/hooks/useDataProcessing"
import { useStatsAnalytics, type FilterOptions } from "@/hooks/useStatsAnalytics"
import { expensesHref } from "@/lib/expense-filter-state"
import { formatMoney } from "@/lib/utils"
import { format, differenceInCalendarDays } from "date-fns"
import { es } from "date-fns/locale"

export default function EstadisticasPage() {
  return <Suspense fallback={null}><Estadisticas /></Suspense>
}

function Estadisticas() {
  // La pestaña vive en la URL para que el menú lateral pueda abrirla y marcarla.
  const activeTab = useSearchParams().get('vista') === 'proyecciones' ? 'projections' : 'analysis'
  const setActiveTab = (tab: string) => window.history.replaceState(null, '', tab === 'projections' ? '/estadisticas?vista=proyecciones' : '/estadisticas')
  const { gastos, loading, error } = useGastosFiltrados()

  const getCurrentDate = () => {
    const now = new Date()
    const monthNames = [
      "enero", "febrero", "marzo", "abril", "mayo", "junio",
      "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre",
    ]
    return { year: now.getFullYear().toString(), month: monthNames[now.getMonth()] }
  }

  const { year: currentYear, month: currentMonth } = getCurrentDate()

  const [currentFilters, setCurrentFilters] = useState<FilterOptions>({
    filterType: "year-month",
    year: currentYear,
    month: currentMonth,
    dateFrom: "",
    dateTo: "",
  })

  const { filteredGastos } = useDataProcessing({ gastos, currentFilters })
  const a = useStatsAnalytics(gastos, currentFilters, filteredGastos)

  // Un mes sumado a lo largo de varios años no se puede expresar como filtro del detalle: ahí no hay enlace.
  const hrefCategoria = (nombre: string) => {
    const category = filteredGastos.find(g => g.categoria?.nombre === nombre)?.categoria_id
    if (!category) return undefined
    if (a.rango) return expensesHref({ from: format(a.rango.desde, 'yyyy-MM-dd'), to: format(a.rango.hasta, 'yyyy-MM-dd'), category })
    return currentFilters.filterType === 'all' ? expensesHref({ category }) : undefined
  }

  const descripcionPeriodo = () => {
    switch (currentFilters.filterType) {
      case "year-month":
        return `${currentFilters.month.charAt(0).toUpperCase() + currentFilters.month.slice(1)} ${currentFilters.year}`
      case "year":
        return `Año ${currentFilters.year}`
      case "month":
        return currentFilters.month.charAt(0).toUpperCase() + currentFilters.month.slice(1)
      case "custom":
        return `${currentFilters.dateFrom} — ${currentFilters.dateTo}`
      case "all":
        return "Todo el historial"
      default:
        return "Todos los períodos"
    }
  }

  const etiquetaPrevio = a.kpis.hayComparacion && a.previo
    ? (currentFilters.filterType === "custom"
      ? `${format(a.previo.desde, "d MMM yyyy", { locale: es })} – ${format(a.previo.hasta, "d MMM yyyy", { locale: es })}`
      : format(a.previo.desde, currentFilters.filterType === "year" ? "yyyy" : "MMMM yyyy", { locale: es }))
    : undefined

  const tituloEvolucion =
    currentFilters.filterType === "year-month" ? "Evolución diaria" : "Evolución del período"

  return (
    <PageShell>
      <PageTitle customTitle={activeTab === 'projections' ? 'Proyecciones - BethaSpend' : `Estadísticas ${descripcionPeriodo()} - BethaSpend`} />

      <PageHeader
        title="Estadísticas"
        description={activeTab === 'projections' ? 'Estima el cierre del mes y revisa cuánto se equivocó el método antes.' : <>Análisis de tus gastos en <span className="text-foreground font-medium">{descripcionPeriodo()}</span>
          {a.kpis.hayComparacion && etiquetaPrevio ? `, comparado con ${etiquetaPrevio}.` : "."}</>}
      />

      <Tabs value={activeTab} onValueChange={setActiveTab} className="space-y-4">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <TabsList aria-label="Vista de estadísticas" className="h-auto self-start p-1 sm:h-auto">
          <TabsTrigger value="analysis" className="min-h-10 px-4 lg:min-h-8">Análisis</TabsTrigger>
          <TabsTrigger value="projections" className="min-h-10 px-4 lg:min-h-8">Proyecciones</TabsTrigger>
        </TabsList>
        {!loading && gastos.length > 0 && <div className={activeTab === "analysis" ? "" : "hidden"}><StatsFilterWidget onFiltersChange={setCurrentFilters} /></div>}
        </div>
        <TabsContent value="analysis" className="mt-0">
      {loading && (
        <div className="space-y-4">
          <div className="h-24 rounded-xl border border-border bg-card animate-pulse" />
          <div className="h-80 rounded-xl border border-border bg-card animate-pulse" />
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <div className="h-64 rounded-xl border border-border bg-card animate-pulse" />
            <div className="h-64 rounded-xl border border-border bg-card animate-pulse" />
          </div>
        </div>
      )}

      {error && (
        <div className="rounded-xl border border-destructive/40 bg-destructive/10 px-4 py-3 mb-6">
          <p className="text-sm text-destructive">Error al cargar los datos: {error}</p>
        </div>
      )}

      {!loading && !error && (
        <div className="space-y-4">
          {/* Fila de KPIs, cada uno con su variación contra el período anterior */}
          <StatTileRow>
            <StatTile etiqueta="Gasto total" valor={formatMoney(a.kpis.total)} delta={a.kpis.totalDelta} />
            <StatTile
              etiqueta={a.enCurso ? "Promedio diario (a hoy)" : "Promedio diario"}
              valor={a.diasTranscurridos > 0 ? formatMoney(a.kpis.promedioDiario) : "—"}
              delta={a.kpis.promedioDiarioDelta}
            />
            <StatTile
              etiqueta="Transacciones"
              valor={String(a.kpis.transacciones)}
              delta={a.kpis.transaccionesDelta}
              invertirColor={false}
            />
            <StatTile etiqueta="Ticket promedio" valor={formatMoney(a.kpis.ticket)} delta={a.kpis.ticketDelta} />
          </StatTileRow>

          <InsightsSummary analytics={a} />
          {a.kpis.hayComparacion && <p className="text-xs text-muted-foreground">{a.enCurso ? "Variaciones calculadas con los mismos días transcurridos; la línea del período anterior muestra su cierre completo como referencia." : "Variaciones frente al período anterior completo."}</p>}

          <EvolutionChart
            diario={a.evolucion}
            acumulado={a.acumulado}
            titulo={tituloEvolucion}
            etiquetaPrevio={etiquetaPrevio}
            esDiario={!!a.rango && differenceInCalendarDays(a.rango.hasta, a.rango.desde) < 62}
          />

          {/* Dos columnas independientes: cada tarjeta mide lo suyo y no deja huecos junto a la vecina */}
          <div className="grid grid-cols-1 items-start gap-4 lg:grid-cols-2">
            <div className="flex min-w-0 flex-col gap-4">
              <CategoryRanking categorias={a.porCategoria} concentracion={a.concentracion} hrefFor={hrefCategoria} />
              <CategoryChanges analytics={a} />
              <WeekdayChart dias={a.porDiaSemana} />
              <FixedVsVariable composicion={a.composicion} />
            </div>
            <div className="flex min-w-0 flex-col gap-4">
              <TopExpenses gastos={a.topGastos} expenses={filteredGastos} />
              <WeeklySpending analytics={a} />
              <PaymentMethodChart metodos={a.porMetodoPago} />
              <PurchaseSizes analytics={a} />
            </div>
          </div>

          {/* Cierre con datos de hábito, que no dan para un gráfico */}
          <div className="grid grid-cols-2 lg:grid-cols-4 divide-x divide-y lg:divide-y-0 divide-border rounded-xl border border-border bg-card overflow-hidden">
            <div className="px-5 py-4">
              <p className="text-xs font-medium text-muted-foreground">Días con gasto</p>
              <p className="text-2xl font-semibold text-foreground tabular-nums mt-1">{a.diasConGasto}</p>
              <p className="text-xs text-muted-foreground mt-1.5">{a.rango ? `de ${a.diasTranscurridos} días transcurridos` : "fechas distintas con registros"}</p>
            </div>
            <div className="px-5 py-4">
              <p className="text-xs font-medium text-muted-foreground">Días sin gastar</p>
              <p className="text-2xl font-semibold text-foreground tabular-nums mt-1">{a.rango ? a.diasSinGasto : "—"}</p>
              <p className="text-xs text-muted-foreground mt-1.5">
                {a.diasTranscurridos > 0
                  ? `${((a.diasSinGasto / a.diasTranscurridos) * 100).toFixed(0)}% del período`
                  : "Requiere un período continuo iniciado"}
              </p>
            </div>
            <div className="px-5 py-4">
              <p className="text-xs font-medium text-muted-foreground">Categorías activas</p>
              <p className="text-2xl font-semibold text-foreground tabular-nums mt-1">{a.porCategoria.length}</p>
              <p className="text-xs text-muted-foreground mt-1.5">
                {a.porCategoria[0] ? `Mayor: ${a.porCategoria[0].nombre}` : "—"}
              </p>
            </div>
            <div className="px-5 py-4">
              <p className="text-xs font-medium text-muted-foreground">Concentración</p>
              <p className="text-2xl font-semibold text-foreground tabular-nums mt-1">
                {a.concentracion.toFixed(0)}%
              </p>
              <p className="text-xs text-muted-foreground mt-1.5">en las 3 principales</p>
            </div>
          </div>
        </div>
      )}
        </TabsContent>
        <TabsContent value="projections" className="mt-0"><ProjectionPanel /></TabsContent>
      </Tabs>
    </PageShell>
  )
}
