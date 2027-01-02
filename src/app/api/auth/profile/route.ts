import { z } from 'zod'
import { accountClients, accountJson, readAccountChange } from '@/lib/auth/account'
import { PROFILE_LIMIT } from '@/lib/auth/rate-limit'

export const dynamic = 'force-dynamic'
const schema = z.object({ name: z.string().trim().min(1).max(80) })
const failed = () => accountJson({ error: 'No se pudo guardar tu nombre. Inténtalo de nuevo.' }, 503)

export async function POST(request: Request) {
  try {
    const change = await readAccountChange(request, schema, { name: 'profile', limit: PROFILE_LIMIT, invalid: 'Escribe un nombre de hasta 80 caracteres.' })
    if ('response' in change) return change.response
    const clients = accountClients()
    if (!clients) return failed()
    const { data, error } = await clients.admin.auth.admin.getUserById(change.userId)
    if (error || !data.user) return failed()
    const { name } = change.input
    // El apellido ya no se pide: si la cuenta guardó uno, queda dentro del nombre completo.
    const { error: updateError } = await clients.admin.auth.admin.updateUserById(change.userId, {
      user_metadata: { ...data.user.user_metadata, full_name: name, first_name: name, last_name: '' },
    })
    return updateError ? failed() : accountJson({ name })
  } catch { return failed() }
}
