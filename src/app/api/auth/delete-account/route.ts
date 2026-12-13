import { getServerSession } from 'next-auth'
import { createClient } from '@supabase/supabase-js'
import { z } from 'zod'
import { authOptions } from '@/lib/auth/auth'
import { DELETE_ACCOUNT_LIMIT, rateLimited } from '@/lib/auth/rate-limit'

const headers = { 'Cache-Control': 'no-store' }
export const dynamic = 'force-dynamic'
const schema = z.object({ password: z.string().min(1).max(128) })
const fail = (error: string, status: number, extra: Record<string, string> = {}) =>
  Response.json({ error }, { status, headers: { ...headers, ...extra } })

export async function POST(request: Request) {
  try {
    const session = await getServerSession(authOptions)
    const userId = session?.user?.id
    if (!userId) return fail('Inicia sesión', 401)

    let origin: string
    try { origin = new URL(process.env.NEXTAUTH_URL || '').origin } catch { return fail('Configuración de seguridad pendiente', 503) }
    if (request.headers.get('origin') !== origin) return fail('Origen no autorizado', 403)
    if ((request.headers.get('content-type') || '').split(';')[0].trim() !== 'application/json') return fail('Se requiere JSON', 415)

    if (rateLimited(`delete-account:${userId}`, DELETE_ACCOUNT_LIMIT.limit, DELETE_ACCOUNT_LIMIT.windowMs)) {
      return fail('Demasiados intentos. Inténtalo más tarde.', 429, { 'Retry-After': '900' })
    }
    let input: unknown
    try { input = await request.json() } catch { return fail('Solicitud inválida', 400) }
    const parsed = schema.safeParse(input)
    if (!parsed.success) return fail('Escribe tu contraseña para confirmar.', 400)

    const url = process.env.NEXT_PUBLIC_SUPABASE_URL
    const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
    const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY
    if (!url || !anonKey || !serviceKey || serviceKey === anonKey) return fail('La eliminación de cuenta no está disponible.', 503)
    const options = { auth: { persistSession: false, autoRefreshToken: false } }
    const admin = createClient(url, serviceKey, options)

    // El correo sale de Supabase (no de la sesión) y la contraseña debe pertenecer a ese mismo usuario.
    const { data: account, error: lookupError } = await admin.auth.admin.getUserById(userId)
    if (lookupError || !account.user?.email) return fail('No se pudo verificar la cuenta.', 503)
    const { data: login, error: loginError } = await createClient(url, anonKey, options).auth.signInWithPassword({
      email: account.user.email, password: parsed.data.password,
    })
    if (loginError || login.user?.id !== userId) return fail('Contraseña incorrecta.', 403)

    // La cascada de la base borra gastos, presupuestos, correo, sesiones y permisos de ChatGPT.
    const { error: deleteError } = await admin.auth.admin.deleteUser(userId)
    if (deleteError) return fail('No se pudo eliminar la cuenta. Inténtalo de nuevo.', 503)
    return Response.json({ success: true }, { headers })
  } catch { return fail('No se pudo eliminar la cuenta. Inténtalo de nuevo.', 503) }
}
