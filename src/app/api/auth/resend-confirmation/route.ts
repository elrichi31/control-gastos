import { NextRequest } from 'next/server'
import { anonClient, canonicalOrigin, GENERIC_MAIL_RESPONSE, guardMailRequest, json } from '@/lib/auth/public-mail'

export async function POST(request: NextRequest) {
  const guard = await guardMailRequest(request, 'resend')
  if ('response' in guard) return guard.response
  const supabase = anonClient()
  const origin = canonicalOrigin(request)
  if (!supabase || !origin) return json({ error: 'El reenvío no está disponible.' }, 503)
  try {
    const { error } = await supabase.auth.resend({ type: 'signup', email: guard.email, options: { emailRedirectTo: `${origin}/auth/login` } })
    if (error) console.error('Error reenviando confirmación:', error.message)
  } catch (error) {
    console.error('Error reenviando confirmación:', error)
  }
  return json(GENERIC_MAIL_RESPONSE)
}
