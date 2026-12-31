"use client"

import { useEffect, useState } from "react"
import dynamic from "next/dynamic"
import { useExpenseDialog } from "@/components/gastos/ExpenseDialogProvider"
import type { Gasto } from "@/types"

const fallback = () => <p role="status" className="fixed inset-x-4 top-20 z-50 rounded-lg border bg-background p-4 text-center shadow-lg">Abriendo…</p>
const QuickSearch = dynamic(() => import("./QuickSearch").then(m => m.QuickSearch), { loading: fallback })
const EditExpenseDialog = dynamic(() => import("@/components/gastos/EditExpenseDialog").then(m => m.EditExpenseDialog), { loading: fallback })

/** Atajos de toda la app: Ctrl/⌘ + K busca y N registra un gasto. */
export function QuickSearchHost({ open, onOpenChange }: { open: boolean; onOpenChange: (open: boolean) => void }) {
  const { openExpense } = useExpenseDialog()
  const [editing, setEditing] = useState<Gasto | null>(null)

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.defaultPrevented || event.repeat || event.altKey) return
      const key = event.key.toLowerCase()
      const search = key === "k" && (event.ctrlKey || event.metaKey) && !event.shiftKey
      const create = key === "n" && !event.ctrlKey && !event.metaKey && !event.shiftKey
      if (!search && !create) return
      // Con una ventana modal abierta (no el aviso de instalar la app) o escribiendo, la tecla es de quien tiene el foco.
      if (document.querySelector('[role="dialog"][data-state="open"], [role="alertdialog"], [role="menu"], [role="listbox"]')) return
      if (create && (event.target as HTMLElement | null)?.closest?.('input, textarea, select, [contenteditable="true"]')) return
      event.preventDefault()
      if (search) onOpenChange(true)
      else openExpense("normal")
    }
    document.addEventListener("keydown", onKey)
    return () => document.removeEventListener("keydown", onKey)
  }, [onOpenChange, openExpense])

  return <>
    {open && <QuickSearch onClose={() => onOpenChange(false)} onEdit={setEditing} />}
    {editing && <EditExpenseDialog expense={editing} open onOpenChange={next => { if (!next) setEditing(null) }} onSaved={() => {}} />}
  </>
}
