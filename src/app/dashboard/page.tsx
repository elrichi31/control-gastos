"use client"

import { useMemo, useState, useEffect } from "react"
import { useGastosFiltrados } from "@/hooks/useGastosFiltrados"
import { format, startOfMonth, endOfMonth, isSameDay, subDays } from "date-fns"
import { es } from "date-fns/locale"
import { toDateWithTime } from "@/lib/utils"
import { DescriptionSkeleton, ListCardSkeleton, SkeletonStatus, StatTilesSkeleton } from "@/components/ui/skeleton"
import { PageHeader, PageShell } from "@/components/ui/page-layout"
import { PageTitle } from "@/components/layout/PageTitle"
import {
  DashboardHeader,
  ExpenseCalendar,
  RecentExpenses,
  BudgetCategoryProgress
} from "@/components/dashboard"
import { StatTile, StatTileRow } from "@/components/stats/stat-tile"
import { formatMoney } from "@/lib/utils"
import { MonthPlanning, MonthPlanningSummary, MonthSummarySkeleton } from "@/components/dashboard/MonthPlanning"
import { buildMonthPlan, categoryUsage } from "@/lib/month-planning"
import { expensesHref } from "@/lib/expense-filter-state"
import { comparablePreviousMonth } from "@/lib/month-comparison"
import { useExpenseForecastQuery } from "@/hooks/useExpenseForecastQuery"
import { useMonthPlanQuery } from "@/hooks/useMonthPlanQuery"
import { CategoryRanking } from "@/components/stats/category-ranking"
import { EmailPendingBanner } from "@/components/dashboard/EmailPendingBanner"
import { FirstSteps, isNewAccount, useFirstStepsHidden } from "@/components/dashboard/FirstSteps"
import { BudgetLimitDialog } from "@/components/presupuesto/BudgetLimitDialog"

export default function DashboardPage() {
    const { gastos, loading, error: expensesError } = useGastosFiltrados()
    const [currentDate, setCurrentDate] = useState(() => new Date())
    const [budgetOpen, setBudgetOpen] = useState(false)
    const [stepsHidden, hideSteps] = useFirstStepsHidden()
    // A tab left open across midnight must roll over to the new day/month.
    useEffect(() => {
        const tick = () => setCurrentDate(prev => {
            const now = new Date()
            return now.toDateString() === prev.toDateString() ? prev : now
        })
        const id = setInterval(tick, 60_000)
        document.addEventListener('visibilitychange', tick)
        return () => {
            clearInterval(id)
            document.removeEventListener('visibilitychange', tick)
        }
    }, [])
    const currentMonth = useMemo(() => startOfMonth(currentDate), [currentDate])
    const currentMonthEnd = useMemo(() => endOfMonth(currentDate), [currentDate])
    const today = format(currentDate, 'yyyy-MM-dd')
    const monthKey = today.slice(0, 7)
    const hrefCategoria = (nombre: string) => {
        const category = gastos.find(g => g.categoria?.nombre === nombre)?.categoria_id
        return category ? expensesHref({ currentMonth: true, category }) : undefined
    }
    const planQuery = useMonthPlanQuery(monthKey)
    const { budgetTotal, budgetCategories = [], rules = [], recurringLinks = {} } = planQuery.data ?? {}
    const forecastQuery = useExpenseForecastQuery(today)
    const forecast = forecastQuery.data
    const planLoading = planQuery.isPending
    const planError = planQuery.error?.message ?? null

    // Gastos del mes actual
    const currentMonthExpenses = useMemo(() => {
        return gastos.filter(g => {
            // Parsear fecha correctamente evitando problemas de zona horaria
            const fecha = toDateWithTime(g.fecha)
            return fecha >= currentMonth && fecha <= currentMonthEnd
        })
    }, [gastos, currentMonth, currentMonthEnd])

    // Mes anterior hasta el mismo día: comparar contra el mes entero daría una bajada falsa.
    const previous = useMemo(() => comparablePreviousMonth(today, gastos), [today, gastos])
    const lastMonthExpenses = previous.expenses
    const previousMonthName = format(toDateWithTime(`${previous.month}-01`), 'MMMM', { locale: es })
    const vsPrevious = previous.untilDay === 1 ? `vs. 1 de ${previousMonthName}` : `vs. 1 al ${previous.untilDay} de ${previousMonthName}`

    // Gastos de hoy
    const todayExpenses = useMemo(() => {
        return gastos.filter(g => {
            const fecha = toDateWithTime(g.fecha)
            return isSameDay(fecha, currentDate)
        })
    }, [gastos, currentDate])

    // Gastos de ayer
    const yesterdayExpenses = useMemo(() => {
        return gastos.filter(g => {
            const fecha = toDateWithTime(g.fecha)
            return isSameDay(fecha, subDays(currentDate, 1))
        })
    }, [gastos, currentDate])

    // Últimos 5 gastos
    const recentExpenses = useMemo(() => {
        return [...gastos]
            .sort((a, b) => {
                const fechaA = toDateWithTime(a.fecha)
                const fechaB = toDateWithTime(b.fecha)
                return fechaB.getTime() - fechaA.getTime()
            })
            .slice(0, 5)
    }, [gastos])

    // Totales
    const currentMonthTotal = currentMonthExpenses.reduce((sum, g) => sum + g.monto, 0)
    const lastMonthTotal = lastMonthExpenses.reduce((sum, g) => sum + g.monto, 0)
    const todayTotal = todayExpenses.reduce((sum, g) => sum + g.monto, 0)
    const monthlyChange = currentMonthTotal - lastMonthTotal
    const monthlyChangePercentage = lastMonthTotal > 0 ? ((monthlyChange / lastMonthTotal) * 100) : 0

    const ayerTotal = yesterdayExpenses.reduce((sum, g) => sum + g.monto, 0)

    // Misma estimación que Estadísticas > Proyecciones, contra el cierre completo del mes anterior.
    const projected = forecast?.projected ?? null
    const previousClose = forecast?.previous?.total ?? 0
    const projectionHelp = forecastQuery.isPending ? "Calculando…"
        : !forecast ? "No se pudo calcular"
        : projected === null ? "Aún faltan datos para estimar" : "sin mes anterior"

    // Calcular progreso de categorías del presupuesto
    const categoryProgress = useMemo(() => {
        if (budgetCategories.length === 0) return []

        return categoryUsage(budgetCategories, currentMonthExpenses, monthKey).map(cat => ({
            id: cat.categoria_id,
            nombre: cat.nombre,
            icono: cat.icono || '📊',
            gastado: cat.gastado,
            presupuestado: cat.presupuestado
        }))
    }, [budgetCategories, currentMonthExpenses, monthKey])

    // Ranking por categoría del mes contra el mes anterior (mismo formato que Estadísticas).
    const categoryRanking = useMemo(() => {
        const sumBy = (list: typeof gastos) => list.reduce<Record<string, { total: number; conteo: number }>>((acc, g) => {
            const nombre = g.categoria?.nombre ?? "Sin categoría"
            acc[nombre] ??= { total: 0, conteo: 0 }
            acc[nombre].total += g.monto
            acc[nombre].conteo++
            return acc
        }, {})
        const actual = sumBy(currentMonthExpenses)
        const previo = sumBy(lastMonthExpenses)
        const categorias = Object.entries(actual)
            .map(([nombre, { total, conteo }]) => {
                const antes = previo[nombre]?.total ?? 0
                return {
                    nombre, total, conteo, previo: antes,
                    porcentaje: currentMonthTotal > 0 ? (total / currentMonthTotal) * 100 : 0,
                    delta: antes > 0 ? ((total - antes) / antes) * 100 : null,
                }
            })
            .sort((a, b) => b.total - a.total)
        return { categorias, concentracion: categorias.slice(0, 3).reduce((s, c) => s + c.porcentaje, 0) }
    }, [currentMonthExpenses, lastMonthExpenses, currentMonthTotal])

    const monthPlan = useMemo(() => buildMonthPlan({
        today,
        // Un mes creado sin monto es un mes sin presupuesto, no un límite de $0.
        budget: budgetTotal || undefined,
        expenses: gastos.map(g => ({ ...g, gasto_recurrente_id: recurringLinks[g.id] })),
        rules,
        categories: categoryProgress,
        projection: projected,
    }), [today, budgetTotal, gastos, recurringLinks, rules, categoryProgress, projected])

    if (expensesError && !loading) return (
        <PageShell><MonthPlanningSummary plan={monthPlan} loading={false}
            error="No se pudieron cargar tus gastos. No podemos calcular un disponible fiable."
            onRetry={() => window.location.reload()} /></PageShell>
    )

    if (loading) return (
        <PageShell>
            {/* Sin la fecha: esta vista se genera al compilar y traería la de ese día. */}
            <PageHeader title="Resumen" description={<DescriptionSkeleton />} />
            <SkeletonStatus label="Cargando tu resumen" className="space-y-4">
                <MonthSummarySkeleton />
                <StatTilesSkeleton />
                <div className="grid grid-cols-1 gap-4 lg:grid-cols-2 xl:grid-cols-3"><ListCardSkeleton /><ListCardSkeleton /><ListCardSkeleton className="lg:col-span-2 xl:col-span-1" /></div>
            </SkeletonStatus>
        </PageShell>
    )

    const stepsDone = { expense: gastos.length > 0, budget: Boolean(budgetTotal), recurring: rules.length > 0 }
    const showSteps = !planLoading && !planError && !stepsHidden && isNewAccount(gastos.length, stepsDone)
    // Sin ningún gasto todo saldría en cero: se deja solo la guía y lo que ya tenga datos.
    const onlySteps = gastos.length === 0 && !stepsHidden && !planError
    const openBudget = () => setBudgetOpen(true)

    return (
        <PageShell>
            <PageTitle customTitle={`Dashboard - ${format(currentDate, "MMMM yyyy", { locale: es })} - BethaSpend`} />
            
            <DashboardHeader currentDate={currentDate} />

            {budgetOpen && <BudgetLimitDialog anio={currentDate.getFullYear()} mes={currentDate.getMonth() + 1} onClose={() => setBudgetOpen(false)} />}

            <div className="space-y-4">
                {showSteps && <FirstSteps done={stepsDone} onBudget={openBudget} onHide={hideSteps} />}

                {/* Lo primero: cuánto se puede gastar todavía */}
                {(planLoading || stepsDone.budget || !showSteps) && <MonthPlanningSummary plan={monthPlan} loading={planLoading} error={planError}
                    onRetry={() => void planQuery.refetch()} onCreateBudget={openBudget} />}

                <EmailPendingBanner />

                {!onlySteps && <>

                {/* Misma fila de KPIs que en Estadísticas, para que ambas pantallas se lean igual */}
                <StatTileRow>
                    <StatTile
                        etiqueta="Gasto del mes"
                        valor={formatMoney(currentMonthTotal)}
                        delta={lastMonthTotal > 0 ? monthlyChangePercentage : null}
                        comparacion={vsPrevious}
                        ayuda="sin gastos para comparar"
                    />
                    <StatTile
                        etiqueta="Hoy"
                        valor={formatMoney(todayTotal)}
                        delta={ayerTotal > 0 ? ((todayTotal - ayerTotal) / ayerTotal) * 100 : null}
                        comparacion="vs. ayer"
                        ayuda={`${todayExpenses.length} ${todayExpenses.length === 1 ? "transacción" : "transacciones"}`}
                    />
                    <StatTile
                        etiqueta="Proyección de cierre"
                        valor={projected === null ? "—" : formatMoney(projected)}
                        delta={projected !== null && previousClose > 0 ? ((projected - previousClose) / previousClose) * 100 : null}
                        comparacion={`vs. cierre de ${previousMonthName}`}
                        ayuda={projectionHelp}
                    />
                    <StatTile
                        etiqueta="Transacciones"
                        valor={String(currentMonthExpenses.length)}
                        delta={lastMonthExpenses.length > 0
                            ? ((currentMonthExpenses.length - lastMonthExpenses.length) / lastMonthExpenses.length) * 100
                            : null}
                        invertirColor={false}
                        comparacion={vsPrevious}
                        ayuda="sin gastos para comparar"
                    />
                </StatTileRow>

                <div className="grid grid-cols-1 lg:grid-cols-2 xl:grid-cols-3 gap-4 items-stretch">
                    <ExpenseCalendar currentDate={currentDate} expenses={currentMonthExpenses} />
                    <CategoryRanking categorias={categoryRanking.categorias} concentracion={categoryRanking.concentracion} hrefFor={hrefCategoria} />
                    <div className="lg:col-span-2 xl:col-span-1">
                        <RecentExpenses expenses={recentExpenses} totalCount={gastos.length} />
                    </div>
                </div>

                {planLoading && <div aria-hidden="true" className="grid grid-cols-1 gap-4 lg:grid-cols-2"><ListCardSkeleton rows={3} /><ListCardSkeleton rows={3} /></div>}
                <MonthPlanning plan={monthPlan} loading={planLoading} error={planError} />

                <BudgetCategoryProgress categories={categoryProgress} />
                </>}
            </div>
        </PageShell>
    )
}
