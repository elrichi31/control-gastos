'use client'

import { useState, useEffect } from 'react'
import { signIn, getSession, getProviders } from 'next-auth/react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { PasswordInput } from '@/components/auth/PasswordInput'
import { AuthNotice } from '@/components/auth/AuthNotice'
import { Label } from '@/components/ui/label'
import { PageTitle } from '@/components/layout/PageTitle'
import { ModeToggle } from '@/components/layout/mode-toggle'
import { safeLoginReturn } from '@/lib/mcp/login-return'
import { BethaMark } from '@/components/brand/BethaMark'
import { BethaLogo } from '@/components/brand/BethaLogo'
import { resendConfirmation } from '@/services/auth'
import { readConfirmationHash } from '@/lib/auth/confirmation-hash'
import { WelcomeDialog } from '@/components/auth/WelcomeDialog'
import { ResetPasswordDialog } from '@/components/auth/ResetPasswordDialog'

// Supabase deja el resultado de la confirmación en el fragmento (#) de la URL. Se captura una sola vez,
// al cargar el módulo en el navegador, antes de que nada pueda limpiar la URL.
const arrival = typeof window === 'undefined' ? null : readConfirmationHash(window.location.hash)

export default function LoginPage() {
  const [formData, setFormData] = useState({
    email: '',
    password: ''
  })
  const [isLoading, setIsLoading] = useState(false)
  const [error, setError] = useState('')
  const [needsConfirmation, setNeedsConfirmation] = useState(false)
  const [notice, setNotice] = useState('')
  const [isResending, setIsResending] = useState(false)
  const [welcomeOpen, setWelcomeOpen] = useState(false)
  const [resetOpen, setResetOpen] = useState(false)
  const router = useRouter()
  const [googleLoading, setGoogleLoading] = useState(false)
  const [googleEnabled, setGoogleEnabled] = useState(false)
  // Llegada desde el enlace del correo: el resultado se leyó al cargar el módulo (ver arriba), así que
  // sobrevive aunque React vuelva a montar la página. Aquí solo se aplica y se limpia la URL.
  useEffect(() => {
    if (!arrival) return
    if (window.location.hash) window.history.replaceState(null, '', window.location.pathname + window.location.search)
    /* eslint-disable react-hooks/set-state-in-effect -- el fragmento solo existe en el navegador */
    if (arrival.kind === 'confirmed') {
      if (arrival.email) setFormData(prev => ({ ...prev, email: arrival.email }))
      setWelcomeOpen(true)
    } else if (arrival.kind === 'recovery') {
      if (arrival.email) setFormData(prev => ({ ...prev, email: arrival.email }))
      setResetOpen(true)
    } else if (arrival.kind === 'expired') {
      setError('El enlace venció. Pide uno nuevo desde “¿Olvidaste tu contraseña?” o reenvía la confirmación escribiendo tu correo.')
      setNeedsConfirmation(true)
    } else {
      setError('No se pudo confirmar tu correo. Intenta con un enlace nuevo.')
    }
    /* eslint-enable react-hooks/set-state-in-effect */
  }, [])

  useEffect(() => {
    let active = true
    getProviders().then(providers => { if (active) setGoogleEnabled(Boolean(providers?.google)) }).catch(() => {})
    return () => { active = false }
  }, [])

  // Al volver atrás desde Google el navegador puede restaurar la página tal como quedó, con el botón ocupado.
  useEffect(() => {
    const restore = (event: PageTransitionEvent) => { if (event.persisted) setGoogleLoading(false) }
    window.addEventListener('pageshow', restore)
    return () => window.removeEventListener('pageshow', restore)
  }, [])

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const { name, value } = e.target
    setFormData(prev => ({
      ...prev,
      [name]: value
    }))
    if (error) setError('')
    setNeedsConfirmation(false)
    setNotice('')
  }

  const handleResend = async () => {
    if (isResending || !formData.email) return
    setIsResending(true)
    setNotice('')
    try {
      const data = await resendConfirmation(formData.email)
      setNotice(data.message || 'Te reenviamos el correo de confirmación.')
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo reenviar el correo')
    } finally {
      setIsResending(false)
    }
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (isLoading) return
    setIsLoading(true)
    setError('')
    setNeedsConfirmation(false)
    setNotice('')

    try {
      const result = await signIn('credentials', {
        email: formData.email,
        password: formData.password,
        redirect: false,
      })

      if (result?.error === 'EMAIL_NOT_CONFIRMED') {
        setError('Debes confirmar tu correo antes de iniciar sesión. Revisa tu bandeja de entrada.')
        setNeedsConfirmation(true)
      } else if (result?.error) {
        setError('Correo o contraseña incorrectos')
      } else {
        const session = await getSession()
        if (session) {
          // El botón sigue ocupado hasta que la página siguiente reemplaza a esta.
          router.push(safeLoginReturn(new URLSearchParams(window.location.search).get('callbackUrl')))
          return
        } else {
          setError('Error al iniciar sesión')
        }
      }
    } catch (error) {
      setError('Error al iniciar sesión')
    }
    setIsLoading(false)
  }

  const handleGoogleSignIn = () => {
    setGoogleLoading(true)
    // Si sale bien, el navegador se va a Google; solo hay que liberar el botón si no pudo salir.
    signIn('google', { callbackUrl: safeLoginReturn(new URLSearchParams(window.location.search).get('callbackUrl')) })
      .catch(() => { setGoogleLoading(false); setError('No se pudo conectar con Google. Intenta de nuevo.') })
  }

  return (
    <div className="min-h-dvh flex">
      <PageTitle customTitle="Iniciar Sesión - BethaSpend" />
      <WelcomeDialog open={welcomeOpen} email={formData.email} onClose={() => setWelcomeOpen(false)} />
      {arrival?.kind === 'recovery' && (
        <ResetPasswordDialog open={resetOpen} accessToken={arrival.accessToken} email={arrival.email}
          onClose={() => setResetOpen(false)} onDone={() => setResetOpen(false)} />
      )}
      
      {/* Left Panel - Form */}
      <div className="w-full lg:w-1/2 flex flex-col justify-center px-8 sm:px-12 lg:px-16 xl:px-24 bg-card relative">
        {/* Logo and Theme Toggle */}
        <div className="absolute top-6 left-6 sm:left-8 lg:left-16 xl:left-24 flex items-center gap-4">
          <Link href="/" className="flex items-center gap-2 group">
            <BethaLogo size={22} />
          </Link>
        </div>
        <div className="absolute top-6 right-6 sm:right-8">
          <ModeToggle />
        </div>

        <div className="max-w-md w-full mx-auto mt-16 lg:mt-0">
          <div className="mb-8">
            <h1 className="mb-2 text-3xl font-semibold tracking-tight text-foreground">
              Bienvenido
            </h1>
            <p className="text-muted-foreground">
              Entra para seguir con tus gastos.
            </p>
          </div>

          <form onSubmit={handleSubmit} className="space-y-5">
            <div className="space-y-2">
              <Label htmlFor="email" className="text-foreground">
                Correo electrónico
              </Label>
              <Input
                id="email"
                name="email"
                autoComplete="email"
                type="email"
                placeholder="tu@email.com"
                value={formData.email}
                onChange={handleChange}
                required
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="password" className="text-foreground">
                Contraseña
              </Label>
              <PasswordInput
                id="password"
                name="password"
                autoComplete="current-password"
                placeholder="Ingresa tu contraseña"
                value={formData.password}
                onChange={handleChange}
                required
              />
              <div className="text-right">
                <Link href="/auth/forgot-password" className="text-sm text-primary hover:underline">
                  ¿Olvidaste tu contraseña?
                </Link>
              </div>
            </div>

            {error && (
              <AuthNotice tone="error">{error}</AuthNotice>
            )}

            {needsConfirmation && (
              <button type="button" onClick={handleResend} disabled={isResending} className="w-full text-sm text-primary hover:underline disabled:opacity-60">
                {isResending ? 'Reenviando…' : '¿No te llegó? Reenviar correo de confirmación'}
              </button>
            )}

            {notice && (
              <AuthNotice>{notice}</AuthNotice>
            )}

            <Button 
              type="submit" 
              className="w-full"
              loading={isLoading}
              disabled={googleLoading}
            >
              {isLoading ? 'Iniciando sesión…' : 'Iniciar sesión'}
            </Button>
          </form>

          <p className="mt-6 text-center text-muted-foreground">
            ¿No tienes cuenta?{' '}
            <Link href="/auth/register" className="text-primary hover:underline font-medium">
              Crear cuenta
            </Link>
          </p>

          {googleEnabled && <>
          <div className="relative my-6">
            <div className="absolute inset-0 flex items-center">
              <div className="w-full border-t border-border"></div>
            </div>
            <div className="relative flex justify-center text-sm">
              <span className="px-4 bg-card text-muted-foreground">
                O continúa con
              </span>
            </div>
          </div>

          <Button
            type="button"
            variant="outline"
            className="w-full"
            loading={googleLoading}
            disabled={isLoading}
            onClick={handleGoogleSignIn}
          >
            <svg className="w-5 h-5 mr-3" viewBox="0 0 24 24">
              <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" />
              <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" />
              <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z" />
              <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" />
            </svg>
            {googleLoading ? 'Abriendo Google…' : 'Continuar con Google'}
          </Button>
          </>}
        </div>
      </div>

      {/* Right Panel - Decorative */}
      <div className="hidden lg:flex lg:w-1/2 relative overflow-hidden bg-gradient-to-br from-primary via-primary to-[hsl(141_45%_26%)]">
        {/* Subtle Background Pattern */}
        <div className="absolute inset-0">
          <div className="absolute top-1/4 -left-20 w-96 h-96 bg-white/5 rounded-full blur-3xl"></div>
          <div className="absolute bottom-1/4 -right-20 w-80 h-80 bg-white/10 rounded-full blur-3xl"></div>
        </div>

        {/* Content */}
        <div className="relative z-10 flex flex-col justify-center items-center p-12 w-full">
          {/* Main Message */}
          <div className="text-center max-w-md">
            <BethaMark size={72} className="mx-auto mb-8 text-[#0b0d0c]" />
            
            <h2 className="text-3xl font-semibold text-white mb-4">
              Toma el control de tus finanzas
            </h2>
            
            <p className="text-white/70 text-lg leading-relaxed mb-8">
              Organiza tus gastos, establece presupuestos y alcanza tus metas financieras de forma simple.
            </p>

            {/* Feature List */}
            <div className="space-y-4 text-left">
              <div className="flex items-center gap-3 text-white/80">
                <div className="w-5 h-5 rounded-full bg-white/20 flex items-center justify-center">
                  <svg className="w-3 h-3 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                  </svg>
                </div>
                <span>Registra gastos en segundos</span>
              </div>
              <div className="flex items-center gap-3 text-white/80">
                <div className="w-5 h-5 rounded-full bg-white/20 flex items-center justify-center">
                  <svg className="w-3 h-3 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                  </svg>
                </div>
                <span>Visualiza a dónde va tu dinero</span>
              </div>
              <div className="flex items-center gap-3 text-white/80">
                <div className="w-5 h-5 rounded-full bg-white/20 flex items-center justify-center">
                  <svg className="w-3 h-3 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                  </svg>
                </div>
                <span>Crea presupuestos personalizados</span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
