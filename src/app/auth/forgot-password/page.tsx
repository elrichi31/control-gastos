'use client'

import { useState } from 'react'
import Link from 'next/link'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { AuthNotice } from '@/components/auth/AuthNotice'
import { Label } from '@/components/ui/label'
import { PageTitle } from '@/components/layout/PageTitle'
import { ModeToggle } from '@/components/layout/mode-toggle'
import { BethaLogo } from '@/components/brand/BethaLogo'
import { requestPasswordReset } from '@/services/auth'

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState('')
  const [isLoading, setIsLoading] = useState(false)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (isLoading) return
    setIsLoading(true)
    setError('')
    setSuccess('')
    try {
      const data = await requestPasswordReset(email)
      setSuccess(data.message || 'Si el correo corresponde a una cuenta, te enviamos un mensaje.')
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo enviar el correo')
    } finally {
      setIsLoading(false)
    }
  }

  return (
    <div className="min-h-dvh flex flex-col justify-center px-8 bg-card relative">
      <PageTitle customTitle="Recuperar contraseña - BethaSpend" />
      <div className="absolute top-6 left-6 sm:left-8"><Link href="/"><BethaLogo size={22} /></Link></div>
      <div className="absolute top-6 right-6 sm:right-8"><ModeToggle /></div>

      <div className="max-w-md w-full mx-auto">
        <h1 className="mb-2 text-3xl font-semibold tracking-tight text-foreground">Recuperar contraseña</h1>
        <p className="text-muted-foreground mb-8">Escribe tu correo y te enviaremos un enlace para crear una nueva contraseña.</p>

        <form onSubmit={handleSubmit} className="space-y-5">
          <div className="space-y-2">
            <Label htmlFor="email" className="text-foreground">Correo electrónico</Label>
            <Input
              id="email" name="email" type="email" autoComplete="email" required
              placeholder="tu@email.com" value={email}
              onChange={e => { setEmail(e.target.value); if (error) setError('') }}
            />
          </div>

          {error && <AuthNotice tone="error">{error}</AuthNotice>}
          {success && <AuthNotice>{success}</AuthNotice>}

          <Button type="submit" disabled={isLoading} className="w-full">
            {isLoading ? 'Enviando…' : success ? 'Enviar de nuevo' : 'Enviar enlace'}
          </Button>
        </form>

        <p className="mt-6 text-center text-muted-foreground">
          <Link href="/auth/login" className="text-primary hover:underline font-medium">Volver a iniciar sesión</Link>
        </p>
      </div>
    </div>
  )
}
