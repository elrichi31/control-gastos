import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@supabase/supabase-js'
import { z } from 'zod'
import { clientIp, MAIL_EMAIL_LIMIT, MAIL_IP_LIMIT, rateLimited } from './rate-limit'

export const json = (body: unknown, status = 200, headers: Record<string, string> = {}) =>
  NextResponse.json(body, { status, headers: { 'Cache-Control': 'no-store', ...headers } })

export const emailSchema = z.object({ email: z.string().trim().email().max(254) })

/** Respuesta idéntica exista o no la cuenta: no permite averiguar qué correos están registrados. */
export const GENERIC_MAIL_RESPONSE = {
  message: 'Si el correo corresponde a una cuenta, te enviamos un mensaje. Revisa también spam y espera unos minutos antes de pedir otro.',
}

export function anonClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
  if (!url || !key) return null
  return createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } })
}

/** Destino de los enlaces del correo: siempre la config del servidor, nunca el header Host. */
export function canonicalOrigin(request: NextRequest) {
  try {
    const origin = new URL(process.env.NEXTAUTH_URL || (process.env.NODE_ENV !== 'production' ? request.nextUrl.origin : ''))
    if (!['https:', 'http:'].includes(origin.protocol) || (process.env.NODE_ENV === 'production' && origin.protocol !== 'https:')) return null
    return origin.origin
  } catch { return null }
}

/** Valida y limita una petición que dispara un correo. Devuelve el correo normalizado o la respuesta de error. */
export async function guardMailRequest(request: NextRequest, scope: string): Promise<{ email: string } | { response: NextResponse }> {
  if (rateLimited(`${scope}:ip:${clientIp(request.headers)}`, MAIL_IP_LIMIT.limit, MAIL_IP_LIMIT.windowMs)) {
    return { response: json({ error: 'Demasiados intentos. Inténtalo más tarde.' }, 429, { 'Retry-After': '3600' }) }
  }
  let input: unknown
  try { input = await request.json() } catch { return { response: json({ error: 'Solicitud inválida' }, 400) } }
  const parsed = emailSchema.safeParse(input)
  if (!parsed.success) return { response: json({ error: 'Escribe un correo válido.' }, 400) }
  const email = parsed.data.email.toLowerCase()
  // Límite por correo: se responde igual que un éxito para no revelar nada ni dejar enviar más.
  if (rateLimited(`${scope}:mail:${email}`, MAIL_EMAIL_LIMIT.limit, MAIL_EMAIL_LIMIT.windowMs)) {
    return { response: json(GENERIC_MAIL_RESPONSE) }
  }
  return { email }
}
