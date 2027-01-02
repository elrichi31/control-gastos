require('./helpers/register-ts.cjs')
const { test } = require('node:test'), assert = require('node:assert/strict'), Module = require('node:module'), fs = require('node:fs'), path = require('node:path')
const { isBudgetLimit } = require('../src/lib/budget-limit.ts')

let rows, updates, inserts, columnMissing
const db = { from() {
  const filters = []; let update, insert
  const result = single => {
    if (columnMissing && [update, insert?.[0]].some(v => v && 'limite' in v)) return { data: null, error: { code: 'PGRST204', message: 'missing' } }
    if (insert) { inserts.push(insert[0]); return { data: [{ id: 99, ...insert[0] }], error: null } }
    const found = rows.filter(r => filters.every(([k, v]) => String(r[k]) === String(v)))
    if (update) { updates.push(update); found.forEach(r => Object.assign(r, update)) }
    return { data: single ? found[0] ?? null : found, error: null }
  }
  const q = { select: () => q, eq: (k, v) => { filters.push([k, v]); return q }, limit: () => q, order: () => q, insert: v => { insert = v; return q }, update: v => { update = v; return q },
    single: async () => result(true), then: (a, b) => Promise.resolve(result(false)).then(a, b) }
  return q
} }
const load = Module._load
Module._load = function (name, ...args) { return name === '@/lib/auth' ? { getAuthenticatedSupabaseClient: async () => ({ error: null, supabase: db, userId: 'a' }) } : load.call(this, name, ...args) }
const { PUT, POST } = require('../src/app/api/presupuestos/route.ts')
Module._load = load
const send = (method, body) => method(new Request('https://fixture.invalid/api/presupuestos', { method: 'POST', body: JSON.stringify(body) }))
test.beforeEach(() => { rows = [{ id: 1, user_id: 'a', anio: 2027, mes: 1, total: 300, limite: null }, { id: 2, user_id: 'b', anio: 2027, mes: 1, total: 50, limite: null }]; updates = []; inserts = []; columnMissing = false })

test('solo acepta montos positivos con centavos', () => {
  for (const ok of [1, 600, 0.01, 19.99, 1234.56]) assert.equal(isBudgetLimit(ok), true, String(ok))
  for (const bad of [0, -5, 1.005, NaN, Infinity, '600', null, 1e9]) assert.equal(isBudgetLimit(bad), false, String(bad))
})
test('crear con límite guarda el mismo monto como total vigente', async () => {
  const response = await send(POST, { anio: 2999, mes: 1, total: 5, limite: 600, gastos_registrados: 0, tendencia: null, estado: 'En progreso' })
  assert.equal(response.status, 200); assert.equal(inserts[0].limite, 600); assert.equal(inserts[0].total, 600); assert.equal(inserts[0].user_id, 'a')
})
test('crear un mes sin límite no toca la columna nueva', async () => {
  columnMissing = true
  assert.equal((await send(POST, { anio: 2999, mes: 1, total: 0, gastos_registrados: 0, tendencia: null, estado: 'En progreso' })).status, 200)
  assert.equal('limite' in inserts[0], false)
})
test('con límite, la suma de las categorías no lo pisa; sin él, sigue mandando la suma', async () => {
  await send(PUT, { presupuesto_mensual_id: 1, total: 320, gastos_registrados: 3 })
  assert.equal(rows[0].total, 320)
  await send(PUT, { presupuesto_mensual_id: 1, limite: 600 })
  assert.deepEqual([rows[0].limite, rows[0].total], [600, 600])
  await send(PUT, { presupuesto_mensual_id: 1, total: 410, gastos_registrados: 4 })
  assert.deepEqual([rows[0].limite, rows[0].total, rows[0].gastos_registrados], [600, 600, 4])
  await send(PUT, { presupuesto_mensual_id: 1, limite: null, total: 410 })
  assert.deepEqual([rows[0].limite, rows[0].total], [null, 410])
})
test('rechaza montos inválidos, quitar el límite sin total y presupuestos ajenos', async () => {
  for (const limite of [0, -1, '600', 1.001]) assert.equal((await send(PUT, { presupuesto_mensual_id: 1, limite })).status, 400)
  assert.equal((await send(POST, { anio: 2999, mes: 1, limite: -1 })).status, 400)
  assert.equal((await send(PUT, { presupuesto_mensual_id: 1, limite: null })).status, 400)
  assert.equal((await send(PUT, { presupuesto_mensual_id: 2, limite: 600 })).status, 404)
  assert.equal(updates.length, 0); assert.equal(inserts.length, 0)
})
test('sin la migración avisa con claridad y lo demás sigue funcionando', async () => {
  columnMissing = true
  const response = await send(PUT, { presupuesto_mensual_id: 1, limite: 600 })
  assert.equal(response.status, 503); assert.match((await response.json()).error, /20261023/)
  assert.equal((await send(PUT, { presupuesto_mensual_id: 1, total: 320, gastos_registrados: 3 })).status, 200)
})
test('la migración es repetible y la base rechaza límites de cero', async () => {
  const { PGlite } = await import('@electric-sql/pglite')
  const pg = new PGlite(), sql = fs.readFileSync(path.join(__dirname, '../supabase/migrations/20261023_budget_limit.sql'), 'utf8')
  await pg.exec('create table presupuesto_mensual(id serial primary key, total numeric(10,2) not null); insert into presupuesto_mensual(total) values (300);')
  await pg.exec(sql); await pg.exec(sql)
  assert.deepEqual((await pg.query('select total, limite from presupuesto_mensual')).rows, [{ total: '300.00', limite: null }])
  await pg.exec('update presupuesto_mensual set limite = 600')
  await assert.rejects(pg.exec('update presupuesto_mensual set limite = 0'), /limite_positivo/)
  await pg.close()
})
