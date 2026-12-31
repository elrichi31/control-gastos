"use client"

import { WifiOff } from 'lucide-react'
import { useOnline } from '@/hooks/useOnline'

export function OfflineNotice() {
  const online = useOnline()
  // La región existe siempre: un lector de pantalla solo anuncia lo que cambia dentro de ella.
  return <div role="status" className="sticky top-[calc(3.5rem+env(safe-area-inset-top))] z-20 bg-background">
    {!online && <p className="flex items-center gap-2 border-b border-chart-3/40 bg-chart-3/10 px-4 py-2.5 text-[13px] text-foreground sm:px-6">
      <WifiOff aria-hidden="true" className="size-4 shrink-0" />
      Sin conexión. Ves lo último que se cargó; para guardar cambios hace falta internet.
    </p>}
  </div>
}
