'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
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
    if (password.length < 6) return setError('La contraseña debe tener al menos 6 caracteres')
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

  const inputClass = 'h-12 px-4 bg-muted border-border rounded-md focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-0'

  return (
    <div className="min-h-screen flex flex-col justify-center px-8 bg-card relative">
      <PageTitle customTitle="Nueva contraseña - BethaSpend" />
      <div className="absolute top-6 left-6 sm:left-8"><Link href="/"><BethaLogo size={22} /></Link></div>
      <div className="absolute top-6 right-6 sm:right-8"><ModeToggle /></div>

      <div className="max-w-md w-full mx-auto">
        <h1 className="text-4xl font-light text-foreground mb-3">Nueva contraseña</h1>

        {token === undefined ? null : token === null ? (
          <>
            <p className="text-muted-foreground mb-6">El enlace no es válido o ya venció. Pide uno nuevo para continuar.</p>
            <Button asChild className="w-full h-12"><Link href="/auth/forgot-password">Pedir un enlace nuevo</Link></Button>
          </>
        ) : (
          <>
            <p className="text-muted-foreground mb-8">Elige una contraseña nueva para tu cuenta.</p>
            <form onSubmit={handleSubmit} className="space-y-5">
              <div className="space-y-2">
                <Label htmlFor="password" className="text-foreground">Contraseña nueva</Label>
                <Input id="password" type="password" autoComplete="new-password" minLength={6} maxLength={128} required
                  placeholder="Mínimo 6 caracteres" value={password}
                  onChange={e => { setPassword(e.target.value); if (error) setError('') }} className={inputClass} />
              </div>
              <div className="space-y-2">
                <Label htmlFor="confirm" className="text-foreground">Confirmar contraseña</Label>
                <Input id="confirm" type="password" autoComplete="new-password" minLength={6} maxLength={128} required
                  placeholder="Repite la contraseña" value={confirm}
                  onChange={e => { setConfirm(e.target.value); if (error) setError('') }} className={inputClass} />
              </div>

              {error && <div role="alert" className="text-red-500 dark:text-red-400 text-sm text-center bg-red-50 dark:bg-red-900/20 p-3 rounded-lg">{error}</div>}
              {success && <div role="status" className="text-sm text-center bg-primary/10 border border-primary/20 p-3 rounded-lg">{success}</div>}

              <Button type="submit" disabled={isLoading || Boolean(success)} className="w-full h-12 bg-primary hover:bg-primary/90 text-primary-foreground rounded-md font-medium transition-colors">
                {isLoading ? 'Guardando...' : 'Cambiar contraseña'}
              </Button>
            </form>
          </>
        )}
      </div>
    </div>
  )
}
