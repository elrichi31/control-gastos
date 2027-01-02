import { NextRequest } from 'next/server'
import { createClient } from '@supabase/supabase-js'
import { z } from 'zod'
import { clientIp, MAIL_IP_LIMIT, rateLimited } from '@/lib/auth/rate-limit'
import { revokeUserSessions, sessionRegistryEnabled } from '@/lib/auth/session-registry'
import { anonClient, json } from '@/lib/auth/public-mail'
import { PASSWORD_MAX, PASSWORD_MIN } from '@/lib/auth/password-policy'

const schema = z.object({ accessToken: z.string().min(20).max(4096), password: z.string().min(PASSWORD_MIN).max(PASSWORD_MAX) })

export async function POST(request: NextRequest) {
  if (rateLimited(`reset:ip:${clientIp(request.headers)}`, MAIL_IP_LIMIT.limit * 3, MAIL_IP_LIMIT.windowMs)) {
    return json({ error: 'Demasiados intentos. Inténtalo más tarde.' }, 429, { 'Retry-After': '3600' })
  }
  let input: unknown
  try { input = await request.json() } catch { return json({ error: 'Solicitud inválida' }, 400) }
  const parsed = schema.safeParse(input)
  if (!parsed.success) return json({ error: `La contraseña debe tener entre ${PASSWORD_MIN} y ${PASSWORD_MAX} caracteres.` }, 400)

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY
  const supabase = anonClient()
  if (!url || !serviceKey || !supabase || serviceKey === process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY) {
    return json({ error: 'El cambio de contraseña no está disponible.' }, 503)
  }
  const invalid = () => json({ error: 'El enlace no es válido o ya venció. Pide uno nuevo.' }, 400)
  try {
    // El token del enlace identifica al usuario; Supabase lo valida y lo rechaza si venció.
    const { data, error } = await supabase.auth.getUser(parsed.data.accessToken)
    if (error || !data.user) return invalid()
    const admin = createClient(url, serviceKey, { auth: { persistSession: false, autoRefreshToken: false } })
    const { error: updateError } = await admin.auth.admin.updateUserById(data.user.id, { password: parsed.data.password })
    if (updateError) return json({ error: 'No se pudo cambiar la contraseña. Inténtalo de nuevo.' }, 400)
    // Cambiar la contraseña cierra las sesiones abiertas de la app (si el registro está activo).
    if (sessionRegistryEnabled()) await revokeUserSessions(data.user.id).catch(() => {})
    return json({ message: 'Contraseña actualizada. Ya puedes iniciar sesión.' })
  } catch {
    return json({ error: 'No se pudo cambiar la contraseña. Inténtalo de nuevo.' }, 503)
  }
}
