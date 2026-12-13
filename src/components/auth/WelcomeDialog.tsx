'use client'

import { CheckCircle2 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'

export function WelcomeDialog({ open, email, onClose }: { open: boolean; email: string; onClose: () => void }) {
  return (
    <Dialog open={open} onOpenChange={next => { if (!next) onClose() }}>
      <DialogContent className="max-w-md text-center">
        <DialogHeader className="items-center space-y-3 sm:text-center">
          <div className="grid size-16 place-items-center rounded-full bg-primary/10 text-primary">
            <CheckCircle2 className="size-9" aria-hidden="true" />
          </div>
          <DialogTitle className="text-2xl font-semibold">¡Bienvenido a BethaSpend!</DialogTitle>
          <DialogDescription className="text-base">
            Tu cuenta ya está confirmada{email ? <> para <span className="font-medium text-foreground">{email}</span></> : null}. Inicia sesión para empezar a organizar tus gastos.
          </DialogDescription>
        </DialogHeader>
        <DialogFooter className="sm:justify-center">
          <Button className="h-12 w-full" onClick={onClose}>Iniciar sesión</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
