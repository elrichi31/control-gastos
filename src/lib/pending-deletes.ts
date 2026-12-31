/** Borrados con "Deshacer": el gasto se oculta al instante y se elimina del servidor al vencer el
 *  plazo. No se borra para volver a crear: eso perdería el id y sus vínculos (correo, recurrente). */
export const UNDO_MS = 6000

type Commit = (options: { keepalive: boolean }) => Promise<void>
type Entry = { timer: ReturnType<typeof setTimeout>; commit: Commit; running?: Promise<void> }

const EMPTY: ReadonlySet<number> = new Set()
const entries = new Map<number, Entry>()
const listeners = new Set<() => void>()
let hidden: ReadonlySet<number> = EMPTY

function publish() {
  hidden = entries.size ? new Set(entries.keys()) : EMPTY
  listeners.forEach(listener => listener())
}

export const subscribePendingDeletes = (listener: () => void) => { listeners.add(listener); return () => { listeners.delete(listener) } }
export const pendingDeletes = () => hidden
export const noPendingDeletes = () => EMPTY

function run(id: number, keepalive: boolean): Promise<void> {
  const entry = entries.get(id)
  if (!entry) return Promise.resolve()
  clearTimeout(entry.timer)
  // `commit` avisa de sus propios errores; aquí solo importa volver a mostrar lo que siga existiendo.
  return entry.running ??= entry.commit({ keepalive }).catch(() => {}).finally(() => { entries.delete(id); publish() })
}

export function scheduleDelete(id: number, commit: Commit, delay = UNDO_MS) {
  if (entries.has(id)) return
  entries.set(id, { commit, timer: setTimeout(() => void run(id, false), delay) })
  publish()
}

/** false si el borrado ya salió hacia el servidor. */
export function undoDelete(id: number): boolean {
  const entry = entries.get(id)
  if (!entry || entry.running) return false
  clearTimeout(entry.timer)
  entries.delete(id)
  publish()
  return true
}

/** Al salir de la app o cerrar sesión no queda nadie para esperar el plazo. */
export const flushPendingDeletes = (keepalive = false) => Promise.all([...entries.keys()].map(id => run(id, keepalive))).then(() => {})
