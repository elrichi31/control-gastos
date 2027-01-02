'use client'

import { useState } from 'react'
import { KeyRound } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { PasswordInput } from './PasswordInput'
import { PASSWORD_MIN } from '@/lib/auth/password-policy'
import { Label } from '@/components/ui/label'
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { resetPassword } from '@/services/auth'

/** Modal para elegir la contraseña nueva tras abrir el enlace del correo de recuperación. */
export function ResetPasswordDialog({ open, accessToken, email, onClose, onDone }: {
  open: boolean; accessToken: string; email: string; onClose: () => void; onDone: () => void
}) {
  const [password, setPassword] = useState('')
  const [confirm, setConfirm] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')

  async function submit(event: React.FormEvent) {
    event.preventDefault()
    if (busy || success) return
    if (password.length < PASSWORD_MIN) return setError(`La contraseña debe tener al menos ${PASSWORD_MIN} caracteres`)
    if (password !== confirm) return setError('Las contraseñas no coinciden')
    setBusy(true); setError('')
    try {
      const data = await resetPassword(accessToken, password)
      setSuccess(data.message || 'Contraseña actualizada. Ya puedes iniciar sesión.')
      setPassword(''); setConfirm('')
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo cambiar la contraseña')
    } finally { setBusy(false) }
  }

  return (
    <Dialog open={open} onOpenChange={next => { if (!next && !busy) { if (success) onDone(); else onClose() } }}>
      <DialogContent className="max-w-md">
        <DialogHeader className="items-center space-y-3 text-center sm:text-center">
          <div className="grid size-14 place-items-center rounded-full bg-primary/10 text-primary"><KeyRound className="size-7" aria-hidden="true" /></div>
          <DialogTitle className="text-2xl font-semibold">{success ? '¡Listo!' : 'Crea tu nueva contraseña'}</DialogTitle>
          <DialogDescription className="text-base">
            {success ? success : <>Elige una contraseña nueva{email ? <> para <span className="font-medium text-foreground">{email}</span></> : null}.</>}
          </DialogDescription>
        </DialogHeader>
        {success ? (
          <Button className="h-12 w-full" onClick={onDone}>Iniciar sesión</Button>
        ) : (
          <form onSubmit={submit} className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="new-password">Contraseña nueva</Label>
              <PasswordInput id="new-password" autoComplete="new-password" minLength={PASSWORD_MIN} maxLength={128} required
                placeholder={`Mínimo ${PASSWORD_MIN} caracteres`} value={password} onChange={e => { setPassword(e.target.value); if (error) setError('') }} />
            </div>
            <div className="space-y-2">
              <Label htmlFor="confirm-password">Confirmar contraseña</Label>
              <PasswordInput id="confirm-password" autoComplete="new-password" minLength={PASSWORD_MIN} maxLength={128} required
                placeholder="Repite la contraseña" value={confirm} onChange={e => { setConfirm(e.target.value); if (error) setError('') }} />
            </div>
            {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
            <Button type="submit" className="h-12 w-full" loading={busy}>{busy ? 'Guardando…' : 'Cambiar contraseña'}</Button>
          </form>
        )}
      </DialogContent>
    </Dialog>
  )
}
