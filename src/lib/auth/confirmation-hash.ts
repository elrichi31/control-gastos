export type ConfirmationResult =
  | { kind: 'confirmed'; email: string }
  | { kind: 'recovery'; accessToken: string; email: string }
  | { kind: 'expired' }
  | { kind: 'failed' }

/** El correo del JWT solo se usa para rellenar el campo del login; no se confía en él para nada más. */
function emailFromToken(token: string): string {
  try {
    const payload = token.split('.')[1]
    if (!payload) return ''
    const base64 = payload.replace(/-/g, '+').replace(/_/g, '/')
    const json = JSON.parse(decodeURIComponent(escape(atob(base64 + '='.repeat((4 - base64.length % 4) % 4)))))
    return typeof json.email === 'string' && json.email.length <= 254 ? json.email : ''
  } catch { return '' }
}

/**
 * Supabase redirige tras el enlace del correo con el resultado en el fragmento (#):
 *  - confirmar cuenta: `#access_token=…&type=signup`
 *  - recuperar contraseña: `#access_token=…&type=recovery`
 *  - fallo: `#error=access_denied&error_code=otp_expired&…`
 * Devuelve null si la URL no viene de un enlace de confirmación.
 */
export function readConfirmationHash(hash: string): ConfirmationResult | null {
  const params = new URLSearchParams(hash.replace(/^#/, ''))
  if (params.get('error') || params.get('error_code')) {
    return params.get('error_code') === 'otp_expired' ? { kind: 'expired' } : { kind: 'failed' }
  }
  const token = params.get('access_token')
  if (token && params.get('type') === 'signup') return { kind: 'confirmed', email: emailFromToken(token) }
  if (token && params.get('type') === 'recovery') return { kind: 'recovery', accessToken: token, email: emailFromToken(token) }
  return null
}
