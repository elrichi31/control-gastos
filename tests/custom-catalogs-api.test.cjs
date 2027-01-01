require('./helpers/register-ts.cjs')
const { test } = require('node:test'), assert = require('node:assert/strict'), Module = require('node:module')
let calls, rows, rpcResult, authenticated = true, migrated = true
const owner = 'owner'
const db = {
  from(table) {
    const call = { table, filters: [] }; calls.push(call)
    const q = {
      select(columns) { call.columns = columns; return q }, or(value) { call.or = value; return q }, order() { return q },
      eq(k, v) { call.filters.push([k, v]); return q }, insert(value) { call.insert = value; return q }, update(value) { call.update = value; return q },
      single: async () => ({ data: { id: 50, nombre: call.insert.nombre }, error: null }),
      maybeSingle: async () => { const id = call.filters.find(([k]) => k === 'id')[1]; const row = rows.find(r => r.id === id && r.user_id === owner); return { data: row ? { id, nombre: call.update.nombre } : null, error: null } },
      then: resolve => resolve(!migrated && call.columns.includes('user_id') ? { data: null, error: { code: '42703' } } : { data: rows, error: null }),
    }
    return q
  },
  rpc: async (name, args) => { calls.push({ rpc: name, args }); return { data: rpcResult, error: null } },
}
const load = Module._load
Module._load = function (id, ...args) { if (id === '@/lib/auth') return { getAuthenticatedSupabaseClient: async () => authenticated ? { error: null, userId: owner, supabase: db } : { error: Response.json({ error: 'No autorizado' }, { status: 401 }) } }; return load.call(this, id, ...args) }
const list = require('../src/app/api/categorias/route.ts'), item = require('../src/app/api/categorias/[id]/route.ts')
const pays = require('../src/app/api/metodos_pago/route.ts')
Module._load = load
const reset = () => { calls = []; rows = [{ id: 1, nombre: 'Alimentación', user_id: null }, { id: 20, nombre: 'Mascotas', user_id: owner }]; migrated = true }
const request = (method, body, query = '') => new Request('https://fixture.invalid/api/categorias' + query, { method, ...(body === undefined ? {} : { headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) }) })
const params = id => ({ params: Promise.resolve({ id: String(id) }) })

test('el catálogo trae lo compartido y lo propio, sin exponer dueños', async () => {
  reset()
  const response = await list.GET(request('GET'))
  assert.deepEqual(await response.json(), [{ id: 1, nombre: 'Alimentación', propia: false }, { id: 20, nombre: 'Mascotas', propia: true }])
  assert.equal(calls[0].or, 'user_id.is.null,user_id.eq.owner')
})

test('antes de la migración sigue mostrando el catálogo compartido', async () => {
  reset(); migrated = false; rows = [{ id: 1, nombre: 'Salud' }]
  assert.deepEqual(await (await pays.GET(request('GET'))).json(), [{ id: 1, nombre: 'Salud', propia: false }])
})

test('crear guarda con el dueño de la sesión y rechaza nombres inválidos o repetidos', async () => {
  reset()
  const created = await list.POST(request('POST', { nombre: '  Viajes   largos ', user_id: 'otro' }))
  assert.equal(created.status, 201); assert.deepEqual(await created.json(), { id: 50, nombre: 'Viajes largos', propia: true })
  assert.deepEqual(calls.find(c => c.insert).insert, { nombre: 'Viajes largos', user_id: owner })
  for (const nombre of ['', '   ', null, 5, 'x'.repeat(41), 'a\u0000b']) { reset(); assert.equal((await list.POST(request('POST', { nombre }))).status, 400); assert.equal(calls.length, 0) }
  for (const nombre of ['alimentacion', 'MASCOTAS']) { reset(); assert.equal((await list.POST(request('POST', { nombre }))).status, 409); assert.ok(!calls.some(c => c.insert)) }
  reset(); rows = Array.from({ length: 100 }, (_, i) => ({ id: i + 1, nombre: `C${i}`, user_id: owner }))
  assert.equal((await list.POST(request('POST', { nombre: 'Otra' }))).status, 400)
})

test('renombrar solo toca lo propio', async () => {
  reset()
  assert.equal((await item.PUT(request('PUT', { nombre: 'mascotas' }), params(20))).status, 200, 'cambiar solo mayúsculas vale')
  assert.deepEqual(calls.find(c => c.update).filters, [['id', 20], ['user_id', owner]])
  assert.equal((await item.PUT(request('PUT', { nombre: 'Comida' }), params(1))).status, 404)
  assert.equal((await item.PUT(request('PUT', { nombre: 'Alimentacion' }), params(20))).status, 409)
  assert.equal((await item.PUT(request('PUT', { nombre: 'X' }), params('1.5'))).status, 400)
})

test('eliminar avisa si está en uso y acepta a cuál pasar los datos', async () => {
  reset(); rpcResult = { estado: 'en_uso', gastos: 2, recurrentes: 1, presupuestos: 0 }
  const used = await item.DELETE(request('DELETE'), params(20))
  assert.equal(used.status, 409); assert.deepEqual((await used.json()).en_uso, { gastos: 2, recurrentes: 1, presupuestos: 0 })
  rpcResult = { estado: 'eliminado' }
  assert.equal((await item.DELETE(request('DELETE', undefined, '/20?mover_a=1'), params(20))).status, 200)
  assert.deepEqual(calls.at(-1).args, { p_user_id: owner, p_kind: 'categoria', p_id: 20, p_move_to: 1 })
  rpcResult = { estado: 'no_encontrado' }; assert.equal((await item.DELETE(request('DELETE'), params(1))).status, 404)
  rpcResult = { estado: 'destino_invalido' }; assert.equal((await item.DELETE(request('DELETE', undefined, '/20?mover_a=9'), params(20))).status, 400)
  reset(); assert.equal((await item.DELETE(request('DELETE', undefined, '/20?mover_a=abc'), params(20))).status, 400); assert.equal(calls.length, 0)
})

test('sin sesión no se llega a la base', async () => {
  reset(); authenticated = false
  try {
    for (const response of [await list.GET(request('GET')), await list.POST(request('POST', { nombre: 'X' })), await item.PUT(request('PUT', { nombre: 'X' }), params(20)), await item.DELETE(request('DELETE'), params(20))]) assert.equal(response.status, 401)
    assert.equal(calls.length, 0)
  } finally { authenticated = true }
})
