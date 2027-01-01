import { normalizeName } from '@/lib/bank-emails'
import { computeForeignTax, foreignTaxFromStored, parseStoredForeignTax } from '@/lib/foreign-tax'
import type { PlanningRule } from '@/lib/month-planning'

// Coincidencias entre lo detectado en el correo y los gastos que ya existen.
export type RecurringMatch = { id: number; fecha: string; esperado: number; cobrado: number; diferencia: number; total: number; impuestos: boolean }

type RecurringRow = PendingMovement & { descripcion: string; descripcion_original?: string }
type RecurringExpense = ExistingExpense & { gasto_recurrente_id?: number | null }
/** Cobro que ya se enlazó con una regla: evita ofrecer la misma fecha y enseña cómo lo llama el banco. */
export type LinkedCharge = { recurrente_id: number | null; fecha_programada: string | null; descripcion?: string; monto: number | string }

// El banco muestra la empresa, no el producto. ponytail: lista corta; lo demás se aprende al enlazar a mano.
const BRANDS = [['apple', 'icloud', 'itunes'], ['openai', 'chatgpt'], ['anthropic', 'claude'], ['google', 'youtube'], ['amazon', 'prime', 'audible'], ['microsoft', 'xbox', 'onedrive'], ['hbo', 'hbomax', 'max']]
const GENERIC = new Set(['pago', 'plan', 'premium', 'mensual', 'mensualidad', 'anual', 'server', 'servidor', 'servicio', 'cuenta', 'tarjeta', 'suscripcion', 'music', 'cloud', 'casa'])

const near = (a: number, b: number) => b > 0 && Math.abs(a - b) <= b * 0.15
const brandOf = (word: string) => BRANDS.findIndex(group => group.includes(word))
const expectedBase = (rule: PlanningRule) => parseStoredForeignTax(rule.impuesto_exterior)?.base ?? Number(rule.monto)

/** "ANTHROPIC* CLAUDE SUB +1415… US" → "anthropic claude"; una transferencia conserva el nombre completo. */
function merchantKey(descripcion: string) {
  const name = normalizeName(descripcion)
  return /^(transferencia|deuna) a /.test(name) ? name : name.split(' ').filter(word => !/\d/.test(word)).slice(0, 2).join(' ')
}

/** El nombre completo basta. Una palabra en común, la marca o un enlace anterior exigen además un monto parecido (±15%). */
function recognizes(rule: PlanningRule, row: RecurringRow, links: LinkedCharge[]) {
  const name = normalizeName(rule.descripcion)
  const mails = [row.descripcion, row.descripcion_original ?? ''].map(normalizeName)
  if (name.length >= 4 && mails.some(mail => ` ${mail} `.includes(` ${name} `))) return true
  const key = merchantKey(row.descripcion_original ?? row.descripcion)
  if (key && links.some(link => link.recurrente_id === rule.id && link.descripcion && merchantKey(link.descripcion) === key && near(row.monto, Number(link.monto)))) return true
  if (!near(row.monto, expectedBase(rule))) return false
  const mailWords = new Set(mails.flatMap(mail => mail.split(' ')))
  const mailBrands = new Set([...mailWords].map(brandOf).filter(brand => brand >= 0))
  return [...name.split(' '), name.replace(/ /g, '')].some(word => mailBrands.has(brandOf(word)) ||
    (word.length >= 4 && !/^\d+$/.test(word) && !GENERIC.has(word) && mailWords.has(word)))
}

/** Vencimientos de la regla a ±days del correo que aún se pueden confirmar, del más cercano al más lejano. */
function occurrences(row: RecurringRow, rule: PlanningRule, expenses: RecurringExpense[], links: LinkedCharge[], days: number): Candidate[] {
  const result: Candidate[] = []
  for (let offset = -days; offset <= days; offset++) {
    const date = new Date(Date.parse(row.fecha) + offset * DAY)
    const fecha = date.toISOString().slice(0, 10)
    if (fecha < rule.fecha_inicio || (rule.fecha_fin && fecha > rule.fecha_fin)) continue
    if (!scheduledOn(rule, date)) continue
    if (links.some(link => link.recurrente_id === rule.id && link.fecha_programada === fecha)) continue
    const expense = expenses.find(e => e.gasto_recurrente_id === rule.id && e.fecha === fecha)
    // Una fecha omitida/consumida o anterior al cursor no se vuelve a crear.
    if (!expense && (!rule.activo || !rule.proxima_fecha || fecha < rule.proxima_fecha || (rule.ultima_fecha_generada && fecha <= rule.ultima_fecha_generada))) continue
    const tax = parseStoredForeignTax(rule.impuesto_exterior)
    const expected = expectedBase(rule)
    result.push({ gasto: expense ?? { id: -rule.id, descripcion: rule.descripcion, monto: Number(rule.monto), fecha }, kind: 'otro', dias: Math.abs(offset),
      recurrente: { id: rule.id, fecha, esperado: expected, cobrado: row.monto, diferencia: Math.round((row.monto - expected) * 100) / 100, total: computeForeignTax(row.monto, foreignTaxFromStored(tax)).total, impuestos: !!tax } })
  }
  return result.sort((a, b) => a.dias - b.dias)
}

const byCloseness = (a: Candidate, b: Candidate) => a.dias - b.dias || Math.abs(a.recurrente!.diferencia) - Math.abs(b.recurrente!.diferencia)

/** Sugerencias por comercio y calendario (±3 días), nunca solo por precio.
 * Solamente la confirmación explícita escribe datos. */
export function findRecurringCandidates(row: RecurringRow, rules: PlanningRule[], expenses: RecurringExpense[], links: LinkedCharge[] = []): Candidate[] {
  if (row.tipo !== 'gasto') return []
  return rules.filter(rule => recognizes(rule, row, links)).flatMap(rule => occurrences(row, rule, expenses, links, 3)).sort(byCloseness)
}

/** Para enlazar a mano: el vencimiento más cercano de cada regla, sin mirar el nombre (mismos límites que la RPC). */
export function findLinkableRecurring(row: RecurringRow, rules: PlanningRule[], expenses: RecurringExpense[], links: LinkedCharge[] = []): Candidate[] {
  if (row.tipo !== 'gasto') return []
  return rules.flatMap(rule => occurrences(row, rule, expenses, links, rule.frecuencia === 'semanal' ? 3 : 15).slice(0, 1)).sort(byCloseness)
}

/** Una diferencia grande suele ser un gasto compartido, no un cambio de precio: por defecto se respeta el monto propio. */
export const looksShared = (match: RecurringMatch) => match.cobrado > match.esperado * 1.25

export type RecurringEmailStatus = { estado: 'confirmado' | 'sin_confirmar' | 'sin_vencimientos'; fecha: string | null; fecha_correo?: string; monto?: number }
export type RecurringEmailEvidence = { recurrente_id: number | null; fecha_programada: string | null; fecha: string; monto: number }

function scheduledOn(rule: PlanningRule, date: Date) {
  const month = date.getUTCMonth() + 1
  const last = new Date(Date.UTC(date.getUTCFullYear(), month, 0)).getUTCDate()
  return rule.frecuencia === 'semanal' ? (date.getUTCDay() || 7) === Number(rule.dia_semana)
    : date.getUTCDate() === Math.min(Number(rule.dia_mes), last) && (rule.frecuencia !== 'anual' || month === Number(rule.mes_anual))
}

/** Último vencimiento del calendario; la ausencia de evidencia NO demuestra impago. */
export function recurringEmailStatus(rule: PlanningRule, evidence: RecurringEmailEvidence[], today: string): RecurringEmailStatus {
  // El banco puede cobrar unos días antes del vencimiento: ese cobro ya confirmado manda.
  const limit = new Date(Date.parse(today) + 15 * DAY).toISOString().slice(0, 10)
  const early = evidence.find(c => c.recurrente_id === rule.id && c.fecha_programada && c.fecha_programada > today && c.fecha_programada <= limit)
  if (early) return { estado: 'confirmado', fecha: early.fecha_programada, fecha_correo: early.fecha, monto: Number(early.monto) }
  const end = rule.fecha_fin && rule.fecha_fin < today ? rule.fecha_fin : today
  for (let offset = 0; offset <= 366; offset++) {
    const date = new Date(Date.parse(end) - offset * DAY)
    const fecha = date.toISOString().slice(0, 10)
    if (fecha < rule.fecha_inicio) break
    if (!scheduledOn(rule, date)) continue
    const mail = evidence.find(c => c.recurrente_id === rule.id && c.fecha_programada === fecha)
    return mail ? { estado: 'confirmado', fecha, fecha_correo: mail.fecha, monto: Number(mail.monto) } : { estado: 'sin_confirmar', fecha }
  }
  return { estado: 'sin_vencimientos', fecha: null }
}

export type ExistingExpense = { id: number; descripcion: string; monto: number; fecha: string; categoria?: { nombre: string } | null }
export type PendingMovement = { tipo: 'gasto' | 'ingreso'; fecha: string; monto: number }
/** igual: mismo monto. mitad: un gasto registró la mitad (gasto compartido). */
export type Candidate = {
  recurrente?: RecurringMatch
  gasto: ExistingExpense; kind: 'igual' | 'mitad' | 'otro'; dias: number
  /** De Jev, si estuvo disponible. */
  veredicto?: 'encaja' | 'desconocido' | 'no_encaja'; probabilidad?: number
}

const DAY = 86_400_000
const dayDiff = (a: string, b: string) => Math.round((Date.parse(a) - Date.parse(b)) / DAY)
const same = (a: number, b: number) => Math.abs(a - b) < 0.005

/**
 * gasto: gastos de ±2 días con el mismo monto o con la mitad (lo registraste ya dividido).
 * ingreso: gastos de hasta 20 días antes de los que descontar lo recibido; primero los que
 * valen el doble (te devolvieron justo la mitad). Nunca un gasto que quedaría en cero o negativo.
 */
export function findCandidates(row: PendingMovement, gastos: ExistingExpense[]): Candidate[] {
  const rank = { igual: 0, mitad: 1, otro: 2 }
  if (row.tipo === 'ingreso') {
    return gastos
      .map(gasto => ({ gasto, dias: dayDiff(row.fecha, gasto.fecha) }))
      .filter(({ gasto, dias }) => dias >= -1 && dias <= 20 && gasto.monto > row.monto + 0.005)
      .map(({ gasto, dias }) => ({ gasto, dias: Math.abs(dias), kind: same(gasto.monto, row.monto * 2) ? 'mitad' as const : 'otro' as const }))
      .sort((a, b) => rank[a.kind] - rank[b.kind] || a.dias - b.dias)
      .slice(0, 5)
  }
  return gastos
    .map(gasto => ({ gasto, dias: Math.abs(dayDiff(row.fecha, gasto.fecha)) }))
    .filter(({ dias }) => dias <= 2)
    .flatMap(({ gasto, dias }): Candidate[] => same(gasto.monto, row.monto) ? [{ gasto, dias, kind: 'igual' }]
      : same(gasto.monto, row.monto / 2) ? [{ gasto, dias, kind: 'mitad' }] : [])
    .sort((a, b) => rank[a.kind] - rank[b.kind] || a.dias - b.dias)
    .slice(0, 3)
}
