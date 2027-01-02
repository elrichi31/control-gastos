import { z } from 'zod'
import { accountClients, accountJson, readAccountChange } from '@/lib/auth/account'
import { PASSWORD_MAX, PASSWORD_MIN } from '@/lib/auth/password-policy'
import { CHANGE_PASSWORD_LIMIT } from '@/lib/auth/rate-limit'
import { revokeUserSessions, sessionRegistryEnabled } from '@/lib/auth/session-registry'

export const dynamic = 'force-dynamic'
const schema = z.object({ currentPassword: z.string().min(1).max(PASSWORD_MAX), password: z.string().min(PASSWORD_MIN).max(PASSWORD_MAX) })
const failed = () => accountJson({ error: 'No se pudo cambiar la contraseña. Inténtalo de nuevo.' }, 503)

export async function POST(request: Request) {
  try {
    const change = await readAccountChange(request, schema, { name: 'change-password', limit: CHANGE_PASSWORD_LIMIT, invalid: `La contraseña nueva debe tener entre ${PASSWORD_MIN} y ${PASSWORD_MAX} caracteres.` })
    if ('response' in change) return change.response
    const clients = accountClients()
    if (!clients) return failed()
    const { userId, input } = change
    // El correo sale de Supabase (no de la sesión) y la contraseña actual debe pertenecer a ese mismo usuario.
    const { data: account, error } = await clients.admin.auth.admin.getUserById(userId)
    if (error || !account.user?.email) return failed()
    const { data: login, error: loginError } = await clients.anon.auth.signInWithPassword({ email: account.user.email, password: input.currentPassword })
    if (loginError || login.user?.id !== userId) return accountJson({ error: 'La contraseña actual no es correcta.' }, 403)
    if (input.password === input.currentPassword) return accountJson({ error: 'La contraseña nueva debe ser distinta de la actual.' }, 400)

    const { error: updateError } = await clients.admin.auth.admin.updateUserById(userId, { password: input.password })
    if (updateError) return failed()
    // Igual que al recuperarla: si el registro de sesiones está activo, se cierran todas, también esta.
    let signedOut = false
    if (sessionRegistryEnabled()) signedOut = await revokeUserSessions(userId).then(() => true, () => false)
    return accountJson({ success: true, signedOut })
  } catch { return failed() }
}
