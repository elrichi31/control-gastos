import { getServerSession } from 'next-auth'
import { createClient } from '@supabase/supabase-js'
import { z } from 'zod'
import { authOptions } from './auth'
import { rateLimited } from './rate-limit'

const noStore = { 'Cache-Control': 'no-store' }
export const accountJson = (body: unknown, status = 200, extra: Record<string, string> = {}) =>
  Response.json(body, { status, headers: { ...noStore, ...extra } })
const fail = (error: string, status: number, extra?: Record<string, string>) => ({ response: accountJson({ error }, status, extra) })

/** Comprobaciones comunes a los cambios de la propia cuenta: sesión, origen, JSON, límite de intentos y datos válidos. */
export async function readAccountChange<T extends z.ZodType>(request: Request, schema: T, options: { name: string; limit: { limit: number; windowMs: number }; invalid: string }):
  Promise<{ response: Response } | { userId: string; input: z.infer<T> }> {
  const session = await getServerSession(authOptions)
  const userId = session?.user?.id
  if (!userId) return fail('Inicia sesión', 401)
  let origin: string
  try { origin = new URL(process.env.NEXTAUTH_URL || '').origin } catch { return fail('Configuración de seguridad pendiente', 503) }
  if (request.headers.get('origin') !== origin) return fail('Origen no autorizado', 403)
  if ((request.headers.get('content-type') || '').split(';')[0].trim() !== 'application/json') return fail('Se requiere JSON', 415)
  if (rateLimited(`${options.name}:${userId}`, options.limit.limit, options.limit.windowMs)) return fail('Demasiados intentos. Inténtalo más tarde.', 429, { 'Retry-After': '900' })
  let body: unknown
  try { body = await request.json() } catch { return fail('Solicitud inválida', 400) }
  const parsed = schema.safeParse(body)
  return parsed.success ? { userId, input: parsed.data } : fail(options.invalid, 400)
}

/** null si falta configuración: la clave de servicio nunca puede ser la pública. */
export function accountClients() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY
  if (!url || !anonKey || !serviceKey || serviceKey === anonKey) return null
  const options = { auth: { persistSession: false, autoRefreshToken: false } }
  return { admin: createClient(url, serviceKey, options), anon: createClient(url, anonKey, options) }
}
