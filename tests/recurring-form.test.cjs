const { fixtures: remoteFixtures } = require('./helpers/remote-ui.cjs')
require('./helpers/register-ts.cjs')
const { test } = require('node:test')
const assert = require('node:assert/strict')
const React = require('react')
const { renderToStaticMarkup } = require('react-dom/server')
const { RecurringExpenseForm } = require('../src/components/gastos-recurrentes/RecurringExpenseForm.tsx')
remoteFixtures.set('catalogs', () => ({ categories: [{ id: 1, nombre: 'Servicios' }], paymentMethods: [{ id: 2, nombre: 'Efectivo' }] }))

const rule = { id: 7, user_id: 'u', descripcion: 'Seguro', monto: 120, categoria_id: 1, metodo_pago_id: 2, frecuencia: 'anual', dia_mes: 31, mes_anual: 3, fecha_inicio: '2026-01-01', fecha_fin: '2028-01-01', activo: false }

async function submit(expense, edit = {}) {
  const original = { useState: React.useState, useEffect: React.useEffect }
  const slots = []; let index = 0, saved, closed = 0
  React.useState = initial => { const key = index++; if (!(key in slots)) slots[key] = typeof initial === 'function' ? initial() : initial; return [slots[key], value => { slots[key] = typeof value === 'function' ? value(slots[key]) : value }] }
  React.useEffect = () => {}
  const render = () => { index = 0; return RecurringExpenseForm({ expense, onSave: async (id, data) => { saved = { id, ...data } }, onSuccess() { closed++ } }) }
  try {
    render(); Object.assign(slots[0], edit)
    await render().props.onSubmit({ preventDefault() {}, currentTarget: null })
  } finally { Object.assign(React, original) }
  return { saved, closed, errors: slots[3] }
}

test('editar un recurrente conserva su calendario y no lo reactiva', async () => {
  const { saved, closed } = await submit(rule, { amount: '130' })
  assert.equal(closed, 1)
  assert.equal(saved.id, 7); assert.equal(saved.monto, 130)
  assert.deepEqual([saved.frecuencia, saved.dia_mes, saved.mes_anual, saved.fecha_inicio, saved.fecha_fin], ['anual', 31, 3, '2026-01-01', '2028-01-01'])
  assert.ok(!('activo' in saved), 'una regla pausada debe seguir en pausa')
})

test('con fecha de fin activada exige una fecha válida', async () => {
  for (const fechaFin of ['', '2025-01-01']) {
    const { saved, errors } = await submit(rule, { fechaFin })
    assert.equal(saved, undefined); assert.ok(errors.fechaFin)
  }
})

test('el formulario muestra opciones a la vista y empieza en mensual', () => {
  const html = renderToStaticMarkup(React.createElement(RecurringExpenseForm))
  assert.match(html, /aria-checked="true"[^>]*>Mensual/)
  for (const label of ['Servicios', 'Efectivo', 'Semanal', 'Anual']) assert.match(html, new RegExp(`role="radio"[^>]*>(?:<svg.*?</svg>)?${label}`))
  assert.match(html, /Día del mes/); assert.doesNotMatch(html, /Se repite hasta/)
})
