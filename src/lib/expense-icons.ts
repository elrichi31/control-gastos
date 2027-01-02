import { Banknote, Bus, CreditCard, Dumbbell, Film, Gift, GraduationCap, HeartPulse, Home, PawPrint, Plane, Shirt, type LucideIcon, ArrowLeftRight, Repeat, ShoppingCart, Tag, Utensils, Wallet, Zap } from "lucide-react"
import { getCategoriaColor } from "@/lib/constants"

const normalize = (name: string) => name.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase()
const pick = (name: string, rules: [RegExp, LucideIcon][], fallback: LucideIcon) => rules.find(([rule]) => rule.test(normalize(name)))?.[1] ?? fallback

/** Ícono por nombre: las categorías y métodos son del usuario, así que se reconocen por palabra clave. */
export const categoryIcon = (name: string) => pick(name, [
  [/suscrip|streaming|netflix|spotify/, Repeat],
  [/comida|alimenta|restaur|almuerzo|cafe/, Utensils],
  [/super|mercado|compra/, ShoppingCart],
  [/transporte|auto|gasolina|taxi|bus/, Bus],
  [/salud|medic|farmacia/, HeartPulse],
  [/ocio|entreten|cine|salida/, Film],
  [/casa|hogar|vivienda|alquiler|renta/, Home],
  [/mascota|perro|gato|veterinari/, PawPrint],
  [/gimnasio|gym|deporte/, Dumbbell],
  [/viaje|vacacion|vuelo|hotel/, Plane],
  [/regalo|donacion/, Gift],
  [/ropa|calzado|zapato/, Shirt],
  [/educacion|curso|universidad|colegio/, GraduationCap],
  [/servicio|luz|agua|internet/, Zap],
], Tag)

export const paymentIcon = (name: string) => pick(name, [
  [/efectivo|cash/, Banknote],
  [/transfer/, ArrowLeftRight],
  [/credito|debito|tarjeta|visa|mastercard|amex|american express|diners/, CreditCard],
], Wallet)

const TONES = ["text-chart-1", "text-chart-2", "text-chart-3", "text-chart-4", "text-chart-5"]

const TILES: Record<string, string> = { "text-chart-1": "bg-chart-1/10", "text-chart-2": "bg-chart-2/10", "text-chart-3": "bg-chart-3/10", "text-chart-4": "bg-chart-4/10", "text-chart-5": "bg-chart-5/10" }

const BADGES: Record<string, string> = { "text-chart-1": "bg-chart-1/15 border-chart-1/25", "text-chart-2": "bg-chart-2/15 border-chart-2/25", "text-chart-3": "bg-chart-3/15 border-chart-3/25", "text-chart-4": "bg-chart-4/15 border-chart-4/25", "text-chart-5": "bg-chart-5/15 border-chart-5/25" }

/** Fondo y borde de la pastilla, del mismo color que el ícono. */
export const categoryBadge = (name?: string | null) => BADGES[categoryTone(name)] ?? "bg-muted border-border"

/** Fondo suave del recuadro que enmarca el ícono de una categoría. */
export const categoryTile = (name?: string | null) => TILES[categoryTone(name)] ?? "bg-muted"

/** Color del ícono de una categoría: el de la paleta de categorías y, si no tiene, uno estable derivado del nombre. */
export function categoryTone(name?: string | null) {
  const known = getCategoriaColor(name).split(" ").find(token => token.startsWith("text-chart"))
  if (known) return known
  if (!name) return "text-muted-foreground"
  let hash = 0
  for (const char of normalize(name)) hash = (hash * 31 + char.charCodeAt(0)) >>> 0
  return TONES[hash % TONES.length]
}
