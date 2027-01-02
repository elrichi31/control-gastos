"use client"

import type { ReactNode } from "react"
import * as DialogPrimitive from "@radix-ui/react-dialog"
import { X } from "lucide-react"
import { DialogOverlay, DialogPortal } from "@/components/ui/dialog"

interface BottomSheetProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  title: string
  description: string
  children: ReactNode
  /** Botones fijos abajo, siempre a la vista. */
  footer: ReactNode
}

/** Panel que sube desde abajo en el teléfono: lo de atrás no se mueve y los botones quedan junto al pulgar. */
export function BottomSheet({ open, onOpenChange, title, description, children, footer }: BottomSheetProps) {
  return (
    <DialogPrimitive.Root open={open} onOpenChange={onOpenChange}>
      <DialogPortal>
        <DialogOverlay />
        <DialogPrimitive.Content className="fixed inset-x-0 bottom-0 z-50 mx-auto flex max-h-[calc(100dvh-env(safe-area-inset-top,0px)-2rem)] w-full max-w-lg flex-col rounded-t-2xl border border-b-0 border-border bg-background shadow-lg outline-none data-[state=open]:[animation-duration:200ms] data-[state=closed]:[animation-duration:150ms] data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=open]:slide-in-from-bottom data-[state=closed]:slide-out-to-bottom motion-reduce:animate-none">
          <div className="flex items-center justify-between gap-3 border-b border-border py-2 pl-5 pr-2">
            <DialogPrimitive.Title className="text-base font-semibold">{title}</DialogPrimitive.Title>
            <DialogPrimitive.Description className="sr-only">{description}</DialogPrimitive.Description>
            <DialogPrimitive.Close className="grid size-11 shrink-0 place-items-center rounded-lg text-muted-foreground transition-colors hover:bg-accent hover:text-foreground focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-ring">
              <X aria-hidden="true" className="size-4" /><span className="sr-only">Cerrar</span>
            </DialogPrimitive.Close>
          </div>
          <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-5 py-4">{children}</div>
          <div className="flex gap-2 border-t border-border px-5 pb-[calc(1rem+env(safe-area-inset-bottom,0px))] pt-3">{footer}</div>
        </DialogPrimitive.Content>
      </DialogPortal>
    </DialogPrimitive.Root>
  )
}
