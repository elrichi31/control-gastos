require('./helpers/register-ts.cjs')
const { test } = require('node:test')
const assert = require('node:assert/strict')
const { expensesHref, filtersFromQuery } = require('../src/lib/expense-filter-state.ts')
const { frequentExpenses } = require('../src/lib/expense-suggestions.ts')
const read = href => filtersFromQuery(new URLSearchParams(href.split('?')[1]))

test('un enlace al detalle vuelve como el mismo filtro', () => {
  const day = read(expensesHref({ from: '2026-12-05', to: '2026-12-05' }))
  assert.deepEqual([day.dateRange, day.dateFrom, day.dateTo, day.category], ['custom', '2026-12-05', '2026-12-05', ''])
  const category = read(expensesHref({ from: '2026-12-01', to: '2026-12-31', category: 3 }))
  assert.deepEqual([category.dateRange, category.category], ['custom', '3'])
  assert.deepEqual([read(expensesHref({ category: 3 })).dateRange, read(expensesHref({ category: 3 })).category], ['all-time', '3'])
})

test('el mes en curso no se convierte en un rango de fechas', () => {
  const month = read(expensesHref({ currentMonth: true, category: 3 }))
  assert.deepEqual([month.dateRange, month.category], ['current-month', '3'])
})

test('una dirección sin filtros o con valores raros no altera nada', () => {
  assert.equal(filtersFromQuery(new URLSearchParams('')), null)
  assert.equal(filtersFromQuery(new URLSearchParams('gasto=normal')), null)
  const odd = filtersFromQuery(new URLSearchParams('desde=ayer&categoria=<b>'))
  assert.deepEqual([odd.dateFrom, odd.category], ['', ''])
})

const cats = [{ id: 1 }], pays = [{ id: 1 }, { id: 2 }]
const item = (descripcion, fecha, extra = {}) => ({ descripcion, fecha, monto: 5, categoria_id: 1, metodo_pago_id: 1, ...extra })

test('los frecuentes usan los datos de la última vez, en cualquier orden del historial', () => {
  const history = [item('Almuerzo', '2026-12-01'), item('almuerzo', '2026-12-10', { monto: 6.5, metodo_pago_id: 2 }), item('Taxi', '2026-12-02')]
  const expected = [{ descripcion: 'almuerzo', monto: 6.5, categoryId: '1', paymentMethodId: '2' }]
  assert.deepEqual(frequentExpenses(history, cats, pays, '2026-12-14'), expected)
  assert.deepEqual(frequentExpenses([...history].reverse(), cats, pays, '2026-12-14'), expected)
})

test('no ofrece recurrentes, importados, antiguos, futuros ni de catálogos borrados', () => {
  const twice = (name, extra, date = '2026-12-01') => [item(name, date, extra), item(name, date, extra)]
  const history = [...twice('Netflix', { is_recurrent: true }), ...twice('Correo', { tags: ['auto'] }), ...twice('Viejo', {}, '2026-06-01'), ...twice('Futuro', {}, '2027-01-01'), ...twice('Sin categoría', { categoria_id: 9 }), ...twice('Sin pago', { metodo_pago_id: null })]
  assert.deepEqual(frequentExpenses(history, cats, pays, '2026-12-14'), [])
})
