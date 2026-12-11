import type { Metadata } from "next"

export const metadata: Metadata = {
  title: "Iniciar sesión",
  description: "Inicia sesión en BethaSpend para ver tus gastos, presupuestos y estadísticas.",
  alternates: { canonical: "/auth/login" },
}

export default function LoginLayout({ children }: { children: React.ReactNode }) {
  return children
}
