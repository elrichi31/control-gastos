import { addDays, format } from "date-fns"
import { es } from "date-fns/locale"
import { toLocalDateFromString } from "@/lib/utils"

/** "Hoy", "Ayer" o "Martes 19 de enero"; el año solo si no es el actual. */
export function dayTitle(fecha: string, now = new Date()) {
  const day = fecha.slice(0, 10)
  if (day === format(now, "yyyy-MM-dd")) return "Hoy"
  if (day === format(addDays(now, -1), "yyyy-MM-dd")) return "Ayer"
  const date = toLocalDateFromString(day)
  const title = format(date, date.getFullYear() === now.getFullYear() ? "EEEE d 'de' MMMM" : "EEEE d 'de' MMMM yyyy", { locale: es })
  return title.charAt(0).toUpperCase() + title.slice(1)
}

/** Parte por día una lista que ya viene ordenada por fecha, sin cambiar el orden. */
export function splitByDay<T extends { fecha: string; monto: number }>(gastos: T[]) {
  const days: { day: string; gastos: T[]; total: number }[] = []
  for (const gasto of gastos) {
    const day = gasto.fecha.slice(0, 10)
    if (days.at(-1)?.day !== day) days.push({ day, gastos: [], total: 0 })
    const last = days[days.length - 1]
    last.gastos.push(gasto)
    last.total += gasto.monto
  }
  return days
}
