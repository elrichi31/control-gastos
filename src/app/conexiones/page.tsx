"use client"

import { useState } from 'react'
import { RefreshCw } from 'lucide-react'
import { PageShell, PageHeader } from '@/components/ui/page-layout'
import { PageTitle } from '@/components/layout/PageTitle'
import { Card } from '@/components/ui/card'
import { Skeleton, SkeletonStatus } from '@/components/ui/skeleton'
import { Button } from '@/components/ui/button'
import { McpStatusCard } from '@/components/conexiones/McpStatusCard'
import { SessionSecurity } from '@/components/conexiones/SessionSecurity'
import { DeleteAccount } from '@/components/conexiones/DeleteAccount'
import { useRemoteQuery } from '@/hooks/useRemoteData'
import { queryKeys } from '@/lib/query/client'
import { fetchMcpStatus } from '@/services/mcp-status'

export default function ConnectionsPage() {
  const query = useRemoteQuery([...queryKeys.connections, 'status'], fetchMcpStatus)
  const status = query.error ? undefined : query.data
  const loading = query.isPending
  const error = query.error ? 'No se pudo verificar MCP. Intenta nuevamente.' : ''
  const [copyMessage, setCopyMessage] = useState('')
  const refresh = () => { setCopyMessage(''); void query.refetch() }
  async function copyUrl() {
    if (!status?.endpoint) return
    try { await navigator.clipboard.writeText(status.endpoint); setCopyMessage('URL copiada') }
    catch { setCopyMessage('No se pudo copiar. Puedes seleccionar la URL manualmente.') }
  }
  return (
    <PageShell>
      <PageTitle customTitle="Conexiones - BethaSpend" />
      <PageHeader title="Conexiones" description="Estado del servidor MCP y autorizaciones de tu cuenta."
        actions={<Button variant="outline" size="sm" loading={query.isFetching} onClick={refresh}><RefreshCw aria-hidden="true" />Actualizar</Button>} />
      <div className="grid items-start gap-4 lg:grid-cols-2">
        <div className="space-y-4">
        {loading ? <SkeletonStatus label="Consultando estado MCP"><Card className="h-80 sm:h-[264px] space-y-5 p-5"><div className="flex items-center gap-3"><Skeleton className="size-9" /><div className="space-y-2"><Skeleton className="w-40" /><Skeleton className="h-3 w-24" /></div></div><div className="space-y-2"><Skeleton className="w-32" /><Skeleton className="h-3 w-64 max-w-full" /></div><Skeleton className="h-12 w-full rounded-lg" /><Skeleton className="h-9 w-44 rounded-lg" /></Card></SkeletonStatus> : status ? <McpStatusCard status={status} onCopy={copyUrl} onChanged={refresh} /> : <div className="rounded-xl border border-destructive/40 bg-destructive/10 p-4 text-sm text-destructive" role="alert">{error}</div>}
        {copyMessage && <p className="mt-3 text-xs text-muted-foreground" role="status">{copyMessage}</p>}
        </div>
        <div className="space-y-4">
          <SessionSecurity />
          <DeleteAccount />
        </div>
      </div>
    </PageShell>
  )
}
