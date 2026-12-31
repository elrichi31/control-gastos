require('./helpers/register-ts.cjs')
const { test } = require('node:test')
const assert = require('node:assert/strict')
const { matchesExpenseSearch, searchExpenses } = require('../src/lib/expense-search.ts')
const { expensesHref, filtersFromQuery } = require('../src/lib/expense-filter-state.ts')
const expense = (id, descripcion, fecha, extra = {}) => ({ id, descripcion, fecha, monto: 12.5, categoria: { nombre: 'Alimentación' }, metodo_pago: { nombre: 'Efectivo' }, tags: ['viaje largo'], ...extra })

test('la búsqueda ignora tildes y mayúsculas y pide todas las palabras, en cualquier campo', () => {
  const coffee = expense(1, 'Café con Ana', '2026-12-01')
  for (const query of ['cafe', 'CAFÉ ana', 'ana alimentacion', 'efectivo', '#viaje', '']) assert.equal(matchesExpenseSearch(coffee, query), true, query)
  for (const query of ['cafe pedro', 'taxi', '???']) assert.equal(matchesExpenseSearch(coffee, query), false, query)
})

test('un número busca por monto sin confundir 12 con 120', () => {
  const at = monto => expense(1, 'Compra', '2026-12-01', { monto })
  assert.deepEqual([12, 12.5, 120, 1.2].map(monto => matchesExpenseSearch(at(monto), '12')), [true, true, false, false])
  assert.deepEqual([12.5, 12.55, 12].map(monto => matchesExpenseSearch(at(monto), '$12,5')), [true, true, false])
  assert.equal(matchesExpenseSearch(expense(1, 'Ruta 12', '2026-12-01', { monto: 3 }), '12'), true)
})

test('los resultados van del más reciente al más antiguo e informan el total', () => {
  const list = [expense(1, 'Taxi', '2026-11-01'), expense(2, 'Taxi', '2026-12-05'), expense(3, 'Taxi', '2026-12-05'), expense(4, 'Pan', '2026-12-09')]
  const found = searchExpenses(list, 'taxi', 2)
  assert.deepEqual([found.items.map(item => item.id), found.total], [[3, 2], 3])
  assert.deepEqual(searchExpenses(list, '  '), { items: [], total: 0 })
})

test('"ver todos" abre el detalle con el texto y todo el historial', () => {
  const filters = filtersFromQuery(new URLSearchParams(expensesHref({ search: 'café & pan' }).split('?')[1]))
  assert.deepEqual([filters.search, filters.dateRange], ['café & pan', 'all-time'])
})
