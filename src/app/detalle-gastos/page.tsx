"use client"

import { useSession } from 'next-auth/react'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from "@/components/ui/card"
import { PageShell, PageHeader } from "@/components/ui/page-layout"
import { PageTitle } from "@/components/layout/PageTitle"
import dynamic from "next/dynamic"
import { Download } from "lucide-react"
import { RowsSkeleton, Skeleton, SkeletonStatus, StatTilesSkeleton } from "@/components/ui/skeleton"
// Igual al botón real para que la cabecera no salte.
const ExportLoading = () => <Button variant="outline" size="sm" disabled><Download aria-hidden="true" />Exportar</Button>
const ExportarDatos = dynamic(() => import("@/components/detalle-gastos/ExportarDatos").then(m => m.ExportarDatos), { loading: () => <ExportLoading /> })
import { EstadisticasResumen } from "@/components/detalle-gastos/EstadisticasResumen"
import { FiltrosGastos } from "@/components/detalle-gastos/FiltrosGastos"
import { ListaGastosAgrupados } from "@/components/detalle-gastos/ListaGastosAgrupados"
import { useExpenseDetailsData } from "@/hooks/useExpenseDetailsData"
import { useUndoableDelete } from "@/hooks/useUndoableDelete"
import { useEmailImportEnabled } from "@/hooks/useEmailImportEnabled"
import { useExpenseFilters } from "@/hooks/useExpenseFilters"
import { useExpenseStatistics } from "@/hooks/useExpenseStatistics"
import { formatMoney, formatDate } from "@/lib/utils"

export default function DetalleGastosPage() {
  // Data management
  const { data, loading, error, refreshData } = useExpenseDetailsData()
  const { data: session } = useSession()
  const emailEnabled = useEmailImportEnabled()

  // Extract data for easier access
  const gastos = data?.gastos || []
  const categories = data?.categories || []
  const paymentMethods = data?.paymentMethods || []

  // Filter management
  const {
    filters,
    filteredGastos,
    showAdvancedFilters,
    activeFiltersCount,
    handleFilterChange,
    toggleSort,
    clearFilters,
    setShowAdvancedFilters
  } = useExpenseFilters(gastos, session?.user?.id)

  // Statistics calculation
  const statistics = useExpenseStatistics(filteredGastos)

  const undoableDelete = useUndoableDelete()
  const handleDeleteGasto = (id: string) => {
    const gasto = gastos.find(item => String(item.id) === id)
    if (gasto) undoableDelete(gasto)
  }

  // Loading state
  if (loading) {
    return (
      <PageShell fill>
        <PageHeader compact title="Detalle de gastos" description="Análisis detallado y filtrado de todos tus gastos." actions={<ExportLoading />} />
        <SkeletonStatus label="Cargando tus gastos" className="space-y-4">
          <><Skeleton className="h-8 w-56 max-w-full sm:hidden" /><div className="max-sm:hidden"><StatTilesSkeleton /></div></>
          <div className="space-y-2 pt-3">
            <div className="flex flex-wrap gap-2"><Skeleton className="h-11 w-full rounded-lg sm:h-9 sm:w-64" /><Skeleton className="h-10 min-w-0 flex-1 rounded-lg sm:h-9 sm:max-w-36" /><Skeleton className="h-10 min-w-0 flex-1 rounded-lg sm:h-9 sm:max-w-36" />{[0, 1].map(i => <Skeleton key={i} className="hidden h-9 w-36 rounded-lg sm:block" />)}</div>
            <Skeleton className="hidden h-5 w-20 sm:block" />
          </div>
          <Card className="overflow-hidden"><RowsSkeleton rows={7} wide /></Card>
        </SkeletonStatus>
      </PageShell>
    )
  }

  // Error state
  if (error) {
    return (
      <PageShell>
        <Card className="border-destructive/40 bg-destructive/10">
          <CardContent className="p-6 text-center">
            <p role="alert" className="text-destructive">No se pudieron cargar los gastos.</p>
            <Button variant="outline" size="sm" className="mt-3" onClick={() => void refreshData()}>Reintentar</Button>
          </CardContent>
        </Card>
      </PageShell>
    )
  }

  return (
    <PageShell fill>
      <PageTitle customTitle="Detalle de Gastos - BethaSpend" />
      
      <PageHeader
        compact
        title="Detalle de gastos"
        description="Análisis detallado y filtrado de todos tus gastos."
        actions={<ExportarDatos gastos={filteredGastos} gastosOriginal={gastos} />}
      />

      <div className="space-y-4 lg:fill-y">
        {/* Estadísticas resumidas */}
        <EstadisticasResumen
          statistics={statistics}
          formatMoney={formatMoney}
        />

        {/* Filtros */}
        <FiltrosGastos
          filters={filters}
          onFilterChange={handleFilterChange}
          onClearFilters={() => clearFilters()}
          categories={categories}
          paymentMethods={paymentMethods}
          activeFiltersCount={activeFiltersCount}
          showAdvancedFilters={showAdvancedFilters}
          setShowAdvancedFilters={setShowAdvancedFilters}
          showOrigin={emailEnabled || Boolean(filters.origin)}
          resultCount={filteredGastos.length}
        />

        {/* Lista de gastos */}
        <ListaGastosAgrupados
          gastos={filteredGastos}
          hasExpenses={gastos.length > 0}
          onResetFilters={() => clearFilters("all-time")}
          activeFiltersCount={activeFiltersCount}
          formatMoney={formatMoney}
          formatDate={formatDate}
          onDeleteGasto={handleDeleteGasto}
          groupBy={filters.groupBy}
          sort={{ by: filters.sortBy, order: filters.sortOrder, onSort: toggleSort }}
        />
      </div>
    </PageShell>
  )
}
