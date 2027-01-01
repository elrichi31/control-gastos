"use client"

import { useState } from 'react'
import { Bot, Settings2 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog'
import { Skeleton, SkeletonStatus } from '@/components/ui/skeleton'
import { useRemoteQuery, useRemoteMutation } from '@/hooks/useRemoteData'
import { queryKeys } from '@/lib/query/client'
import { fetchMcpConnections, revokeMcpConnection } from '@/services/mcp-status'

const formatDate = (value: string) => new Date(value).toLocaleDateString('es', { day: 'numeric', month: 'short', year: 'numeric' })

export function McpConnectionsDialog({ onChanged }: { onChanged: () => void }) {
  const [open, setOpen] = useState(false)
  const query = useRemoteQuery([...queryKeys.connections, 'grants'], fetchMcpConnections, { enabled: open, staleTime: 0 })
  const connections = query.isPending ? null : query.data ?? null
  const mutation = useRemoteMutation(revokeMcpConnection, [queryKeys.connections])
  const [error, setError] = useState('')
  const [confirming, setConfirming] = useState<string | null>(null)
  const [busy, setBusy] = useState<string | null>(null)
  const [changed, setChanged] = useState(false)

  async function revoke(id: string) {
    setBusy(id); setError('')
    try {
      await mutation.mutateAsync(id)
      setChanged(true)
    } catch { setError('No se pudo revocar el acceso. Intenta nuevamente.') }
    finally { setBusy(null); setConfirming(null) }
  }

  function onOpenChange(next: boolean) {
    setOpen(next)
    if (next) { setError(''); setConfirming(null); void query.refetch() }
    // Refrescar el contador de la tarjeta al cerrar, no durante: refrescar desmonta la tarjeta y el modal
    else if (changed) { setChanged(false); onChanged() }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogTrigger asChild>
        <Button variant="outline" size="sm"><Settings2 className="h-4 w-4" aria-hidden="true" />Administrar permisos</Button>
      </DialogTrigger>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>Conexiones de ChatGPT</DialogTitle>
          <DialogDescription>Cada autorización vence a los 30 días. Revoca las que ya no uses.</DialogDescription>
        </DialogHeader>
        {connections === null && !error ? (
          <SkeletonStatus label="Cargando conexiones" className="space-y-2">
            {[0, 1].map(i => <div key={i} className="flex h-[58px] items-center gap-3 rounded-lg border px-3"><Skeleton className="size-7" /><div className="flex-1 space-y-2"><Skeleton className="w-32" /><Skeleton className="h-3 w-44" /></div></div>)}
          </SkeletonStatus>
        ) : connections && connections.length === 0 ? (
          <p className="rounded-lg border border-dashed px-4 py-6 text-center text-sm text-muted-foreground">No hay conexiones activas.</p>
        ) : connections && (
          <ul className="max-h-[50vh] space-y-2 overflow-y-auto pr-1">
            {connections.map(c => (
              <li key={c.id} className="flex items-center gap-3 rounded-lg border px-3 py-2.5">
                <div className="rounded-md bg-primary/10 p-1.5 text-primary"><Bot className="h-4 w-4" aria-hidden="true" /></div>
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-medium">ChatGPT <span className="font-normal text-muted-foreground">· {c.scopes?.includes('expenses:write') ? 'Lectura y escritura' : 'Solo lectura'}</span></p>
                  <p className="text-xs text-muted-foreground">Conectado {formatDate(c.created_at)} · vence {formatDate(c.expires_at)}</p>
                </div>
                {confirming === c.id ? (
                  <div className="flex shrink-0 gap-1">
                    <Button variant="ghost" size="sm" disabled={busy === c.id} onClick={() => setConfirming(null)}>No</Button>
                    <Button variant="destructive" size="sm" loading={busy === c.id} onClick={() => revoke(c.id)}>{busy === c.id ? 'Revocando…' : 'Revocar'}</Button>
                  </div>
                ) : (
                  <Button variant="ghost" size="sm" className="shrink-0 text-destructive hover:text-destructive" disabled={busy !== null} onClick={() => setConfirming(c.id)}>Revocar</Button>
                )}
              </li>
            ))}
          </ul>
        )}
        {(error || query.error) && <p className="text-xs text-destructive" role="alert">{error || 'No se pudieron cargar las conexiones. Intenta nuevamente.'}</p>}
      </DialogContent>
    </Dialog>
  )
}
