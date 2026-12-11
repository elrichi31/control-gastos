import type { Metadata } from "next"

export const metadata: Metadata = {
  title: "Crear cuenta gratis",
  description: "Crea tu cuenta gratis en BethaSpend: registra gastos, fija presupuestos y automatiza tus gastos recurrentes.",
  alternates: { canonical: "/auth/register" },
}

export default function RegisterLayout({ children }: { children: React.ReactNode }) {
  return children
}
