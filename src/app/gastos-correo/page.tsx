"use client"

import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Check, Inbox, Globe, Pencil, RefreshCw, Repeat, Search, X } from 'lucide-react'
import { toast } from "sonner"
import { PageShell, PageHeader } from '@/components/ui/page-layout'
import { PageTitle } from '@/components/layout/PageTitle'
import { ActionMenu } from '@/components/ui/action-menu'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { RowsSkeleton, Skeleton, SkeletonStatus } from '@/components/ui/skeleton'
import { Spinner } from '@/components/ui/spinner'
import { Input } from '@/components/ui/input'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Tabs, TabsList, TabsTrigger, TabsContent } from '@/components/ui/tabs'
import { getSessionEmailReviewQueue, type ReviewJob } from '@/lib/email-review-queue'
import { REVIEW_PAGE_SIZE as PAGE_SIZE } from '@/lib/email-review-page'
import { ForeignTaxInline } from '@/components/gastos/ForeignTaxField'
import { computeForeignTax, emptyForeignTax, validateForeignTax, type ForeignTaxState } from '@/lib/foreign-tax'
import { useExpenseCatalogs } from '@/hooks/useExpenseQueries'
import { useRemoteQuery, useRemoteMutation } from '@/hooks/useRemoteData'
import { queryKeys } from '@/lib/query/client'
import { useQueryClient } from '@tanstack/react-query'
import { invalidateExpenseData } from '@/lib/query/client'
import { formatDate, formatMoney } from '@/lib/utils'
import { acceptEmailImports, fetchEmailImportPage, saveEmailAlias, syncEmailImport, updateEmailImport } from '@/services/email-import'
import { looksShared, type Candidate, type RecurringMatch } from '@/lib/email-matches'
import styles from './review.module.css'

type Coincidencia = Candidate
type Pendiente = { id: number; tipo: 'gasto' | 'ingreso'; origen: string; fecha: string; descripcion: string; descripcion_original?: string; destinatario?: string | null; alias?: string; monto: number; categoria_id: number | null; coincidencias: Coincidencia[]; enlazables?: Coincidencia[] }
type Tab = 'nuevos' | 'duplicados' | 'recibidos'
type PageMeta = { counts: Record<Tab, number>; total: number; page: number; pages: number }
const tabOf = (p: Pendiente, otros: Set<number>): Tab => p.tipo === 'ingreso' ? 'recibidos' : p.coincidencias.length && !otros.has(p.id) ? 'duplicados' : 'nuevos'
const selectClass = 'h-11 w-full min-w-0 cursor-pointer rounded-lg border border-input bg-card px-2.5 text-base shadow-xs transition-colors hover:border-muted-foreground/50 disabled:cursor-not-allowed disabled:opacity-50 sm:h-10 dark:[color-scheme:dark] focus-visible:outline-2 focus-visible:outline-ring sm:text-[13px]'
const half = (n: number) => Math.round(n * 50) / 100

export default function EmailExpensesPage() {
  const queryClient = useQueryClient()
  const refreshExpenses = useCallback(() => invalidateExpenseData(queryClient), [queryClient])
  const [selected, setSelected] = useState<Set<number>>(new Set())
  const [categoriaPor, setCategoriaPor] = useState<Record<number, number>>({})
  const [mitadPor, setMitadPor] = useState<Record<number, boolean>>({})
  const [elegidoPor, setElegidoPor] = useState<Record<number, number>>({})
  const [noEsDuplicado, setNoEsDuplicado] = useState<Set<number>>(new Set())
  const [message, setMessage] = useState('')
  const [jobs, setJobs] = useState<ReviewJob[]>([])
  const [tab, setTab] = useState<Tab>('nuevos')
  const [search, setSearch] = useState('')
  const [page, setPage] = useState(1)
  const [query, setQuery] = useState('')
  const [aliasSaving, setAliasSaving] = useState<string | null>(null)
  const [descriptionDrafts, setDescriptionDrafts] = useState<Record<number, string>>({})
  const [exteriorPor, setExteriorPor] = useState<Record<number, ForeignTaxState>>({})
  const [editing, setEditing] = useState<number | null>(null)
  const [updatePrice, setUpdatePrice] = useState<Record<string, boolean>>({})
  const [keepAmount, setKeepAmount] = useState<Record<string, boolean>>({})
  const [linking, setLinking] = useState<number | null>(null)
  const [linkRule, setLinkRule] = useState<number | null>(null)
  const mounted = useRef(true)
  const queue = useRef<ReturnType<typeof getSessionEmailReviewQueue> | null>(null)
  const review = useRemoteQuery([...queryKeys.email, 'page', tab, page, query, [...noEsDuplicado].sort((a,b) => a-b)], signal => fetchEmailImportPage<Pendiente>({ tab, page, query, otros: noEsDuplicado }, signal), { keepPrevious: true })
  const catalogs = useExpenseCatalogs()
  const pendientes = useMemo(() => review.data?.pendientes ?? [], [review.data])
  const categorias = catalogs.data?.categories ?? []
  const enabled = review.data ? review.data.enabled === true : null
  const meta: PageMeta | null = review.data?.counts ? { counts: review.data.counts, total: review.data.total, page: review.data.page, pages: review.data.pages } : null
  const loading = review.isFetching
  const loadError = review.error?.message ?? catalogs.error?.message ?? ''
  const load = useCallback(() => Promise.all([queryClient.invalidateQueries({ queryKey: queryKeys.email }), queryClient.invalidateQueries({ queryKey: queryKeys.catalogs })]), [queryClient])
  const aliasMutation = useRemoteMutation(({ id, alias, destinatario }: { id: number; alias: string; destinatario: string }) => saveEmailAlias(id, alias, destinatario), [queryKeys.email])
  // Serial queue reconciles once per drained batch, not after each write.
  const reviewMutation = useRemoteMutation(({ payload, countKey, signal }: { payload: object; countKey: 'aceptados' | 'descartados' | 'vinculados'; signal: AbortSignal }) => updateEmailImport(payload, countKey, signal), [])
  const syncMutation = useRemoteMutation(syncEmailImport, [queryKeys.email, queryKeys.expenses, queryKeys.recurring, queryKeys.monthPlan, queryKeys.forecast, queryKeys.budgets])
  const syncing = syncMutation.isPending

  if (!queue.current) queue.current = getSessionEmailReviewQueue(job => {
      const id = `correo-${job.id}`
      if (job.status === 'queued' || job.status === 'saving') toast.loading(`${job.status === 'queued' ? 'En cola' : 'Guardando'} · ${job.label}`, { id })
      else if (job.status === 'success') toast.success(job.label, { id, duration: 3500 })
      else toast.error(`${job.label}: ${job.error}`, { id, duration: 7000 })
  }, queryClient, () => { void refreshExpenses() }, () => { queue.current?.snapshot().forEach(job => toast.dismiss(`correo-${job.id}`)) })
  useEffect(() => {
    mounted.current = true
    return queue.current!.subscribe({
      onChange: next => { if (mounted.current) setJobs(next) },
      // One reconciliation per drained batch, not a slow full read after every click.
      // Aceptar o vincular movimientos cambia los gastos: el store compartido se vuelve a descargar una vez por lote.
    })
  }, [load, refreshExpenses])

  useEffect(() => {
    mounted.current = true
    return () => { mounted.current = false }
  }, [])
  useEffect(() => {
    // Mientras llega la página pedida se ve la anterior: no debe devolver el paginador ni tocar la selección.
    if (!review.data || review.isPlaceholderData) return
    if (review.data.page && review.data.page !== page) setPage(review.data.page)
    const available = new Set(review.data.pendientes.map(p => p.id))
    setSelected(previous => new Set([...previous].filter(id => available.has(id))))
  }, [review.data, review.isPlaceholderData, page])
  useEffect(() => {
    const timer = setTimeout(() => { setQuery(search.trim()); setPage(1) }, 300)
    return () => clearTimeout(timer)
  }, [search])

  const inFlight = jobs.filter(job => job.status === 'queued' || job.status === 'saving').length
  const hidden = useMemo(() => new Set(jobs.filter(job => job.status !== 'error').map(job => job.id)), [jobs])
  const errors = new Map(jobs.filter(job => job.status === 'error').map(job => [job.id, job.error]))
  const { duplicados, recibidos, nuevos } = useMemo(() => {
    const visible = pendientes.filter(p => !hidden.has(p.id))
    return {
      duplicados: visible.filter(p => p.tipo === 'gasto' && p.coincidencias.length && !noEsDuplicado.has(p.id)),
      recibidos: visible.filter(p => p.tipo === 'ingreso'),
      nuevos: visible.filter(p => p.tipo === 'gasto' && (!p.coincidencias.length || noEsDuplicado.has(p.id))),
    }
  }, [pendientes, hidden, noEsDuplicado])
  const groups = { nuevos, duplicados, recibidos }
  // Contador del servidor menos lo que ya se está guardando en esta página.
  const tabCount = (value: Tab) => meta ? meta.counts[value] - pendientes.filter(p => hidden.has(p.id) && tabOf(p, noEsDuplicado) === value).length : groups[value].length
  const goTo = (next: Tab) => { setTab(next); setPage(1) }
  const matchesSearch = (p: Pendiente) => `${p.descripcion} ${p.descripcion_original ?? ''} ${p.origen} ${p.fecha}`.toLocaleLowerCase('es').includes(search.trim().toLocaleLowerCase('es'))
  const rows = groups[tab].filter(matchesSearch)
  const chosen = nuevos.filter(p => selected.has(p.id))
  const visibleNew = nuevos.filter(matchesSearch)
  const allSelected = visibleNew.length > 0 && visibleNew.every(p => selected.has(p.id))
  const exterior = (p: Pendiente) => exteriorPor[p.id] ?? emptyForeignTax()
  const parte = (p: Pendiente) => mitadPor[p.id] ? half(p.monto) : p.monto
  // Mismo cálculo que hace el servidor al aceptar: tu parte + impuestos del exterior.
  const aGuardar = (p: Pendiente) => computeForeignTax(parte(p), exterior(p))
  const total = chosen.reduce((sum, p) => sum + aGuardar(p).total, 0)
  const category = (p: Pendiente) => categoriaPor[p.id] ?? p.categoria_id
  const validCategory = (p: Pendiente) => categorias.some(c => c.id === category(p))
  const saveAs = (p: Pendiente) => descriptionDrafts[p.id] ?? p.descripcion
  const validDescription = (p: Pendiente) => saveAs(p).trim().length > 0 && saveAs(p).trim().length <= 200
  const canAccept = (p: Pendiente) => validCategory(p) && validDescription(p) && !validateForeignTax(exterior(p)) && aliasSaving === null

  // Recordar (alias = nombre escrito) u olvidar (alias = '') el nombre para este destinatario.
  async function saveAlias(p: Pendiente, alias: string) {
    if (!p.destinatario || syncing || inFlight || aliasSaving !== null) return
    setAliasSaving(p.destinatario)
    try {
      await aliasMutation.mutateAsync({ id: p.id, alias, destinatario: p.destinatario })
      if (!mounted.current) return
      if (!alias) setDescriptionDrafts(prev => { const next = { ...prev }; delete next[p.id]; return next })
      toast.success(alias ? 'Nombre recordado para próximas transferencias' : 'Nombre olvidado')
    } catch (cause) { toast.error((cause as Error).message || 'No se pudo guardar el alias.') }
    finally { if (mounted.current) setAliasSaving(null) }
  }

  function enqueue(p: Pendiente, payload: object, countKey: 'aceptados' | 'descartados' | 'vinculados', label: string) {
    if (syncing) return
    const added = queue.current!.enqueue({ id: p.id, label, execute: async (sessionSignal) => {
      const controller = new AbortController()
      const timeout = setTimeout(() => controller.abort(), 120000)
      try {
        await reviewMutation.mutateAsync({ payload, countKey, signal: sessionSignal ? AbortSignal.any([controller.signal, sessionSignal]) : controller.signal })
      } finally { clearTimeout(timeout) }
    } })
    if (added) {
      setSelected(prev => { const next = new Set(prev); next.delete(p.id); return next })
    }
  }
  const acceptItem = (p: Pendiente) => ({ id: p.id, categoria_id: category(p), ...(descriptionDrafts[p.id] !== undefined ? { descripcion: saveAs(p).trim() } : {}), ...(mitadPor[p.id] ? { monto: half(p.monto) } : {}), ...(exterior(p).enabled ? { impuestos: { selected: exterior(p).selected, customRate: exterior(p).customRate } } : {}) })
  function aceptar(list: Pendiente[]) {
    const ready = list.filter(canAccept)
    if (syncing || !ready.length) return
    if (ready.length === 1) return enqueue(ready[0], { aceptar: [acceptItem(ready[0])] }, 'aceptados', `Gasto registrado · ${saveAs(ready[0]).trim()}`)
    // Una sola petición para toda la selección en vez de una por movimiento.
    const items = new Map(ready.map(p => [p.id, acceptItem(p)]))
    const added = queue.current!.enqueueGroup(ready.map(p => ({ id: p.id, label: `Gasto registrado · ${saveAs(p).trim()}` })), ids => async (sessionSignal) => {
      const controller = new AbortController()
      const timeout = setTimeout(() => controller.abort(), 120000)
      try {
        return await acceptEmailImports(ids.map(id => items.get(id)!), sessionSignal ? AbortSignal.any([controller.signal, sessionSignal]) : controller.signal)
      } finally { clearTimeout(timeout) }
    })
    if (added.length) setSelected(prev => { const next = new Set(prev); added.forEach(id => next.delete(id)); return next })
  }
  const descartar = (p: Pendiente) => enqueue(p, { descartar: [p.id] }, 'descartados', `Descartado · ${p.descripcion}`)
  const matchKey = (p: Pendiente, r: RecurringMatch) => `${p.id}:${r.id}:${r.fecha}`
  const keeps = (p: Pendiente, r: RecurringMatch) => r.diferencia !== 0 && (keepAmount[matchKey(p, r)] ?? looksShared(r))
  const updates = (p: Pendiente, r: RecurringMatch) => r.diferencia !== 0 && !keeps(p, r) && !!updatePrice[matchKey(p, r)]
  function confirmarCobro(p: Pendiente, c: Coincidencia, manual = false) {
    const r = c.recurrente!
    enqueue(p, { recurrente: { id: p.id, recurrente_id: r.id, fecha: r.fecha, esperado: r.esperado, actualizar_precio: updates(p, r), ...(keeps(p, r) ? { mantener_monto: true } : {}), ...(manual ? { manual: true } : {}) } }, 'vinculados', `Cobrado${updates(p, r) ? ' y precio actualizado' : ''} · ${c.gasto.descripcion}`)
  }
  /** Qué se cobró frente a lo esperado, y qué hacer si no coincide. */
  const cobro = (p: Pendiente, c: Coincidencia) => {
    const r = c.recurrente!, key = matchKey(p, r)
    return <div className="mt-2 space-y-1.5 text-xs">
      <p className="font-medium">Recurrente del {formatDate(r.fecha)}</p>
      <p className="text-muted-foreground">Esperado {formatMoney(r.esperado)} · Tarjeta {formatMoney(r.cobrado)}{r.impuestos ? ' (sin impuestos)' : ''}</p>
      {keeps(p, r) ? <p className="font-medium">Se queda en {formatMoney(c.gasto.monto)}</p>
        : <p className={r.diferencia ? 'font-medium' : 'text-muted-foreground'}>{r.diferencia > 0 ? `Subió ${formatMoney(r.diferencia)}` : r.diferencia < 0 ? `Bajó ${formatMoney(-r.diferencia)}` : 'Sin cambio de precio'}</p>}
      {r.impuestos && !keeps(p, r) && <p className="text-muted-foreground">Total con tus impuestos: {formatMoney(r.total)}</p>}
      {r.diferencia !== 0 && <label className="flex min-h-11 cursor-pointer items-center gap-2 sm:min-h-8"><input type="checkbox" className="h-4 w-4 shrink-0 accent-primary" aria-label={`Mantener mi monto de ${c.gasto.descripcion}`} disabled={syncing} checked={keeps(p, r)} onChange={e => setKeepAmount(prev => ({ ...prev, [key]: e.target.checked }))} />Mantener mi monto (es compartido)</label>}
      {r.diferencia !== 0 && !keeps(p, r) && <label className="flex min-h-11 cursor-pointer items-center gap-2 sm:min-h-8"><input type="checkbox" className="h-4 w-4 shrink-0 accent-primary" aria-label={`Actualizar próximos cobros de ${c.gasto.descripcion}`} disabled={syncing} checked={updates(p, r)} onChange={e => setUpdatePrice(prev => ({ ...prev, [key]: e.target.checked }))} />Usar este precio en próximos cobros</label>}
    </div>
  }
  // Sincronizar lee solo lo reciente; "Revisar todo" vuelve a leer desde enero (más lento).
  async function sync(completo = false) {
    if (syncing || queue.current!.pendingCount() || aliasSaving !== null) return
    setMessage('')
    const id = toast.loading(completo ? 'Revisando todo el correo desde enero…' : 'Buscando movimientos nuevos…')
    try {
      const body = await syncMutation.mutateAsync(completo)
      const desde = !completo && body.desde ? ` (desde ${body.desde})` : ''
      toast.success(body.nuevos ? `${body.nuevos} movimientos nuevos${desde}.` : `No hay movimientos nuevos${desde}.`, { id })
      await load()
    } catch (cause) { toast.error((cause as Error).message || 'No se pudo conectar.', { id }) }

  }
  const toggle = (id: number) => setSelected(prev => { const next = new Set(prev); if (next.has(id)) next.delete(id); else next.add(id); return next })
  const description = { nuevos: 'Elige la categoría y registra solo los gastos que correspondan.', duplicados: 'Confirma duplicados o cobros recurrentes sin crear otro gasto.', recibidos: 'Descuenta una devolución de un gasto existente o descártala.' }

  return (
    <PageShell fill>
      <PageTitle customTitle="Correo - BethaSpend" />
      <PageHeader title="Correo" description="Revisa tus movimientos antes de registrarlos."
        actions={<div className="flex flex-wrap items-center gap-2">
          <Button variant="ghost" size="sm" className="text-muted-foreground" title="Vuelve a leer todo el correo desde enero, por ejemplo después de agregar un banco nuevo. Tarda más." disabled={enabled !== true || syncing || inFlight > 0 || aliasSaving !== null} onClick={() => sync(true)}>Revisar todo</Button>
          <Button variant="outline" loading={syncing} disabled={enabled !== true || inFlight > 0 || aliasSaving !== null} onClick={() => sync()}><RefreshCw aria-hidden="true" />{syncing ? 'Sincronizando…' : 'Sincronizar'}</Button>
        </div>} />
      {loadError && <div className="mb-4 flex flex-wrap items-center gap-3 rounded-lg border border-destructive/30 p-3" role="alert"><p className="min-w-0 flex-1 text-sm">{loadError}</p><Button variant="outline" size="sm" disabled={inFlight > 0 || syncing} onClick={() => void load()}>Reintentar</Button></div>}
      {message && <p className="mb-4 text-sm" role="status">{message}</p>}
      {enabled === false ? <Empty title="Correo no habilitado" text="La importación desde Yahoo no está habilitada para esta cuenta." /> : enabled === null ? (
        !loadError && <SkeletonStatus label="Cargando movimientos…">
          <div className="flex flex-col gap-3 sm:flex-row sm:justify-between"><Skeleton className="h-12 w-full rounded-lg sm:w-80" /><Skeleton className="h-11 w-full rounded-lg sm:h-10 sm:w-60" /></div>
          <div className="flex h-12 items-center"><Skeleton className="h-3 w-72 max-w-full" /></div>
          <MovementsSkeleton />
        </SkeletonStatus>
      ) : <Tabs value={tab} onValueChange={value => goTo(value as Tab)} className="lg:fill-y">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <TabsList aria-label="Clasificación de movimientos" className="grid h-auto w-full grid-cols-3 sm:h-auto sm:w-auto">
            {([['nuevos', 'Nuevos'], ['duplicados', 'Duplicados'], ['recibidos', 'Recibidos']] as const).map(([value, label]) => (
              <TabsTrigger key={value} value={value} data-review-tab className="min-h-10 min-w-0 gap-1.5 px-2 text-xs sm:px-3 sm:text-[13px]"><span>{label}</span><span className="rounded bg-muted px-1.5 text-[11px] tabular-nums text-muted-foreground">{tabCount(value)}</span></TabsTrigger>
            ))}
          </TabsList>
          <div className="relative w-full sm:max-w-60"><Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" /><Input aria-label="Buscar movimientos" placeholder="Buscar movimiento…" value={search} onChange={event => setSearch(event.target.value)} className="pl-9 text-base sm:text-[13px]" /></div>
        </div>
        <div className="flex min-h-12 flex-wrap items-center justify-between gap-2 py-3">
          <p className="text-[13px] text-muted-foreground">{description[tab]}</p>
          {inFlight > 0 && <span className="inline-flex items-center gap-1.5 text-xs" role="status"><Spinner className="size-3.5" />{inFlight} en cola · no cierres esta pestaña</span>}
        </div>
        {(['nuevos', 'duplicados', 'recibidos'] as const).map(value => <TabsContent key={value} value={value} className="mt-0 lg:fill-y">
          {value === tab && <>
            {tab === 'nuevos' && rows.length > 0 && <div className="mb-3 flex flex-wrap items-center gap-2 rounded-xl border bg-card px-4 py-2">
              <label className="mr-auto flex min-h-11 max-sm:w-full cursor-pointer items-center gap-2.5 text-[13px] sm:min-h-9"><input type="checkbox" className="h-4 w-4 accent-primary" aria-label="Seleccionar todos los nuevos visibles" checked={allSelected} disabled={syncing} onChange={() => setSelected(prev => { const next = new Set(prev); visibleNew.forEach(p => allSelected ? next.delete(p.id) : next.add(p.id)); return next })} />{chosen.length ? `${chosen.length} seleccionados · ${formatMoney(total)}` : 'Seleccionar visibles'}</label>
              <Button size="sm" className="max-sm:flex-1" disabled={syncing || !chosen.length || chosen.some(p => !canAccept(p))} onClick={() => aceptar(chosen)}>Aceptar selección</Button>
              <Button size="sm" variant="outline" className="max-sm:flex-1" disabled={syncing || !chosen.length} onClick={() => chosen.forEach(descartar)}>Descartar selección</Button>
            </div>}
            {!rows.length && loading ? <SkeletonStatus label="Cargando movimientos…"><MovementsSkeleton /></SkeletonStatus> : !rows.length ? <Empty title={search ? 'Sin coincidencias' : inFlight ? 'Guardando tus decisiones' : gruposEmpty(tab)} text={search ? 'Prueba con otra descripción, fecha o banco.' : inFlight ? 'Puedes cambiar de clasificación mientras terminan de guardarse.' : 'Los movimientos de esta clasificación aparecerán aquí.'} /> : (
              <div key={`${tab}-${page}`} className={`${styles.wrap} transition-opacity ${loading ? 'opacity-60' : ''}`} aria-busy={loading}><table className={styles.table} data-classification={tab}>
                <caption className="sr-only">Movimientos de correo: {tab}</caption>
                <thead><tr>{tab === 'nuevos' && <th scope="col"><span className="sr-only">Selección</span></th>}<th scope="col">Movimiento</th>{tab === 'nuevos' ? <><th scope="col">Categoría</th><th scope="col">Tu parte</th></> : <th scope="col">{tab === 'duplicados' ? 'Gasto existente' : 'Descontar de'}</th>}<th scope="col" className="text-right">Importe</th><th scope="col">Acciones</th></tr></thead>
                <tbody>{rows.map(p => {
                  const elegido = p.coincidencias.find(c => c.gasto.id === elegidoPor[p.id]) ?? p.coincidencias[0]
                  const recurring = elegido?.recurrente
                  return <tr key={p.id}>
                    {tab === 'nuevos' && <td className={styles.selection}><label className="inline-flex min-h-11 min-w-6 items-center"><input type="checkbox" className="h-4 w-4 accent-primary" disabled={syncing} checked={selected.has(p.id)} onChange={() => toggle(p.id)} aria-label={`Seleccionar ${p.descripcion}`} /></label></td>}
                    <td data-label="Movimiento" className={styles.movement}>
                      <p className="font-medium text-foreground break-words">{tab === 'nuevos' ? saveAs(p) || 'Sin nombre' : p.descripcion}</p>
                      {tab === 'nuevos' ? (saveAs(p).trim() !== (p.descripcion_original ?? p.descripcion) && <p className="mt-1 break-words text-xs text-muted-foreground">{p.descripcion_original ?? p.descripcion}</p>) : p.alias && <p className="mt-1 break-words text-xs text-muted-foreground">{p.descripcion_original}</p>}
                      <p className="mt-1 flex flex-wrap items-center gap-1.5 text-xs text-muted-foreground"><span className="tabular-nums">{formatDate(p.fecha)}</span><span className="rounded-md border bg-muted/50 px-1.5 text-[11px] leading-4">{p.origen}</span>{tab === 'nuevos' && exterior(p).enabled && <span className="inline-flex items-center gap-1 rounded-md border border-primary/40 bg-primary/10 px-1.5 text-[11px] leading-4 text-foreground"><Globe className="h-3 w-3" aria-hidden="true" />Exterior</span>}</p>
                      {tab === 'nuevos' && !validDescription(p) && <p className="mt-1 text-xs text-destructive">Escribe un nombre de entre 1 y 200 caracteres.</p>}
                      {errors.get(p.id) && <p className="mt-2 text-xs text-destructive" role="alert">{errors.get(p.id)}</p>}
                    </td>
                    {tab === 'nuevos' ? <>
                      <td data-label="Categoría"><select className={selectClass} disabled={syncing} aria-label={`Categoría de ${p.descripcion}`} value={category(p) ?? ''} onChange={e => setCategoriaPor(prev => ({ ...prev, [p.id]: Number(e.target.value) }))}><option value="" disabled>Elegir categoría</option>{categorias.map(c => <option key={c.id} value={c.id}>{c.nombre}</option>)}</select></td>
                      <td data-label="Tu parte"><select className={selectClass} disabled={syncing} aria-label={`Parte de ${p.descripcion}`} value={mitadPor[p.id] ? 'mitad' : 'todo'} onChange={e => setMitadPor(prev => ({ ...prev, [p.id]: e.target.value === 'mitad' }))}><option value="todo">Total</option><option value="mitad">Mitad</option></select></td>
                    </> : <td data-label={tab === 'duplicados' ? 'Gasto existente' : 'Descontar de'} className={styles.match}>
                      {elegido ? <>
                        <select className={selectClass} disabled={syncing} aria-label={`Gasto existente para ${p.descripcion}`} value={elegido.gasto.id} onChange={e => setElegidoPor(prev => ({ ...prev, [p.id]: Number(e.target.value) }))}>{p.coincidencias.map(c => <option key={c.gasto.id} value={c.gasto.id}>{c.gasto.descripcion} · {formatMoney(c.gasto.monto)}</option>)}</select>
                        {recurring ? cobro(p, elegido) : <p className="mt-1.5 text-xs text-muted-foreground">{elegido.gasto.fecha}{tab === 'recibidos' ? ` · Quedará en ${formatMoney(elegido.gasto.monto - p.monto)}` : ` · ${elegido.kind === 'mitad' ? 'Registraste la mitad' : 'Mismo monto'} · ${elegido.dias ? `${elegido.dias} día(s) de diferencia` : 'Mismo día'}`}</p>}
                        {tab === 'duplicados' && !recurring && <details className="mt-1 text-xs text-muted-foreground"><summary className="cursor-pointer py-1 hover:text-foreground">Ver comparación</summary><p className="py-1 break-words">{elegido.gasto.descripcion}{elegido.gasto.categoria ? ` · ${elegido.gasto.categoria.nombre}` : ''}. {elegido.veredicto === 'encaja' ? 'El comercio encaja con tu descripción.' : elegido.veredicto === 'desconocido' ? 'El correo no especifica qué se compró.' : 'Coincidencia por fecha e importe; confirma antes de vincular.'}</p></details>}
                      </> : <p className="text-xs text-muted-foreground">No hay un gasto compatible de los últimos 20 días.</p>}
                    </td>}
                    <td data-label={tab === 'recibidos' ? 'Recibido' : 'Importe'} className={styles.amount}><span className="font-semibold tabular-nums">{tab === 'recibidos' ? '+' : ''}{formatMoney(tab === 'nuevos' ? aGuardar(p).total : p.monto)}</span>{tab === 'nuevos' && mitadPor[p.id] && <span className="mt-0.5 block text-xs text-muted-foreground">de {formatMoney(p.monto)}</span>}{tab === 'nuevos' && aGuardar(p).taxTotal > 0 && <span className="mt-0.5 block text-xs text-muted-foreground">incl. {formatMoney(aGuardar(p).taxTotal)} imp.</span>}</td>
                    <td data-label="Acciones" className={styles.actions}>
                      <div className={`flex items-center gap-1.5 ${tab === 'nuevos' ? '' : 'flex-wrap'}`}>
                        {tab === 'nuevos' ? <>
                          <Button size="sm" disabled={syncing || !canAccept(p)} aria-label={`Aceptar ${p.descripcion}`} onClick={() => aceptar([p])}><Check aria-hidden="true" />Aceptar</Button>
                          <ActionMenu label={`Más acciones de ${saveAs(p)}`} disabled={syncing} items={[{ label: 'Editar detalles', icon: Pencil, onSelect: () => setEditing(p.id) }, ...(p.enlazables?.length ? [{ label: 'Es un gasto recurrente', icon: Repeat, onSelect: () => { setLinkRule(null); setLinking(p.id) } }] : []), { label: 'Descartar', icon: X, onSelect: () => descartar(p), destructive: true }]} />
                        </> : <>
                          {elegido && (recurring ? <Button size="sm" disabled={syncing} aria-label={`Confirmar cobro de ${elegido.gasto.descripcion}`} onClick={() => confirmarCobro(p, elegido)}><Check aria-hidden="true" />Marcar cobrado</Button> : <Button size="sm" className="min-h-11 sm:min-h-0" disabled={syncing || (tab === 'recibidos' && elegido.gasto.monto <= p.monto)} onClick={() => enqueue(p, { vincular: [{ id: p.id, gasto_id: elegido.gasto.id }] }, 'vinculados', `${tab === 'duplicados' ? 'Vinculado sin duplicar' : 'Devolución descontada'} · ${p.descripcion}`)}>{tab === 'duplicados' ? 'Es el mismo' : 'Descontar'}</Button>)}
                          {tab === 'duplicados' ? <Button size="sm" variant="outline" disabled={syncing} onClick={() => { setNoEsDuplicado(prev => new Set(prev).add(p.id)); goTo('nuevos') }}>Es otro gasto</Button> : null}
                          <Button size="sm" variant="ghost" className="text-muted-foreground hover:bg-destructive/10 hover:text-destructive sm:min-h-0" disabled={syncing} onClick={() => descartar(p)}>Descartar</Button>
                        </>}
                      </div>
                    </td>
                  </tr>
                })}</tbody>
              </table></div>
            )}
            {meta && meta.pages > 1 && <nav aria-label="Paginación" className="mt-3 flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground">
              <span className="tabular-nums">{(meta.page - 1) * PAGE_SIZE + 1}–{Math.min(meta.page * PAGE_SIZE, meta.total)} de {meta.total}</span>
              <div className="flex items-center gap-2">
                <Button size="sm" variant="outline" disabled={meta.page <= 1 || loading} onClick={() => setPage(meta.page - 1)}>Anterior</Button>
                <span className="tabular-nums">Página {meta.page} de {meta.pages}</span>
                <Button size="sm" variant="outline" disabled={meta.page >= meta.pages || loading} onClick={() => setPage(meta.page + 1)}>Siguiente</Button>
              </div>
            </nav>}
          </>}
        </TabsContent>)}
      </Tabs>}
      {(() => {
        const p = pendientes.find(item => item.id === editing)
        return <Dialog open={!!p} onOpenChange={open => { if (!open) setEditing(null) }}>
          {p && <DialogContent className="max-w-md">
            <DialogHeader>
              <DialogTitle>Editar movimiento</DialogTitle>
              <DialogDescription className="break-words">{p.descripcion_original ?? p.descripcion} · {formatMoney(p.monto)}</DialogDescription>
            </DialogHeader>
            <div>
              <label htmlFor={`guardar-como-${p.id}`} className="text-sm font-medium">Nombre del gasto</label>
              <Input id={`guardar-como-${p.id}`} aria-invalid={!validDescription(p)} placeholder="Ej. Almuerzo, taxi, regalo…" maxLength={200} value={saveAs(p)} disabled={syncing} onChange={e => setDescriptionDrafts(prev => ({ ...prev, [p.id]: e.target.value }))} className="mt-1.5 w-full text-base sm:text-[13px]" />
              <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
                {!validDescription(p) ? <span className="text-destructive">Escribe un nombre de entre 1 y 200 caracteres.</span> : p.destinatario && (p.alias && saveAs(p).trim() === p.alias
                  ? <><span className="inline-flex items-center gap-1"><Check className="h-3 w-3" aria-hidden="true" />Recordado para este destinatario</span><button type="button" className="underline underline-offset-2 hover:text-foreground disabled:opacity-50" disabled={syncing || inFlight > 0 || aliasSaving !== null} onClick={() => saveAlias(p, '')}>Olvidar</button></>
                  : <button type="button" className="underline underline-offset-2 hover:text-foreground disabled:opacity-50" disabled={syncing || inFlight > 0 || aliasSaving !== null} onClick={() => saveAlias(p, saveAs(p).trim())}>{aliasSaving === p.destinatario ? <span className="inline-flex items-center gap-1.5"><Spinner className="size-3" />Guardando…</span> : 'Usar este nombre siempre para este destinatario'}</button>)}
              </div>
            </div>
            <ForeignTaxInline id={`exterior-${p.id}`} base={parte(p)} value={exterior(p)} disabled={syncing} onChange={value => setExteriorPor(prev => ({ ...prev, [p.id]: value }))} />
            <DialogFooter><Button onClick={() => setEditing(null)} disabled={!validDescription(p) || !!validateForeignTax(exterior(p))}>Listo</Button></DialogFooter>
          </DialogContent>}
        </Dialog>
      })()}
      {(() => {
        const p = pendientes.find(item => item.id === linking)
        const options = p?.enlazables ?? []
        const choice = options.find(c => c.recurrente!.id === linkRule) ?? options[0]
        return <Dialog open={!!p && !!choice} onOpenChange={open => { if (!open) setLinking(null) }}>
          {p && choice && <DialogContent className="max-w-md">
            <DialogHeader>
              <DialogTitle>Enlazar con un recurrente</DialogTitle>
              <DialogDescription className="break-words">{p.descripcion_original ?? p.descripcion} · {formatMoney(p.monto)} · {formatDate(p.fecha)}</DialogDescription>
            </DialogHeader>
            <div>
              <label htmlFor="enlazar-recurrente" className="text-sm font-medium">¿Cuál es?</label>
              <select id="enlazar-recurrente" className={`${selectClass} mt-1.5`} value={choice.recurrente!.id} onChange={e => setLinkRule(Number(e.target.value))}>{options.map(c => <option key={c.recurrente!.id} value={c.recurrente!.id}>{c.gasto.descripcion} · {formatMoney(c.gasto.monto)} · {formatDate(c.recurrente!.fecha)}</option>)}</select>
              {cobro(p, choice)}
              <p className="mt-2 text-xs text-muted-foreground">No se crea otro gasto. La próxima vez que llegue un cobro parecido, te lo sugerimos solo.</p>
            </div>
            <DialogFooter><Button disabled={syncing} onClick={() => { confirmarCobro(p, choice, true); setLinking(null) }}><Check aria-hidden="true" />Marcar cobrado</Button></DialogFooter>
          </DialogContent>}
        </Dialog>
      })()}
    </PageShell>
  )
}
const MovementsSkeleton = () => <>
  <Card className="mb-3 flex h-28 items-center px-4 sm:h-[54px]"><Skeleton className="w-40" /></Card>
  <Card className="overflow-hidden"><RowsSkeleton rows={6} wide /></Card>
</>
function gruposEmpty(tab: Tab) { return { nuevos: 'No hay gastos nuevos por revisar', duplicados: 'No hay posibles duplicados', recibidos: 'No hay transferencias recibidas' }[tab] }
function Empty({ title, text }: { title: string; text: string }) {
  return <div className="flex min-h-48 flex-col items-center justify-center gap-2 rounded-lg border border-dashed px-6 py-8 text-center"><Inbox className="mb-1 h-6 w-6 text-muted-foreground" aria-hidden="true" /><h2 className="text-sm font-medium">{title}</h2><p className="max-w-sm text-sm text-muted-foreground">{text}</p></div>
}
