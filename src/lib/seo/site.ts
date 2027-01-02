/** Fuente única de datos del sitio para metadata, JSON-LD, sitemap y robots. */
export const SITE_URL = (process.env.NEXT_PUBLIC_SITE_URL || 'https://bethaspend.com').replace(/\/+$/, '')
export const SITE_NAME = 'BethaSpend'
export const SITE_TITLE = 'BethaSpend: control de gastos personales, presupuestos y gastos recurrentes'
export const SITE_DESCRIPTION =
  'BethaSpend es una app gratuita para controlar tus gastos personales: registra gastos en segundos, fija presupuestos por categoría, automatiza gastos recurrentes y mira estadísticas claras de tu mes.'
export const SITE_KEYWORDS = [
  'control de gastos', 'app de gastos personales', 'presupuesto mensual', 'gastos recurrentes',
  'finanzas personales', 'administrar dinero', 'registro de gastos', 'ahorro', 'BethaSpend',
]
export const ORG = { name: 'Zenlorlabs', url: 'https://zenlorlabs.com' }

/** Rutas públicas e indexables; todo lo demás requiere sesión. */
export const PUBLIC_PATHS = ['/', '/auth/login', '/auth/register']

/** Rutas privadas: no deben rastrearse ni indexarse. */
export const PRIVATE_PATHS = [
  '/api/', '/dashboard', '/detalle-gastos', '/estadisticas', '/presupuesto', '/gastos-recurrentes',
  '/gastos-correo', '/conexiones', '/categorias', '/cuenta', '/form',
]

export const FAQ: { q: string; a: string }[] = [
  { q: '¿Qué es BethaSpend?', a: 'BethaSpend es una aplicación web para controlar gastos personales: registras tus gastos, los organizas en categorías y etiquetas, fijas presupuestos mensuales y ves estadísticas de tus hábitos de gasto.' },
  { q: '¿BethaSpend es gratis?', a: 'Sí. Puedes crear una cuenta y empezar a registrar tus gastos sin costo.' },
  { q: '¿Puedo llevar gastos recurrentes como suscripciones o servicios?', a: 'Sí. Configuras una vez tus pagos mensuales o semanales (internet, suscripciones, servicios) y BethaSpend los registra automáticamente en su fecha.' },
  { q: '¿Cómo funcionan los presupuestos?', a: 'Estableces un límite por categoría para cada mes y BethaSpend te muestra cuánto has gastado y cuánto te queda disponible antes de tu próximo gasto.' },
  { q: '¿Puedo instalar BethaSpend en mi teléfono?', a: 'Sí. BethaSpend es una PWA: puedes instalarla desde tu navegador en Android, iOS o escritorio y usarla como una app más.' },
  { q: '¿Puedo usar BethaSpend desde ChatGPT u otros asistentes de IA?', a: 'Sí. BethaSpend ofrece un servidor MCP con autenticación OAuth para que asistentes compatibles consulten y registren tus gastos con tu permiso explícito.' },
  { q: '¿Quién desarrolla BethaSpend?', a: 'BethaSpend es desarrollado por Zenlorlabs.' },
]
