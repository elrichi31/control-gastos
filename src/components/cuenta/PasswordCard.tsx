"use client"

import { useState } from 'react'
import { signOut, useSession } from 'next-auth/react'
import { toast } from 'sonner'
import { PasswordInput } from '@/components/auth/PasswordInput'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Label } from '@/components/ui/label'
import { PASSWORD_MAX, PASSWORD_MIN } from '@/lib/auth/password-policy'
import { clearPrivateCaches } from '@/lib/pwa/cache-policy'
import { changePassword } from '@/services/auth'

export function PasswordCard() {
  const { data: session } = useSession()
  const [current, setCurrent] = useState('')
  const [next, setNext] = useState('')
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState('')

  async function submit(event: React.FormEvent) {
    event.preventDefault()
    if (busy) return
    if (next.length < PASSWORD_MIN) { setMessage(`La contraseña nueva debe tener al menos ${PASSWORD_MIN} caracteres.`); return }
    setBusy(true); setMessage('')
    try {
      const { signedOut } = await changePassword(current, next)
      if (signedOut) {
        try { await clearPrivateCaches() } finally { await signOut({ callbackUrl: '/auth/login' }) }
        return
      }
      setCurrent(''); setNext('')
      toast.success('Contraseña actualizada')
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'No se pudo cambiar la contraseña.')
    }
    setBusy(false)
  }

  return (
    <Card>
      <CardHeader className="pb-3"><CardTitle className="text-base">Contraseña</CardTitle></CardHeader>
      <CardContent>
        <form onSubmit={submit} className="space-y-4">
          {/* Le dice al gestor de contraseñas a qué cuenta pertenece. */}
          <input type="email" name="username" autoComplete="username" value={session?.user?.email ?? ''} readOnly hidden />
          <div className="space-y-2">
            <Label htmlFor="current-password">Contraseña actual</Label>
            <PasswordInput id="current-password" autoComplete="current-password" maxLength={PASSWORD_MAX} required value={current} onChange={e => { setCurrent(e.target.value); if (message) setMessage('') }} />
          </div>
          <div className="space-y-2">
            <Label htmlFor="new-password">Contraseña nueva</Label>
            <PasswordInput id="new-password" autoComplete="new-password" maxLength={PASSWORD_MAX} placeholder={`Mínimo ${PASSWORD_MIN} caracteres`} required value={next} onChange={e => { setNext(e.target.value); if (message) setMessage('') }} />
          </div>
          {message && <p className="text-sm text-destructive" role="alert">{message}</p>}
          <Button type="submit" size="sm" loading={busy} disabled={!current || !next}>{busy ? 'Cambiando…' : 'Cambiar contraseña'}</Button>
        </form>
      </CardContent>
    </Card>
  )
}
