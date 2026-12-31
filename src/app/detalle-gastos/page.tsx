"use client"

import { NewExpenseButton } from '@/components/gastos/ExpenseDialogProvider'
import { useSession } from 'next-auth/react'
import { Plus } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from "@/components/ui/card"
import { PageShell, PageHeader } from "@/components/ui/page-layout"
import { PageTitle } from "@/components/layout/PageTitle"
import dynamic from "next/dynamic"
const ExportarDatos = dynamic(() => import("@/components/detalle-gastos/ExportarDatos").then(m => m.ExportarDatos), { loading: () => <Button variant="outline" disabled>Exportar…</Button> })
import { EstadisticasResumen } from "@/components/detalle-gastos/EstadisticasResumen"
import { FiltrosGastos } from "@/components/detalle-gastos/FiltrosGastos"
import { ListaGastosAgrupados } from "@/components/detalle-gastos/ListaGastosAgrupados"
import { useExpenseDetailsData } from "@/hooks/useExpenseDetailsData"
import { useUndoableDelete } from "@/hooks/useUndoableDelete"
import { useExpenseFilters } from "@/hooks/useExpenseFilters"
import { useExpenseStatistics } from "@/hooks/useExpenseStatistics"
import { formatMoney, formatDate } from "@/lib/utils"

export default function DetalleGastosPage() {
  // Data management
  const { data, loading, error, refreshData } = useExpenseDetailsData()
  const { data: session } = useSession()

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
      <PageShell>
        <div className="animate-pulse space-y-4">
          <div className="h-8 bg-muted rounded w-1/4"></div>
          <div className="h-32 bg-muted rounded"></div>
          <div className="h-96 bg-muted rounded"></div>
        </div>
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
        title="Detalle de gastos"
        description="Análisis detallado y filtrado de todos tus gastos."
        actions={<>
          <NewExpenseButton size="sm" className="max-sm:hidden"><Plus aria-hidden="true" className="h-4 w-4 mr-2" />Agregar gasto</NewExpenseButton>
          <ExportarDatos gastos={filteredGastos} gastosOriginal={gastos} />
        </>}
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
        />
      </div>
    </PageShell>
  )
}
