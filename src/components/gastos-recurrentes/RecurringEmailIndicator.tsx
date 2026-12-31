import Link from 'next/link'
import { CircleCheck } from 'lucide-react'
import type { RecurringEmailStatus } from '@/lib/email-matches'
import { formatDate, formatMoney } from '@/lib/utils'

export function RecurringEmailIndicator({ status }: { status: RecurringEmailStatus }) {
  if (status.estado === 'confirmado') return <p className="mt-1 flex items-center gap-1 text-xs font-normal text-muted-foreground" title="La tarjeta ya lo cobró, según el correo del banco">
    <CircleCheck className="h-3.5 w-3.5 shrink-0 text-primary" aria-hidden="true" />
    <span><span className="font-medium text-foreground">Cobrado</span>{status.fecha_correo ? ` · ${formatDate(status.fecha_correo)}` : ''}{status.monto != null ? ` · ${formatMoney(status.monto)} en la tarjeta` : ''}</span>
  </p>
  return <div className="mt-1 text-xs font-normal text-muted-foreground">
    <p>{status.estado === 'sin_vencimientos' ? 'Aún sin vencimientos' : 'Sin confirmar por correo'}{status.fecha ? ` · ${formatDate(status.fecha)}` : ''}</p>
    {status.fecha && <Link href="/gastos-correo" className="inline-flex min-h-11 items-center underline underline-offset-2 hover:text-foreground sm:min-h-8" title="No encontrar un correo no significa que no se haya cobrado">Revisar correo</Link>}
  </div>
}
