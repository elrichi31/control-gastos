"use client"

import { format } from "date-fns"
import { es } from "date-fns/locale"
import { PageHeader } from "@/components/ui/page-layout"

interface DashboardHeaderProps {
  currentDate: Date
}

export function DashboardHeader({ currentDate }: DashboardHeaderProps) {
  return (
    <PageHeader
      title="Resumen"
      description={<span className="first-letter:uppercase inline-block">{format(currentDate, "EEEE, d 'de' MMMM 'de' yyyy", { locale: es })}</span>}
    />
  )
}
