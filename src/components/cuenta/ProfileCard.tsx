"use client"

import { useState } from 'react'
import { useSession } from 'next-auth/react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { updateProfileName } from '@/services/auth'

export function ProfileCard() {
  const { data: session, update } = useSession()
  const saved = session?.user?.name ?? ''
  // null = sin tocar: sigue a la sesión, que llega después del primer render.
  const [draft, setDraft] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState('')
  const name = draft ?? saved
  const changed = name.trim() !== '' && name.trim() !== saved

  async function submit(event: React.FormEvent) {
    event.preventDefault()
    if (busy || !changed) return
    setBusy(true); setMessage('')
    try {
      await update({ name: await updateProfileName(name.trim()) })
      setDraft(null)
      toast.success('Nombre guardado')
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'No se pudo guardar tu nombre.')
    } finally { setBusy(false) }
  }

  return (
    <Card>
      <CardHeader className="pb-3"><CardTitle className="text-base">Tus datos</CardTitle></CardHeader>
      <CardContent>
        <form onSubmit={submit} className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="account-name">Nombre</Label>
            <Input id="account-name" autoComplete="name" maxLength={80} value={name} onChange={e => { setDraft(e.target.value); if (message) setMessage('') }} />
          </div>
          <div>
            <p className="text-sm font-medium">Correo</p>
            <p className="mt-1 break-all text-sm text-muted-foreground">{session?.user?.email ?? '—'}</p>
          </div>
          {message && <p className="text-sm text-destructive" role="alert">{message}</p>}
          <Button type="submit" size="sm" loading={busy} disabled={!changed}>{busy ? 'Guardando…' : 'Guardar nombre'}</Button>
        </form>
      </CardContent>
    </Card>
  )
}
