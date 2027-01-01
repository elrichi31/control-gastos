"use client"

import { PageShell, PageHeader } from "@/components/ui/page-layout"
import { PageTitle } from "@/components/layout/PageTitle"
import { Button } from "@/components/ui/button"
import { ListCardSkeleton, SkeletonStatus } from "@/components/ui/skeleton"
import { CatalogSection } from "@/components/categorias/CatalogSection"
import { useExpenseCatalogs } from "@/hooks/useExpenseQueries"

export default function CatalogsPage() {
  const catalogs = useExpenseCatalogs()
  return (
    <PageShell>
      <PageTitle customTitle="Categorías y pagos - BethaSpend" />
      <PageHeader title="Categorías y pagos" description="Crea las tuyas para registrar tus gastos como tú los piensas." />
      {catalogs.data ? (
        <div className="grid items-start gap-4 lg:grid-cols-2">
          <CatalogSection kind="categoria" items={catalogs.data.categories} />
          <CatalogSection kind="metodo_pago" items={catalogs.data.paymentMethods} />
        </div>
      ) : catalogs.error ? (
        <div role="alert" className="space-y-3 rounded-xl border border-destructive/40 bg-destructive/10 p-4 text-sm text-destructive">
          <p>No se pudieron cargar tus categorías y métodos de pago.</p>
          <Button size="sm" variant="outline" loading={catalogs.isFetching} onClick={() => void catalogs.refetch()}>Reintentar</Button>
        </div>
      ) : (
        <SkeletonStatus label="Cargando categorías y métodos de pago" className="grid items-start gap-4 lg:grid-cols-2"><ListCardSkeleton rows={4} /><ListCardSkeleton rows={4} /></SkeletonStatus>
      )}
    </PageShell>
  )
}
