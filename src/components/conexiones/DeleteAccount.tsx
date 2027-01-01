"use client"
import { useState } from 'react'
import { signOut } from 'next-auth/react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog'
import { clearPrivateCaches } from '@/lib/pwa/cache-policy'
import { deleteAccount } from '@/services/auth'

export function DeleteAccount() {
  const [open, setOpen] = useState(false)
  const [password, setPassword] = useState('')
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState('')

  function onOpenChange(next: boolean) {
    if (busy) return
    setOpen(next)
    if (!next) { setPassword(''); setMessage('') }
  }

  async function submit(event: React.FormEvent) {
    event.preventDefault()
    if (busy || !password) return
    setBusy(true); setMessage('')
    try {
      await deleteAccount(password)
      try { await clearPrivateCaches() } finally { await signOut({ callbackUrl: '/auth/login' }) }
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'No se pudo eliminar la cuenta.')
      setBusy(false)
    }
  }

  return (
    <Card className="border-destructive/40">
      <CardHeader className="pb-2"><CardTitle className="text-base text-destructive">Eliminar mi cuenta</CardTitle></CardHeader>
      <CardContent className="space-y-3">
        <p className="text-xs text-muted-foreground">Borra tu cuenta y todos tus datos: gastos, presupuestos, gastos recurrentes, correos importados y permisos de ChatGPT. No se puede deshacer.</p>
        <Dialog open={open} onOpenChange={onOpenChange}>
          <DialogTrigger asChild><Button variant="destructive" size="sm">Eliminar mi cuenta</Button></DialogTrigger>
          <DialogContent>
            <form onSubmit={submit} className="space-y-4">
              <DialogHeader>
                <DialogTitle>¿Eliminar tu cuenta para siempre?</DialogTitle>
                <DialogDescription>Perderás todos tus datos y no podremos recuperarlos. Escribe tu contraseña para confirmar. Si entras solo con Google, primero crea una contraseña desde “¿Olvidaste tu contraseña?” en el inicio de sesión.</DialogDescription>
              </DialogHeader>
              <div className="space-y-2">
                <Label htmlFor="delete-password">Contraseña</Label>
                <Input id="delete-password" type="password" autoComplete="current-password" maxLength={128} required value={password}
                  onChange={e => { setPassword(e.target.value); if (message) setMessage('') }} />
              </div>
              {message && <p className="text-sm text-destructive" role="alert">{message}</p>}
              <DialogFooter>
                <Button type="button" variant="outline" disabled={busy} onClick={() => onOpenChange(false)}>Cancelar</Button>
                <Button type="submit" variant="destructive" loading={busy} disabled={!password}>{busy ? 'Eliminando…' : 'Eliminar definitivamente'}</Button>
              </DialogFooter>
            </form>
          </DialogContent>
        </Dialog>
      </CardContent>
    </Card>
  )
}
