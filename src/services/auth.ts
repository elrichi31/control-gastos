// src/services/auth.ts

export interface RegisterInput {
  firstName: string
  email: string
  password: string
}

export interface RegisterResult {
  needsEmailConfirmation?: unknown
  message?: string
}

/** Crea la cuenta. El llamador valida la forma de la respuesta. */
export async function registerUser(input: RegisterInput): Promise<RegisterResult> {
  const response = await fetch('/api/auth/register', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(input),
  })
  const data = await response.json()
  if (!response.ok) throw new Error(data.error || 'Error al crear la cuenta')
  return data
}

/** Indica si el servidor ya permite revocar todas las sesiones. */
export async function fetchSessionRevocationEnabled(signal: AbortSignal): Promise<boolean> {
  const response = await fetch('/api/auth/sessions', { cache: 'no-store', signal })
  const data: unknown = await response.json()
  if (!response.ok || !data || typeof data !== 'object' || typeof (data as Record<string, unknown>).revocationEnabled !== 'boolean') throw new Error('Invalid status')
  return (data as { revocationEnabled: boolean }).revocationEnabled
}

export async function revokeAllSessions(): Promise<void> {
  const response = await fetch('/api/auth/sessions', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{}' })
  const data: unknown = await response.json()
  if (!response.ok || !data || typeof data !== 'object' || (data as Record<string, unknown>).success !== true) throw new Error('Revocation failed')
}

async function postAuth(path: string, body: unknown, fallback: string): Promise<{ message?: string; name?: unknown; signedOut?: unknown }> {
  const response = await fetch(path, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) })
  const data = await response.json().catch(() => ({}))
  if (!response.ok) throw new Error(data.error || fallback)
  return data
}

export const requestPasswordReset = (email: string) => postAuth('/api/auth/forgot-password', { email }, 'No se pudo enviar el correo')
export const resendConfirmation = (email: string) => postAuth('/api/auth/resend-confirmation', { email }, 'No se pudo reenviar el correo')
export const resetPassword = (accessToken: string, password: string) => postAuth('/api/auth/reset-password', { accessToken, password }, 'No se pudo cambiar la contraseña')

export async function deleteAccount(password: string): Promise<void> {
  const response = await fetch('/api/auth/delete-account', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ password }) })
  const data = await response.json().catch(() => ({}))
  if (!response.ok) throw new Error(data.error || 'No se pudo eliminar la cuenta')
}

export async function updateProfileName(name: string): Promise<string> {
  const data = await postAuth('/api/auth/profile', { name }, 'No se pudo guardar tu nombre')
  if (typeof data.name !== 'string') throw new Error('No se pudo guardar tu nombre')
  return data.name
}

/** `signedOut`: el servidor cerró todas las sesiones, también la de este dispositivo. */
export async function changePassword(currentPassword: string, password: string): Promise<{ signedOut: boolean }> {
  const data = await postAuth('/api/auth/change-password', { currentPassword, password }, 'No se pudo cambiar la contraseña')
  return { signedOut: data.signedOut === true }
}
