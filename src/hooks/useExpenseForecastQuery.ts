"use client"

import { useRemoteQuery } from "@/hooks/useRemoteData"
import { queryKeys } from "@/lib/query/client"
import { fetchExpenseForecast } from "@/services/stats"

/** Única fuente de la proyección de cierre: Resumen y Estadísticas comparten cálculo y caché. */
export function useExpenseForecastQuery(today: string) {
  return useRemoteQuery([...queryKeys.forecast, today], signal => fetchExpenseForecast(today, signal))
}
