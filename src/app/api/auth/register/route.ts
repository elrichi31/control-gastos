import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@supabase/supabase-js'
import { z } from 'zod'
import { clientIp, REGISTER_LIMIT, rateLimited } from '@/lib/auth/rate-limit'
import { PASSWORD_MAX, PASSWORD_MIN } from '@/lib/auth/password-policy'

const schema = z.object({
  firstName: z.string().trim().min(1).max(80),
  // El formulario ya no lo pide; se acepta por si llega.
  lastName: z.string().trim().max(80).optional(),
  email: z.string().trim().email().max(254),
  password: z.string().min(PASSWORD_MIN).max(PASSWORD_MAX),
})
const json = (body: unknown, status = 200) => NextResponse.json(body, { status, headers: { 'Cache-Control': 'no-store' } })
const unavailable = () => json({ error: 'El registro no está disponible. Revisa que el registro esté habilitado en Supabase.' }, 503)

export async function POST(request: NextRequest) {
  if (rateLimited(`register:${clientIp(request.headers)}`, REGISTER_LIMIT.limit, REGISTER_LIMIT.windowMs)) {
    return NextResponse.json({ error: 'Demasiados intentos. Inténtalo más tarde.' }, { status: 429, headers: { 'Cache-Control': 'no-store', 'Retry-After': '3600' } })
  }
  let input: unknown
  try { input = await request.json() } catch { return json({ error: 'Solicitud inválida' }, 400) }
  const parsed = schema.safeParse(input)
  if (!parsed.success) return json({ error: `Revisa nombre, correo y contraseña (mínimo ${PASSWORD_MIN} caracteres).` }, 400)

  try {
    const url = process.env.NEXT_PUBLIC_SUPABASE_URL
    const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
    if (!url || !key) return unavailable()
    // Never silently downgrade verified signup if the provider is misconfigured.
    const settingsResponse = await fetch(`${url.replace(/\/$/, '')}/auth/v1/settings`, {
      headers: { apikey: key }, cache: 'no-store', signal: AbortSignal.timeout(5000),
    })
    if (!settingsResponse.ok) return unavailable()
    const settings = await settingsResponse.json()
    if (settings?.disable_signup !== false || typeof settings?.mailer_autoconfirm !== 'boolean') return unavailable()
    const needsEmailConfirmation = !settings.mailer_autoconfirm
    // Production mail destinations come from server configuration, never request Host.
    const origin = new URL(process.env.NEXTAUTH_URL || (process.env.NODE_ENV !== 'production' ? request.nextUrl.origin : ''))
    if (!['https:', 'http:'].includes(origin.protocol) || (process.env.NODE_ENV === 'production' && origin.protocol !== 'https:')) return unavailable()
    const { firstName, lastName, email, password } = parsed.data
    const fullName = lastName ? `${firstName} ${lastName}` : firstName
    const supabase = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } })
    const { data, error } = await supabase.auth.signUp({
      email, password,
      options: {
        data: { full_name: fullName, first_name: firstName, ...(lastName ? { last_name: lastName } : {}) },
        emailRedirectTo: `${origin.origin}/auth/login`,
      },
    })
    if (error) return json({ error: 'No se pudo crear la cuenta. Revisa tus datos o inténtalo más tarde.' }, 400)
    if (!data.user || (needsEmailConfirmation && data.session)) return unavailable()
    return json({
      message: needsEmailConfirmation
        ? 'Revisa tu correo para confirmar tu cuenta antes de iniciar sesión.'
        : 'Cuenta creada. Ya puedes iniciar sesión.',
      needsEmailConfirmation,
      user: { id: data.user.id, email: data.user.email, name: fullName },
    })
  } catch { return unavailable() }
}
