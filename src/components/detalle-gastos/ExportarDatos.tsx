"use client"

import { useState } from 'react'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog'
import { Download } from 'lucide-react'
import { formatMoney } from '@/lib/utils'
import { toast } from 'sonner'
import { Gasto } from '@/hooks/useGastosFiltrados'

interface ExportarDatosProps {
  gastos: Gasto[]
  gastosOriginal: Gasto[]
}

export function ExportarDatos({ gastos, gastosOriginal }: ExportarDatosProps) {
  const [formato, setFormato] = useState<'csv' | 'json'>('csv')
  const [alcance, setAlcance] = useState<'filtrados' | 'todos'>('filtrados')
  const [isOpen, setIsOpen] = useState(false)

  const resumen = (datos: Gasto[]) => `${datos.length} ${datos.length === 1 ? 'gasto' : 'gastos'} · ${formatMoney(datos.reduce((sum, g) => sum + g.monto, 0))}`

  const exportarCSV = (datos: Gasto[]) => {
    const headers = ['Fecha', 'Descripción', 'Monto', 'Categoría', 'Método de Pago']
    const csvCell = (value: string | number) => {
      const text = String(value)
      // Quoting alone does not stop spreadsheet formulas (including control/space prefixes).
      const safe = typeof value === 'string' && /^(?:\s*[=+\-@＝＋－＠]|[\t\r\n])/u.test(text) ? `'${text}` : text
      return `"${safe.replace(/"/g, '""')}"`
    }
    const rows = datos.map(gasto => [
      gasto.fecha,
      gasto.descripcion,
      gasto.monto,
      gasto.categoria?.nombre || 'Sin categoría',
      gasto.metodo_pago?.nombre || 'Sin método'
    ])

    const csvContent = [headers, ...rows].map(row => row.map(csvCell).join(',')).join('\r\n')
    
    // La marca BOM hace que Excel lea bien las tildes y la ñ.
    const blob = new Blob(['\uFEFF', csvContent], { type: 'text/csv;charset=utf-8;' })
    const link = document.createElement('a')
    const url = URL.createObjectURL(blob)
    link.setAttribute('href', url)
    link.setAttribute('download', `gastos_${alcance}_${new Date().toISOString().split('T')[0]}.csv`)
    link.style.visibility = 'hidden'
    document.body.appendChild(link)
    link.click()
    document.body.removeChild(link)
    URL.revokeObjectURL(url)
  }

  const exportarJSON = (datos: Gasto[]) => {
    const jsonData = {
      exportado_en: new Date().toISOString(),
      total_gastos: datos.length,
      total_monto: datos.reduce((sum, g) => sum + g.monto, 0),
      gastos: datos.map(gasto => ({
        id: gasto.id,
        fecha: gasto.fecha,
        descripcion: gasto.descripcion,
        monto: gasto.monto,
        categoria: gasto.categoria?.nombre || 'Sin categoría',
        metodo_pago: gasto.metodo_pago?.nombre || 'Sin método'
      }))
    }

    const blob = new Blob([JSON.stringify(jsonData, null, 2)], { type: 'application/json' })
    const link = document.createElement('a')
    const url = URL.createObjectURL(blob)
    link.setAttribute('href', url)
    link.setAttribute('download', `gastos_${alcance}_${new Date().toISOString().split('T')[0]}.json`)
    link.style.visibility = 'hidden'
    document.body.appendChild(link)
    link.click()
    document.body.removeChild(link)
    URL.revokeObjectURL(url)
  }

  const handleExportar = () => {
    const datosAExportar = alcance === 'filtrados' ? gastos : gastosOriginal
    
    if (formato === 'csv') {
      exportarCSV(datosAExportar)
    } else {
      exportarJSON(datosAExportar)
    }
    
    setIsOpen(false)
    toast.success(`Descargaste ${datosAExportar.length} ${datosAExportar.length === 1 ? 'gasto' : 'gastos'}`)
  }

  const gastosAExportar = alcance === 'filtrados' ? gastos : gastosOriginal

  return (
    <Dialog open={isOpen} onOpenChange={setIsOpen}>
      <DialogTrigger asChild>
        <Button variant="outline" size="sm" className="gap-2">
          <Download className="w-4 h-4" />
          Exportar
        </Button>
      </DialogTrigger>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>Exportar gastos</DialogTitle>
          <DialogDescription>Incluye fecha, descripción, monto, categoría y método de pago.</DialogDescription>
        </DialogHeader>

        <div className="space-y-5">
          <OptionGroup legend="Qué gastos" name="alcance" value={alcance} onChange={setAlcance} options={[
            { value: 'filtrados', label: 'Los que ves ahora', hint: resumen(gastos) },
            { value: 'todos', label: 'Todo tu historial', hint: resumen(gastosOriginal) },
          ]} />
          <OptionGroup legend="Formato" name="formato" value={formato} onChange={setFormato} options={[
            { value: 'csv', label: 'Excel (CSV)', hint: 'Para hojas de cálculo' },
            { value: 'json', label: 'JSON', hint: 'Para otros programas' },
          ]} />
          <div className="flex flex-col-reverse gap-2 sm:flex-row">
            <Button size="form" variant="outline" className="sm:flex-1" onClick={() => setIsOpen(false)}>Cancelar</Button>
            <Button size="form" className="sm:flex-1" onClick={handleExportar} disabled={gastosAExportar.length === 0}><Download aria-hidden="true" />Exportar</Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  )
}

/** Opciones excluyentes a la vista, con el detalle de cada una. */
function OptionGroup<T extends string>({ legend, name, value, onChange, options }: {
  legend: string
  name: string
  value: T
  onChange: (value: T) => void
  options: { value: T; label: string; hint: string }[]
}) {
  return (
    <fieldset className="min-w-0">
      <legend className="mb-2 text-sm font-medium">{legend}</legend>
      <div className="grid gap-2 sm:grid-cols-2">
        {options.map(option => (
          <label key={option.value} className={`flex min-h-14 cursor-pointer items-start gap-2.5 rounded-lg border p-3 transition-colors has-focus-visible:ring-2 has-focus-visible:ring-ring ${value === option.value ? 'border-primary bg-primary/10' : 'border-input hover:bg-accent'}`}>
            <input type="radio" name={name} value={option.value} checked={value === option.value} onChange={() => onChange(option.value)} className="mt-0.5 size-4 shrink-0 accent-primary focus-visible:outline-hidden" />
            <span className="min-w-0">
              <span className="block text-sm font-medium">{option.label}</span>
              <span className="block text-xs text-muted-foreground tabular-nums">{option.hint}</span>
            </span>
          </label>
        ))}
      </div>
    </fieldset>
  )
}
