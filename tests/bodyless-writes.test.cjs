require('./helpers/register-ts.cjs')
const { test } = require('node:test'), assert = require('node:assert/strict'), fs = require('node:fs'), path = require('node:path')
const recurring = require('../src/services/recurring-expenses.ts'), budget = require('../src/services/budget.ts')

// En la compilación de producción request.body nunca es null, así que el servidor exige la cabecera aunque no haya cuerpo.
test('eliminar y saltar envían Content-Type JSON aunque no lleven cuerpo', async () => {
  const original = global.fetch, calls = []
  global.fetch = async (url, init) => { calls.push({ url, init }); return Response.json({ success: true }) }
  try {
    await recurring.deleteRecurringExpense(7)
    await budget.deleteBudgetCategory(3)
  } finally { global.fetch = original }
  assert.deepEqual(calls.map(c => c.url), ['/api/gastos-recurrentes/7', '/api/presupuesto-categoria?id=3'])
  for (const { init } of calls) assert.equal(new Headers(init.headers).get('content-type'), 'application/json')
})

test('ningún servicio escribe sin esa cabecera', () => {
  const dir = path.join(__dirname, '../src/services')
  for (const file of fs.readdirSync(dir)) {
    const source = fs.readFileSync(path.join(dir, file), 'utf8')
    // `{ method,` es la misma escritura con el método recibido por parámetro (catalog.ts).
    const writes = source.match(/method: ?['"](?:POST|PUT|PATCH|DELETE)['"]|\{ method,/g)?.length ?? 0
    assert.equal(source.match(/['"]Content-Type['"]: ?['"]application\/json['"]/g)?.length ?? 0, writes, file)
  }
})
