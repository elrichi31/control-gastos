"use client"

import { useState } from "react"
import { Pencil, Plus, Trash2 } from "lucide-react"
import { ActionMenu } from "@/components/ui/action-menu"
import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import { CatalogNameDialog } from "@/components/categorias/CatalogNameDialog"
import { DeleteCatalogDialog } from "@/components/categorias/DeleteCatalogDialog"
import type { CatalogItem, CatalogKind } from "@/lib/catalog"
import { categoryIcon, categoryTile, categoryTone, paymentIcon } from "@/lib/expense-icons"

const TEXT = {
  categoria: { title: "Categorías", add: "Nueva", addLabel: "Nueva categoría", own: "Tuyas", empty: "Aún no tienes categorías propias. Crea una para lo que no encaja en las de la app, como Mascotas o Viajes." },
  metodo_pago: { title: "Métodos de pago", add: "Nuevo", addLabel: "Nuevo método de pago", own: "Tuyos", empty: "Aún no tienes métodos propios. Crea uno por tarjeta o cuenta, como Visa Produbanco, para saber con cuál pagaste." },
}
type Action = { type: "create" } | { type: "rename" | "delete"; item: CatalogItem }

export function CatalogSection({ kind, items }: { kind: CatalogKind; items: readonly { id: number; nombre: string; propia?: boolean }[] }) {
  const [action, setAction] = useState<Action | null>(null)
  const text = TEXT[kind]
  const own = items.filter(item => item.propia).map(item => ({ ...item, propia: true }))
  const shared = items.filter(item => !item.propia)
  const iconFor = (name: string) => kind === "categoria"
    ? { Icon: categoryIcon(name), tone: categoryTone(name), tile: categoryTile(name) }
    : { Icon: paymentIcon(name), tone: "text-muted-foreground", tile: "bg-muted" }
  const close = () => setAction(null)

  return (
    <Card className="p-5">
      <div className="flex items-center justify-between gap-3">
        <h2 className="text-base font-semibold">{text.title}</h2>
        <Button size="sm" aria-label={text.addLabel} aria-haspopup="dialog" onClick={() => setAction({ type: "create" })}><Plus aria-hidden="true" />{text.add}</Button>
      </div>

      <h3 className="mt-4 text-xs font-medium text-muted-foreground">{text.own}</h3>
      {own.length === 0 ? <p className="mt-2 rounded-lg border border-dashed border-border px-4 py-5 text-sm text-muted-foreground">{text.empty}</p> : (
        <ul className="mt-1 divide-y divide-border">
          {own.map(item => {
            const { Icon, tone, tile } = iconFor(item.nombre)
            return (
              <li key={item.id} className="flex items-center gap-3 py-2">
                <span aria-hidden="true" className={`grid size-9 shrink-0 place-items-center rounded-lg ${tile}`}><Icon className={`size-4 ${tone}`} /></span>
                <span className="min-w-0 flex-1 truncate text-sm font-medium" title={item.nombre}>{item.nombre}</span>
                <ActionMenu label={`Opciones de ${item.nombre}`} items={[
                  { label: "Renombrar", icon: Pencil, onSelect: () => setAction({ type: "rename", item }) },
                  { label: "Eliminar", icon: Trash2, destructive: true, onSelect: () => setAction({ type: "delete", item }) },
                ]} />
              </li>
            )
          })}
        </ul>
      )}

      <h3 className="mt-5 text-xs font-medium text-muted-foreground">De la app</h3>
      <ul className="mt-2 flex flex-wrap gap-2">
        {shared.map(item => {
          const { Icon, tone } = iconFor(item.nombre)
          return <li key={item.id} className="inline-flex min-h-8 items-center gap-1.5 rounded-full border border-border px-3 text-[13px] text-muted-foreground"><Icon aria-hidden="true" className={`size-3.5 ${tone}`} />{item.nombre}</li>
        })}
      </ul>

      {action?.type === "create" && <CatalogNameDialog kind={kind} onClose={close} />}
      {action?.type === "rename" && <CatalogNameDialog kind={kind} item={action.item} onClose={close} />}
      {action?.type === "delete" && <DeleteCatalogDialog kind={kind} item={action.item} options={items.filter(item => item.id !== action.item.id)} onClose={close} />}
    </Card>
  )
}
