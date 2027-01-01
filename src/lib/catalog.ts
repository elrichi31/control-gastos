import type { SupabaseClient } from '@supabase/supabase-js'
import { isMissingColumnError } from '@/lib/foreign-tax'

/** Coincide con el nombre de la tabla. */
export type CatalogKind = 'categoria' | 'metodo_pago'
export type CatalogItem = { id: number; nombre: string; propia: boolean }
export const MAX_CATALOG_NAME = 40
export const MAX_CUSTOM_ITEMS = 100

const key = (name: string) => name.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim()
export const sameCatalogName = (a: string, b: string) => key(a) === key(b)

/** Nombre listo para guardar, o null si no es válido. */
export function cleanCatalogName(value: unknown): string | null {
  if (typeof value !== 'string' || /[\u0000-\u001f\u007f]/.test(value)) return null
  const name = value.trim().replace(/\s+/g, ' ')
  return name.length >= 1 && name.length <= MAX_CATALOG_NAME ? name : null
}

/** Catálogo compartido más lo propio de `userId`; nunca lo de otra persona. */
export async function readCatalog(db: SupabaseClient, kind: CatalogKind, userId: string): Promise<{ data: CatalogItem[] | null; error: { code?: string } | null }> {
  const own = await db.from(kind).select('id, nombre, user_id').or(`user_id.is.null,user_id.eq.${userId}`).order('nombre', { ascending: true })
  if (!own.error) return { data: (own.data ?? []).map(({ id, nombre, user_id }) => ({ id, nombre, propia: user_id != null })), error: null }
  if (!isMissingColumnError(own.error)) return { data: null, error: own.error }
  // Sin la migración 20261021 solo existe el catálogo compartido.
  const shared = await db.from(kind).select('id, nombre').order('nombre', { ascending: true })
  return { data: shared.data?.map(({ id, nombre }) => ({ id, nombre, propia: false })) ?? null, error: shared.error }
}
