'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { Button } from '@/components/ui/button'
import { PasswordInput } from '@/components/auth/PasswordInput'
import { PASSWORD_MIN } from '@/lib/auth/password-policy'
import { AuthNotice } from '@/components/auth/AuthNotice'
import { Label } from '@/components/ui/label'
import { PageTitle } from '@/components/layout/PageTitle'
import { ModeToggle } from '@/components/layout/mode-toggle'
import { BethaLogo } from '@/components/brand/BethaLogo'
import { resetPassword } from '@/services/auth'

export default function ResetPasswordPage() {
  const router = useRouter()
  // El token llega en el fragmento (#) del enlace: no viaja al servidor ni queda en logs.
  const [token, setToken] = useState<string | null | undefined>(undefined)
  const [password, setPassword] = useState('')
  const [confirm, setConfirm] = useState('')
  const [isLoading, setIsLoading] = useState(false)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')

  useEffect(() => {
    const params = new URLSearchParams(window.location.hash.replace(/^#/, ''))
    const accessToken = params.get('access_token')
    // eslint-disable-next-line react-hooks/set-state-in-effect -- el fragmento solo existe en el navegador
    setToken(accessToken && params.get('type') === 'recovery' ? accessToken : null)
    if (window.location.hash) window.history.replaceState(null, '', window.location.pathname)
  }, [])

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (isLoading || success || !token) return
    if (password !== confirm) return setError('Las contraseñas no coinciden')
    if (password.length < PASSWORD_MIN) return setError(`La contraseña debe tener al menos ${PASSWORD_MIN} caracteres`)
    setIsLoading(true)
    setError('')
    try {
      const data = await resetPassword(token, password)
      setSuccess(data.message || 'Contraseña actualizada.')
      setTimeout(() => router.push('/auth/login'), 2000)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo cambiar la contraseña')
    } finally {
      setIsLoading(false)
    }
  }


  return (
    <div className="min-h-dvh flex flex-col justify-center px-8 bg-card relative">
      <PageTitle customTitle="Nueva contraseña - BethaSpend" />
      <div className="absolute top-6 left-6 sm:left-8"><Link href="/"><BethaLogo size={22} /></Link></div>
      <div className="absolute top-6 right-6 sm:right-8"><ModeToggle /></div>

      <div className="max-w-md w-full mx-auto">
        <h1 className="mb-2 text-3xl font-semibold tracking-tight text-foreground">Nueva contraseña</h1>

        {token === undefined ? null : token === null ? (
          <>
            <p className="text-muted-foreground mb-6">El enlace no es válido o ya venció. Pide uno nuevo para continuar.</p>
            <Button asChild className="w-full"><Link href="/auth/forgot-password">Pedir un enlace nuevo</Link></Button>
          </>
        ) : (
          <>
            <p className="text-muted-foreground mb-8">Elige una contraseña nueva para tu cuenta.</p>
            <form onSubmit={handleSubmit} className="space-y-5">
              <div className="space-y-2">
                <Label htmlFor="password" className="text-foreground">Contraseña nueva</Label>
                <PasswordInput id="password" autoComplete="new-password" minLength={PASSWORD_MIN} maxLength={128} required
                  placeholder={`Mínimo ${PASSWORD_MIN} caracteres`} value={password}
                  onChange={e => { setPassword(e.target.value); if (error) setError('') }} />
              </div>
              <div className="space-y-2">
                <Label htmlFor="confirm" className="text-foreground">Confirmar contraseña</Label>
                <PasswordInput id="confirm" autoComplete="new-password" minLength={PASSWORD_MIN} maxLength={128} required
                  placeholder="Repite la contraseña" value={confirm}
                  onChange={e => { setConfirm(e.target.value); if (error) setError('') }} />
              </div>

              {error && <AuthNotice tone="error">{error}</AuthNotice>}
              {success && <AuthNotice>{success}</AuthNotice>}

              <Button type="submit" loading={isLoading} disabled={Boolean(success)} className="w-full">
                {isLoading ? 'Guardando…' : 'Cambiar contraseña'}
              </Button>
            </form>
          </>
        )}
      </div>
    </div>
  )
}
