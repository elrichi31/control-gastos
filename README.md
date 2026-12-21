# BethaSpend

Aplicación web para controlar gastos personales: registro de gastos, presupuestos mensuales, gastos recurrentes automatizados, importación de movimientos bancarios desde el correo y estadísticas. Desarrollada por **Zenlorlabs**.

Sitio público: <https://bethaspend.com>

## Características

- **Registro de gastos** con categorías, métodos de pago, filtros y agrupación por día, semana o mes.
- **Presupuestos mensuales** por categoría con seguimiento y planificación del mes.
- **Gastos recurrentes** generados automáticamente por un cron diario. Ver [docs/RECURRING_EXPENSES.md](docs/RECURRING_EXPENSES.md).
- **Estadísticas y proyecciones** con gráficos (Recharts).
- **Etiquetas en gastos**. Ver [docs/EXPENSE_TAGS.md](docs/EXPENSE_TAGS.md).
- **Compras en el exterior** con impuesto. Ver [docs/FOREIGN_TAX.md](docs/FOREIGN_TAX.md).
- **Importación de movimientos bancarios desde el correo** (Yahoo, vía IMAP) y sugerencias web. Ver [docs/WEB_EXPENSE_SUGGESTIONS.md](docs/WEB_EXPENSE_SUGGESTIONS.md).
- **PWA instalable** con caché offline controlada. Ver [docs/PWA.md](docs/PWA.md).
- **Multiusuario** con NextAuth (login con Google opcional) y registro de sesiones.
- **Integración MCP con asistentes de IA**: la landing lista ChatGPT, Claude y Grok Bot como asistentes compatibles. Un servidor MCP con OAuth permite consultar y gestionar tus gastos con tu permiso, revocable en cualquier momento. Configuración y herramientas en [docs/MCP.md](docs/MCP.md).

## Stack

| Área | Tecnología |
| --- | --- |
| Framework | Next.js `^16.4.6` (App Router, build con `--webpack`) |
| UI | React `^18.3.1`, Tailwind CSS `^4.3.3`, Radix UI, lucide-react, sonner, next-themes |
| Lenguaje | TypeScript `^5` |
| Base de datos | Supabase (PostgreSQL) con `@supabase/supabase-js` `^2.52.1` |
| Autenticación | next-auth `4.24.15` |
| Datos en cliente | TanStack React Query `^5.104.5` |
| Gráficos | Recharts `^3.1.0` |
| Validación | Zod `^4.6.7` |
| MCP | `@modelcontextprotocol/sdk` `^1.32.2` |
| Correo | imapflow `^2.2.5`, mailparser `^3.9.35` |
| PWA | Serwist `^9.5.12` |
| Utilidades | date-fns `^2.30.0`, class-variance-authority, clsx, tailwind-merge |

## Estructura del proyecto

```
src/
├── app/                  # App Router: páginas y API Routes
│   ├── api/              # auth, categorias, cron, dashboard, email-import, estadisticas,
│   │                     # gastos, gastos-recurrentes, mcp, metodos_pago, mobile,
│   │                     # movimientos-categoria, presupuesto-*, presupuestos
│   ├── auth/             # Páginas de autenticación
│   ├── conexiones/       # Sesiones y conexiones MCP
│   ├── dashboard/        # Panel principal
│   ├── detalle-gastos/   # Vista detallada de gastos
│   ├── estadisticas/     # Análisis y gráficos
│   ├── form/             # Formulario de gastos
│   ├── gastos-correo/    # Revisión de movimientos importados del correo
│   ├── gastos-recurrentes/
│   ├── presupuesto/
│   └── sw.ts             # Service worker (PWA)
├── components/           # auth, brand, conexiones, dashboard, detalle-gastos, gastos,
│                         # gastos-recurrentes, landing, layout, presupuesto, stats, ui
├── hooks/                # Hooks de React (datos, filtros, presupuestos, estadísticas)
├── lib/                  # Lógica de dominio y utilidades
│   ├── auth/  constants/  database/  mcp/  pwa/  query/  seo/  utils/
│   └── *.ts              # correo bancario, proyecciones, recurrentes, impuesto exterior, etc.
├── services/             # Capa de acceso a la API desde el cliente
└── types/                # Tipos de TypeScript
supabase/migrations/      # Migraciones SQL (aplicar en orden por nombre)
tests/                    # Pruebas con node:test (*.test.cjs)
docs/                     # Documentación técnica
scripts/                  # generate-icons.js, measure-front-bundles.mjs, yahoo-probe.mjs
```

## Inicio rápido

**Requisitos:** Node.js 20 (la imagen del `Dockerfile` usa `node:20-alpine`) y npm (el repo incluye `package-lock.json`).

```bash
git clone https://github.com/elrichi31/control-gastos.git
cd control-gastos
npm install
cp .env.example .env.local   # completar los valores
```

Después:

1. Crea un proyecto en [Supabase](https://supabase.com).
2. Aplica en orden, por nombre, las migraciones de `supabase/migrations/` (por ejemplo desde el SQL Editor).
3. Cada tabla nueva debe activar RLS y revocar `anon`/`authenticated` (ver [docs/CODE_REVIEW.md](docs/CODE_REVIEW.md)).
4. Ejecuta `npm run dev` y abre <http://localhost:3000>.

## Variables de entorno

Plantilla completa en [.env.example](.env.example). Solo se listan nombres; nunca subas valores reales.

| Bloque | Variables | Requerida |
| --- | --- | --- |
| Supabase | `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY` | Sí |
| NextAuth | `NEXTAUTH_SECRET` | Sí |
| NextAuth | `NEXTAUTH_URL` | Sí en producción |
| Google | `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `AUTH_GOOGLE_ACCOUNTS` | Opcional (sin ellas no hay login con Google) |
| Sesiones | `AUTH_SESSION_NOT_BEFORE`, `AUTH_SESSION_REGISTRY_ENABLED` | Opcional |
| Cron | `CRON_SECRET` | Sí para los cron (sin ella responden 503) |
| MCP | `MCP_PUBLIC_ORIGIN` | Obligatoria solo para activar MCP |
| MCP (modo legacy) | `MCP_CLIENT_ID`, `MCP_CLIENT_SECRET`, `MCP_REDIRECT_URIS` | Opcional |
| Correo Yahoo | `YAHOO_EMAIL`, `YAHOO_APP_PASSWORD`, `YAHOO_IMPORT_USER_ID` | Opcional (sin las tres, `sync-email` no importa) |
| Jev / Typesafe | `TYPESAFE_API_KEY` | Opcional |

Mínimo para levantar la app: las tres de Supabase, `NEXTAUTH_URL` y `NEXTAUTH_SECRET`.

## Scripts

| Comando | Descripción |
| --- | --- |
| `npm run dev` | `next dev` |
| `npm run build` | `next build --webpack` |
| `npm run start` | `next start` |
| `npm test` | `node --test tests/*.test.cjs` |
| `npm run typecheck` | `tsc --noEmit` |
| `npm run lint` | `eslint .` |

Las pruebas usan el runner nativo de Node (`node:test`) sobre `tests/*.test.cjs`; `tests/helpers/` contiene utilidades compartidas y algunas pruebas de base de datos usan `@electric-sql/pglite`.

## Gastos recurrentes

1. El usuario crea una regla con su frecuencia. Guardar la regla no genera un gasto inmediatamente.
2. El cron diario procesa las reglas vencidas.
3. El gasto real se crea en la tabla `gasto` con `is_recurrent: true`.
4. El usuario puede eliminar un gasto individual o desactivar la serie completa.

Modelo, compatibilidad y activación en [docs/RECURRING_EXPENSES.md](docs/RECURRING_EXPENSES.md).

## Cron jobs (Dokploy)

Un Schedule diario (`5 5 * * *` UTC = 00:05 en Ecuador, shell `sh`) dentro del contenedor genera los gastos recurrentes vencidos:

```sh
wget -qO- --header="Authorization: Bearer $CRON_SECRET" http://127.0.0.1:3000/api/cron/process-recurring-expenses
```

Otro Schedule cada 30 min (`*/30 * * * *`, shell `sh`) trae los movimientos bancarios del correo de las últimas 2 semanas:

```sh
wget -qO- --header="Authorization: Bearer $CRON_SECRET" http://127.0.0.1:3000/api/cron/sync-email
```

La imagen es `node:20-alpine`: trae `wget` pero **no** `curl`. La última corrida de cada cron se ve en el sidebar (Automatizaciones).

## Despliegue

El repo incluye un `Dockerfile` (build multi-etapa sobre `node:20-alpine`, expone el puerto 3000 y arranca con `node server.js`), pensado para Dokploy junto con los Schedules anteriores. Configura las variables de entorno en la plataforma y aplica las migraciones en Supabase antes de desplegar.

## Documentación

- [docs/MCP.md](docs/MCP.md): servidor MCP, OAuth y conexión de asistentes
- [docs/API_BACKEND.md](docs/API_BACKEND.md): API del backend
- [docs/AUTHENTICATION_SETUP.md](docs/AUTHENTICATION_SETUP.md): configuración de autenticación
- [docs/security-hardening.md](docs/security-hardening.md) y [docs/security-sessions.md](docs/security-sessions.md): seguridad y sesiones
- [docs/CODE_REVIEW.md](docs/CODE_REVIEW.md): revisión de código y reglas de RLS
- [docs/RECURRING_EXPENSES.md](docs/RECURRING_EXPENSES.md), [docs/EXPENSE_TAGS.md](docs/EXPENSE_TAGS.md), [docs/FOREIGN_TAX.md](docs/FOREIGN_TAX.md), [docs/WEB_EXPENSE_SUGGESTIONS.md](docs/WEB_EXPENSE_SUGGESTIONS.md), [docs/PWA.md](docs/PWA.md)
- [docs/design/landing.md](docs/design/landing.md) y [docs/design/landing-system.md](docs/design/landing-system.md): diseño de la landing

## Licencia

Este proyecto se declara de código abierto bajo licencia MIT.
