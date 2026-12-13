'use client'

import { useEffect } from 'react'
import { usePathname } from 'next/navigation'
import { readConfirmationHash } from '@/lib/auth/confirmation-hash'

/**
 * Si Supabase no respeta la ruta pedida (p. ej. falta en Redirect URLs) manda al inicio con el resultado en el
 * fragmento (#). Aquí se reenvía al login, que sabe mostrar el modal de bienvenida o de nueva contraseña.
 */
export function AuthLinkForwarder() {
  const pathname = usePathname()
  useEffect(() => {
    if (pathname === '/auth/login' || pathname === '/auth/reset-password') return
    if (readConfirmationHash(window.location.hash)) window.location.replace('/auth/login' + window.location.hash)
  }, [pathname])
  return null
}
