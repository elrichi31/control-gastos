require('./helpers/remote-ui.cjs')
require('./helpers/register-ts.cjs')
const { test } = require('node:test'), assert = require('node:assert/strict'), React = require('react'), { renderToStaticMarkup } = require('react-dom/server')
const { FirstSteps, isNewAccount } = require('../src/components/dashboard/FirstSteps.tsx')
const { ExpenseDialogProvider } = require('../src/components/gastos/ExpenseDialogProvider.tsx')
const { visibleSections, pagesOf } = require('../src/components/layout/Sidebar.tsx')
const none = { expense: false, budget: false, recurring: false }
const render = done => renderToStaticMarkup(React.createElement(ExpenseDialogProvider, null, React.createElement(FirstSteps, { done, onBudget() {}, onHide() {} })))

test('la guía es solo para cuentas nuevas y se va al completar los tres pasos', () => {
  assert.equal(isNewAccount(0, none), true)
  assert.equal(isNewAccount(3, { ...none, expense: true }), true)
  assert.equal(isNewAccount(3, { expense: true, budget: true, recurring: true }), false)
  assert.equal(isNewAccount(200, { ...none, expense: true }), false)
})
test('lo hecho se marca y deja de ofrecer su botón', () => {
  assert.match(render(none), /Anotar gasto/)
  const html = render({ ...none, expense: true })
  assert.doesNotMatch(html, /Anotar gasto/); assert.match(html, /\(hecho\)/); assert.match(html, /Vas 1 de 3/); assert.match(html, /Fijar monto/)
})
test('"Desde correo" solo sale en el menú de la cuenta que importa correos', () => {
  const pages = enabled => visibleSections(enabled).flatMap(s => s.items).flatMap(pagesOf).map(p => p.href)
  assert.ok(pages(true).includes('/gastos-correo')); assert.ok(!pages(false).includes('/gastos-correo')); assert.ok(pages(false).includes('/gastos-recurrentes'))
})
