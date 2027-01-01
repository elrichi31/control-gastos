import type { CatalogItem, CatalogKind } from '@/lib/catalog'

const PATHS: Record<CatalogKind, string> = { categoria: '/api/categorias', metodo_pago: '/api/metodos_pago' }
export type CatalogUsage = { gastos: number; recurrentes: number; presupuestos: number }

/** La opción tiene datos: hay que elegir a cuál pasarlos antes de eliminarla. */
export class CatalogInUseError extends Error {
  constructor(message: string, readonly usage: CatalogUsage) { super(message) }
}

async function send<T>(url: string, method: string, body?: unknown): Promise<T> {
  // La cabecera va siempre: el servidor responde 415 si un DELETE sin cuerpo llega sin ella.
  const response = await fetch(url, { method, headers: { 'Content-Type': 'application/json' }, ...(body ? { body: JSON.stringify(body) } : {}) })
  const data = await response.json().catch(() => null)
  if (response.ok) return data
  const message = data?.error ?? 'No se pudo guardar el cambio. Vuelve a intentar.'
  throw data?.en_uso ? new CatalogInUseError(message, data.en_uso) : new Error(message)
}

export const createCatalogItem = (kind: CatalogKind, nombre: string) => send<CatalogItem>(PATHS[kind], 'POST', { nombre })
export const renameCatalogItem = (kind: CatalogKind, id: number, nombre: string) => send<CatalogItem>(`${PATHS[kind]}/${id}`, 'PUT', { nombre })
export const deleteCatalogItem = (kind: CatalogKind, id: number, moveTo?: number) => send<{ success: true }>(`${PATHS[kind]}/${id}${moveTo ? `?mover_a=${moveTo}` : ''}`, 'DELETE')
