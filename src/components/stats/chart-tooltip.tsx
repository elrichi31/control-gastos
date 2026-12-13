"use client"

import { useChartTheme } from "@/hooks/useChartTheme"
import { formatMoney } from "@/lib/utils"

interface Props {
  active?: boolean
  payload?: { dataKey?: string | number; name?: string; value?: number | null; color?: string }[]
  label?: string | number
  title?: (label: string | number) => string
  /** Renombra series por dataKey; sin entrada se usa `name`. */
  names?: Record<string, string>
}

/** Tooltip de gráficos con el mismo aspecto que el de Evolución: punto de color, etiqueta apagada y monto. */
export function ChartTooltip({ active, payload, label, title, names }: Props) {
  const t = useChartTheme()
  const rows = (payload ?? []).filter(p => p.value != null)
  if (!active || !rows.length) return null
  return (
    <div className="rounded-lg border px-3 py-2 text-xs shadow-md" style={{ background: t.superficie, borderColor: t.borde, color: t.texto }}>
      {label != null && <p className="mb-1 font-medium">{title ? title(label) : label}</p>}
      {rows.map(p => (
        <p key={String(p.dataKey)} className="flex items-center gap-2">
          <span className="inline-block h-2 w-2 rounded-full" style={{ background: p.color }} />
          <span style={{ color: t.eje }}>{names?.[String(p.dataKey)] ?? p.name}:</span>
          <span className="ml-auto pl-3 font-medium tabular-nums">{formatMoney(Number(p.value))}</span>
        </p>
      ))}
    </div>
  )
}
