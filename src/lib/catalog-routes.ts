import { NextResponse } from 'next/server'
import { getAuthenticatedSupabaseClient } from '@/lib/auth'
import { cleanCatalogName, MAX_CATALOG_NAME, MAX_CUSTOM_ITEMS, readCatalog, sameCatalogName, type CatalogKind } from '@/lib/catalog'
import { isMissingColumnError } from '@/lib/foreign-tax'
import { parseExpenseQueryId } from '@/lib/expense-input'

const TEXT = {
  categoria: { plural: 'las categorías', repeated: 'Ya existe una categoría con ese nombre.', missing: 'Esa categoría no es tuya o ya no existe.', limit: `Puedes tener hasta ${MAX_CUSTOM_ITEMS} categorías propias.` },
  metodo_pago: { plural: 'los métodos de pago', repeated: 'Ya existe un método de pago con ese nombre.', missing: 'Ese método de pago no es tuyo o ya no existe.', limit: `Puedes tener hasta ${MAX_CUSTOM_ITEMS} métodos de pago propios.` },
}
const fail = (error: string, status: number) => NextResponse.json({ error }, { status })
type Params = { params: Promise<{ id: string }> }

export function catalogRoutes(kind: CatalogKind) {
  const text = TEXT[kind]
  const dbFailure = (error: { code?: string }) => {
    if (error.code === '23505') return fail(text.repeated, 409)
    if (isMissingColumnError(error) || ['PGRST202', '42883'].includes(error.code ?? '')) return fail('Falta aplicar la migración de categorías propias en Supabase', 503)
    console.error('[catalog] Database failure', { kind, code: error.code })
    return fail('No se pudo guardar el cambio. Vuelve a intentar.', 500)
  }
  const readName = async (request: Request) => cleanCatalogName(((await request.json().catch(() => null)) as { nombre?: unknown } | null)?.nombre)
  const invalidName = () => fail(`Escribe un nombre de hasta ${MAX_CATALOG_NAME} caracteres.`, 400)

  return {
    async GET(request: Request) {
      const { error: authError, supabase, userId } = await getAuthenticatedSupabaseClient(request)
      if (authError) return authError
      const { data, error } = await readCatalog(supabase, kind, userId)
      if (error) { console.error('[catalog] Read failure', { kind, code: error.code }); return fail(`Error al obtener ${text.plural}`, 500) }
      return NextResponse.json(data)
    },

    async POST(request: Request) {
      const { error: authError, supabase, userId } = await getAuthenticatedSupabaseClient(request)
      if (authError) return authError
      const nombre = await readName(request)
      if (!nombre) return invalidName()
      const { data: current, error: readError } = await readCatalog(supabase, kind, userId)
      if (readError) return dbFailure(readError)
      if (current!.some(item => sameCatalogName(item.nombre, nombre))) return fail(text.repeated, 409)
      if (current!.filter(item => item.propia).length >= MAX_CUSTOM_ITEMS) return fail(text.limit, 400)
      const { data, error } = await supabase.from(kind).insert({ nombre, user_id: userId }).select('id, nombre').single()
      if (error) return dbFailure(error)
      return NextResponse.json({ ...data, propia: true }, { status: 201 })
    },

    async PUT(request: Request, { params }: Params) {
      const { error: authError, supabase, userId } = await getAuthenticatedSupabaseClient(request)
      if (authError) return authError
      const id = parseExpenseQueryId((await params).id)
      if (!id) return fail('ID inválido', 400)
      const nombre = await readName(request)
      if (!nombre) return invalidName()
      const { data: current, error: readError } = await readCatalog(supabase, kind, userId)
      if (readError) return dbFailure(readError)
      if (current!.some(item => item.id !== id && sameCatalogName(item.nombre, nombre))) return fail(text.repeated, 409)
      // El filtro por dueño deja fuera el catálogo compartido y lo de otras personas.
      const { data, error } = await supabase.from(kind).update({ nombre }).eq('id', id).eq('user_id', userId).select('id, nombre').maybeSingle()
      if (error) return dbFailure(error)
      if (!data) return fail(text.missing, 404)
      return NextResponse.json({ ...data, propia: true })
    },

    /** Si está en uso responde 409 con `en_uso`; con `?mover_a=ID` pasa sus datos a otra y la elimina. */
    async DELETE(request: Request, { params }: Params) {
      const { error: authError, supabase, userId } = await getAuthenticatedSupabaseClient(request)
      if (authError) return authError
      const id = parseExpenseQueryId((await params).id)
      const target = new URL(request.url).searchParams.get('mover_a')
      const moveTo = target === null ? null : parseExpenseQueryId(target)
      if (!id || (target !== null && !moveTo)) return fail('ID inválido', 400)
      const { data, error } = await supabase.rpc('delete_catalog_item', { p_user_id: userId, p_kind: kind, p_id: id, p_move_to: moveTo })
      if (error) return dbFailure(error)
      const { estado, ...uso } = data as { estado: string; gastos: number; recurrentes: number; presupuestos: number }
      if (estado === 'no_encontrado') return fail(text.missing, 404)
      if (estado === 'destino_invalido') return fail('Elige otra opción para pasar tus datos.', 400)
      if (estado === 'en_uso') return NextResponse.json({ error: 'Está en uso. Elige a cuál pasar sus datos.', en_uso: uso }, { status: 409 })
      return NextResponse.json({ success: true })
    },
  }
}
