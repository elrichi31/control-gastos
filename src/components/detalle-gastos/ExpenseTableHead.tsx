'use client'

import { ArrowDown, ArrowUp, ChevronsUpDown } from 'lucide-react'
import { TableHead, TableHeader, TableRow } from '@/components/ui/table'
import type { FilterOptions } from '@/lib/expense-filter-state'

export type ExpenseSort = { by: FilterOptions['sortBy']; order: FilterOptions['sortOrder']; onSort: (by: FilterOptions['sortBy']) => void }

const COLUMNS: { label: string; by?: FilterOptions['sortBy']; className: string }[] = [
  { label: 'Descripción', by: 'description', className: 'px-4' },
  { label: 'Categoría', by: 'category', className: 'px-3' },
  { label: 'Método de pago', className: 'px-3' },
  { label: 'Fecha', by: 'date', className: 'px-3' },
  { label: 'Monto', by: 'amount', className: 'px-3 text-right' },
]

/** Encabezado compartido por la vista simple y la agrupada; con `sort`, cada columna ordena. */
export function ExpenseTableHead({ sort }: { sort?: ExpenseSort }) {
  return (
    <TableHeader>
      <TableRow className="hover:bg-transparent">
        {COLUMNS.map(({ label, by, className }) => {
          if (!sort || !by) return <TableHead key={label} className={className}>{label}</TableHead>
          const active = sort.by === by
          const Icon = !active ? ChevronsUpDown : sort.order === 'desc' ? ArrowDown : ArrowUp
          return (
            <TableHead key={label} className={className} aria-sort={!active ? 'none' : sort.order === 'desc' ? 'descending' : 'ascending'}>
              <button type="button" onClick={() => sort.onSort(by)} className={`-mx-1.5 inline-flex h-8 items-center gap-1 rounded-md px-1.5 transition-colors hover:bg-accent hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${active ? 'font-semibold text-foreground' : ''}`}>
                {label}<Icon aria-hidden="true" className={`size-3.5 ${active ? '' : 'opacity-50'}`} />
              </button>
            </TableHead>
          )
        })}
        <TableHead className="px-3 text-center"><span className="sr-only">Acciones</span></TableHead>
      </TableRow>
    </TableHeader>
  )
}
