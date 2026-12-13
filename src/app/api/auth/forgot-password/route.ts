import { NextRequest } from 'next/server'
import { anonClient, canonicalOrigin, GENERIC_MAIL_RESPONSE, guardMailRequest, json } from '@/lib/auth/public-mail'

export async function POST(request: NextRequest) {
  const guard = await guardMailRequest(request, 'forgot')
  if ('response' in guard) return guard.response
  const supabase = anonClient()
  const origin = canonicalOrigin(request)
  if (!supabase || !origin) return json({ error: 'La recuperación de contraseña no está disponible.' }, 503)
  try {
    const { error } = await supabase.auth.resetPasswordForEmail(guard.email, { redirectTo: `${origin}/auth/reset-password` })
    if (error) console.error('Error enviando recuperación:', error.message)
  } catch (error) {
    console.error('Error enviando recuperación:', error)
  }
  return json(GENERIC_MAIL_RESPONSE)
}
