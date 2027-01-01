const { fixtures: remoteFixtures } = require('./helpers/remote-ui.cjs')
require('./helpers/register-ts.cjs')
const { test } = require('node:test')
const assert = require('node:assert/strict')
const React = require('react')
const Module = require('node:module')
const events = [], originalLoad = Module._load
const toast = { loading: (text, opts) => events.push(['loading', text, opts]), success: (text, opts) => events.push(['success', text, opts]), error: (text, opts) => events.push(['error', text, opts]) }
Module._load = function(name, ...args) {
  if (name === '@tanstack/react-query') return { useQueryClient: () => ({ invalidateQueries: async () => {} }) }
  if (name.endsWith('.module.css')) return {}
  if (name === '@/components/layout/PageTitle') return { PageTitle: () => null }
  if (name === 'sonner') return { toast }
  return originalLoad.call(this, name, ...args)
}
const Page = require('../src/app/gastos-correo/page.tsx').default
Module._load = originalLoad
const row = (id, extra = {}) => ({ id, tipo: 'gasto', origen: 'Banco', fecha: '2026-10-04', descripcion: `Compra ${id}`, monto: 20, categoria_id: 1, coincidencias: [], ...extra })
function elements(node) { if (!node || typeof node !== 'object') return []; return [node, ...React.Children.toArray(node.props?.children).flatMap(elements)] }
async function harness(run) {
  const originals = Object.fromEntries(['useState', 'useEffect', 'useMemo', 'useRef', 'useCallback'].map(k => [k, React[k]]))
  let index = 0, refIndex = 0, effectIndex = 0, unsubscribe; const slots = [true, [row(1), row(2)], [{ id: 1, nombre: 'Comida' }]], refs = []
  React.useState = initial => { const key = [3,4,5,6,7,9,10,12,13,14,15,19,20,21,22,23,24,25,26][index++]; if (!(key in slots)) slots[key] = typeof initial === 'function' ? initial() : initial; return [slots[key], value => { slots[key] = typeof value === 'function' ? value(slots[key]) : value }] }
  React.useEffect = fn => { if (effectIndex++ === 0 && !unsubscribe) unsubscribe = fn() }; React.useMemo = fn => fn(); React.useCallback = fn => fn
  React.useRef = initial => { const key = refIndex++; return refs[key] ||= { current: initial } }
  remoteFixtures.set('email-review:page', () => ({ enabled: slots[0], pendientes: slots[1], total: slots[1].length, page: 1, pages: 1 }))
  remoteFixtures.set('catalogs', () => ({ categories: slots[2], paymentMethods: [] }))
  const render = () => { index = refIndex = effectIndex = 0; return elements(Page()) }
  const originalFetch = global.fetch; events.length = 0
  try { await run({ slots, render }) } finally { unsubscribe?.(); Object.assign(React, originals); global.fetch = originalFetch }
}
test('recurrente muestra aumento y solo cambia próximos precios con consentimiento', async () => {
  await harness(async ({ slots, render }) => {
    slots[12] = 'duplicados'
    slots[1] = [row(901, { descripcion: 'NETFLIX.COM', monto: 12, coincidencias: [{ gasto: { id: 20, descripcion: 'Netflix', monto: 10, fecha: '2026-10-15' }, kind: 'otro', dias: 1, recurrente: { id: 7, fecha: '2026-10-15', esperado: 10, cobrado: 12, diferencia: 2, total: 12, impuestos: false } }] })]
    const calls = []
    global.fetch = async (url, options) => { if (options?.method === 'PATCH') calls.push(JSON.parse(options.body)); return { ok: true, json: async () => ({ vinculados: 1, enabled: true, pendientes: [] }) } }
    let tree = render()
    const toggle = tree.find(x => x.props?.['aria-label'] === 'Actualizar próximos cobros de Netflix')
    assert.ok(toggle)
    assert.equal(toggle.props.checked, false)
    toggle.props.onChange({ target: { checked: true } })
    tree = render()
    const button = tree.find(x => x.props?.['aria-label'] === 'Confirmar cobro de Netflix')
    assert.ok(button)
    button.props.onClick()
    await new Promise(resolve => setTimeout(resolve, 20))
    assert.deepEqual(calls, [{ recurrente: { id: 901, recurrente_id: 7, fecha: '2026-10-15', esperado: 10, actualizar_precio: true } }])
  })
})

test('un cobro sin reconocer se enlaza desde su menú, conservando mi parte si es compartido', async () => {
  await harness(async ({ slots, render }) => {
    slots[1] = [row(5, { descripcion: 'SMARTFIT EC', enlazables: [{ gasto: { id: 20, descripcion: 'Gimnasio', monto: 11.5, fecha: '2026-10-05' }, kind: 'otro', dias: 1, recurrente: { id: 7, fecha: '2026-10-05', esperado: 11.5, cobrado: 20, diferencia: 8.5, total: 20, impuestos: false } }] })]
    const calls = []
    global.fetch = async (url, options) => { if (options?.method === 'PATCH') calls.push(JSON.parse(options.body)); return { ok: true, json: async () => ({ vinculados: 1, enabled: true, pendientes: [] }) } }
    render().find(x => x.props?.label === 'Más acciones de SMARTFIT EC').props.items.find(i => i.label === 'Es un gasto recurrente').onSelect()
    const tree = render()
    assert.equal(tree.find(x => x.props?.['aria-label'] === 'Mantener mi monto de Gimnasio').props.checked, true)
    assert.equal(tree.some(x => x.props?.['aria-label'] === 'Actualizar próximos cobros de Gimnasio'), false)
    tree.find(x => x.props?.onClick && React.Children.toArray(x.props.children).includes('Marcar cobrado')).props.onClick()
    await new Promise(resolve => setTimeout(resolve, 20))
    assert.deepEqual(calls, [{ recurrente: { id: 5, recurrente_id: 7, fecha: '2026-10-05', esperado: 11.5, actualizar_precio: false, mantener_monto: true, manual: true } }])
  })
})

test('Correo provides count-bearing tabs and a semantic desktop table with mobile labels', async () => {
  await harness(async ({ render }) => {
    const tree = render()
    assert.ok(tree.some(x => x.props?.title === 'Correo'), 'short page title')
    assert.equal(tree.filter(x => ['nuevos', 'duplicados', 'recibidos'].includes(x.props?.value) && x.props?.['data-review-tab']).length, 3)
    assert.ok(tree.some(x => x.type === 'table'))
    assert.ok(tree.some(x => x.props?.['data-label'] === 'Categoría'))
  })
})
test('two real row accepts enqueue without global blocking and toast turns green only after server acknowledgment', async () => {
  await harness(async ({ render }) => {
    const calls = []; let resolveFirst
    const first = new Promise(resolve => { resolveFirst = resolve })
    global.fetch = async (url, options) => {
      if (options?.method === 'PATCH') { calls.push(JSON.parse(options.body)); if (calls.length === 1) return first; return { ok: true, json: async () => ({ aceptados: 1 }) } }
      return { ok: true, json: async () => ({ enabled: true, pendientes: [] }) }
    }
    let tree = render()
    const button = tree.find(x => x.props?.['aria-label'] === 'Aceptar Compra 1')
    assert.ok(button, 'per-row accept is missing'); button.props.onClick(); button.props.onClick()
    tree = render()
    const second = tree.find(x => x.props?.['aria-label'] === 'Aceptar Compra 2')
    assert.equal(second.props.disabled, false); second.props.onClick()
    assert.equal(calls.length, 1); assert.equal(events.filter(x => x[0] === 'success').length, 0)
    assert.ok(events.some(x => x[0] === 'loading' && x[1].includes('cola')))
    resolveFirst({ ok: true, json: async () => ({ aceptados: 1 }) })
    await new Promise(resolve => setTimeout(resolve, 20))
    assert.equal(calls.length, 2); assert.equal(events.filter(x => x[0] === 'success').length, 2)
    assert.equal(calls[0].aceptar[0].categoria_id, 1)
  })
})
test('alias editable se guarda para el destinatario antes de aceptar, y se puede quitar', async () => {
  await harness(async ({ slots, render }) => {
    const transfer = { descripcion: 'Transferencia a JUAN PEREZ', descripcion_original: 'Transferencia a JUAN PEREZ', destinatario: 'juan perez', alias: '' }
    slots[1] = [row(1, transfer), row(2, transfer)]
    const calls = []
    global.fetch = async (url, options) => {
      if (options?.method === 'PUT') { calls.push(JSON.parse(options.body)); return { ok: true, json: async () => ({ destinatario: 'juan perez', alias: calls.at(-1).alias.trim() }) } }
      return { ok: true, json: async () => ({ enabled: true, pendientes: slots[1] }) }
    }
    let tree = render()
    const input = tree.find(x => x.props?.['aria-label'] === 'Alias para Transferencia a JUAN PEREZ')
    assert.ok(input, 'alias input missing')
    input.props.onChange({ target: { value: 'Gimnasio' } })
    tree = render()
    assert.equal(tree.find(x => x.props?.['aria-label'] === 'Aceptar Transferencia a JUAN PEREZ').props.disabled, true, 'must save the alias first')
    await tree.find(x => x.props?.['aria-label'] === 'Guardar alias para Transferencia a JUAN PEREZ').props.onClick()
    assert.deepEqual(calls, [{ id: 1, alias: 'Gimnasio' }])
    tree = render()
    assert.equal(tree.filter(x => x.props?.['aria-label'] === 'Alias para Transferencia a JUAN PEREZ').every(x => x.props.value === 'Gimnasio'), true)
    assert.ok(tree.some(x => x.props?.['aria-label'] === 'Aceptar Gimnasio' && !x.props.disabled))
    tree.find(x => x.props?.['aria-label'] === 'Alias para Transferencia a JUAN PEREZ').props.onChange({ target: { value: '' } })
    await render().find(x => x.props?.['aria-label'] === 'Guardar alias para Transferencia a JUAN PEREZ').props.onClick()
    assert.equal(calls.at(-1).alias, '')
    assert.ok(render().some(x => x.props?.['aria-label'] === 'Aceptar Transferencia a JUAN PEREZ' && !x.props.disabled))
  })
})

test('guardar como envía la razón solo para su movimiento y conserva los borradores si falla', async () => {
  await harness(async ({ slots, render }) => {
    const transfer = { descripcion: 'Juan', descripcion_original: 'Transferencia a JUAN', destinatario: 'juan', alias: 'Juan' }
    slots[1] = [row(1, transfer), row(2, transfer)]
    const calls = []
    global.fetch = async (url, options) => {
      if (options?.method === 'PATCH') { calls.push(JSON.parse(options.body)); return { ok: false, json: async () => ({ error: 'No disponible' }) } }
      return { ok: true, json: async () => ({ enabled: true, pendientes: slots[1] }) }
    }
    let tree = render()
    assert.equal(tree.some(x => x.props?.id === 'guardar-como-1'), false, 'el nombre se edita en el modal, no en la fila')
    tree.find(x => x.props?.label === 'Más acciones de Juan').props.items.find(i => i.label === 'Editar detalles').onSelect()
    tree = render()
    const input = tree.find(x => x.props?.id === 'guardar-como-1')
    assert.ok(input, 'falta el campo Guardar como')
    assert.equal(input.props.value, 'Juan')
    input.props.onChange({ target: { value: '  Almuerzo  ' } })
    tree = render()
    tree.find(x => x.props?.['aria-label'] === 'Aceptar Juan').props.onClick()
    await new Promise(resolve => setTimeout(resolve, 20))
    assert.equal(calls[0].aceptar[0].descripcion, 'Almuerzo')
    assert.equal(render().find(x => x.props?.id === 'guardar-como-1').props.value, '  Almuerzo  ')
    assert.equal(events.filter(x => x[0] === 'success').length, 0)
    render().find(x => x.props?.id === 'guardar-como-1').props.onChange({ target: { value: '   ' } })
    assert.equal(render().find(x => x.props?.['aria-label'] === 'Aceptar Juan').props.disabled, true)
  })
})

test('un alias que falla conserva el borrador y no permite aceptar con otro nombre', async () => {
  await harness(async ({ slots, render }) => {
    slots[1] = [row(1, { descripcion: 'Transferencia a JUAN', descripcion_original: 'Transferencia a JUAN', destinatario: 'juan', alias: '' })]
    global.fetch = async () => ({ ok: false, json: async () => ({ error: 'No disponible' }) })
    render().find(x => x.props?.['aria-label'] === 'Alias para Transferencia a JUAN').props.onChange({ target: { value: 'Gimnasio' } })
    await render().find(x => x.props?.['aria-label'] === 'Guardar alias para Transferencia a JUAN').props.onClick()
    const tree = render()
    assert.equal(tree.find(x => x.props?.['aria-label'] === 'Alias para Transferencia a JUAN').props.value, 'Gimnasio')
    assert.equal(tree.find(x => x.props?.['aria-label'] === 'Aceptar Transferencia a JUAN').props.disabled, true)
    assert.equal(events.filter(x => x[0] === 'success').length, 0)
    assert.ok(events.some(x => x[0] === 'error' && x[1] === 'No disponible'))
  })
})

test('failed save restores its row, reports the error and never emits a success toast', async () => {
  await harness(async ({ render }) => {
    global.fetch = async (url, options) => options?.method === 'PATCH'
      ? { ok: false, json: async () => ({ error: 'Base no disponible' }) }
      : { ok: true, json: async () => ({ enabled: true, pendientes: [row(1), row(2)] }) }
    const button = render().find(x => x.props?.['aria-label'] === 'Aceptar Compra 1')
    assert.ok(button, 'per-row accept is missing'); button.props.onClick()
    await new Promise(resolve => setTimeout(resolve, 20))
    assert.ok(render().some(x => x.props?.['aria-label'] === 'Aceptar Compra 1'))
    assert.equal(events.filter(x => x[0] === 'success').length, 0)
    assert.ok(events.some(x => x[0] === 'error' && x[1].includes('Base no disponible')))
  })
})
test('zero acknowledged items is not advertised as saved', async () => {
  await harness(async ({ render }) => {
    global.fetch = async (url, options) => options?.method === 'PATCH'
      ? { ok: true, json: async () => ({ aceptados: 0 }) }
      : { ok: true, json: async () => ({ enabled: true, pendientes: [] }) }
    const button = render().find(x => x.props?.['aria-label'] === 'Aceptar Compra 1')
    assert.ok(button, 'per-row accept is missing'); button.props.onClick()
    await new Promise(resolve => setTimeout(resolve, 20))
    assert.equal(events.filter(x => x[0] === 'success').length, 0)
    assert.ok(events.some(x => x[0] === 'error'))
  })
})
test('compra en el exterior muestra el total con impuestos y los envía al aceptar', async () => {
  await harness(async ({ render }) => {
    const calls = []
    global.fetch = async (url, options) => {
      if (options?.method === 'PATCH') { calls.push(JSON.parse(options.body)); return { ok: true, json: async () => ({ aceptados: 1 }) } }
      return { ok: true, json: async () => ({ enabled: true, pendientes: [] }) }
    }
    let tree = render()
    tree.find(x => x.props?.label === 'Más acciones de Compra 1').props.items.find(i => i.label === 'Editar detalles').onSelect()
    tree = render()
    const control = tree.find(x => x.props?.id === 'exterior-1')
    assert.ok(control, 'falta el control de compra en el exterior')
    control.props.onChange({ enabled: true, selected: ['isd', 'iva_digital'], customRate: '' })
    tree = render()
    const text = tree.filter(x => typeof x === 'object').flatMap(x => React.Children.toArray(x.props?.children)).filter(x => typeof x === 'string').join(' ')
    assert.match(text, /\$24[.,]00/)
    tree.find(x => x.props?.['aria-label'] === 'Aceptar Compra 1').props.onClick()
    await new Promise(resolve => setTimeout(resolve, 20))
    assert.deepEqual(calls[0].aceptar[0].impuestos, { selected: ['isd', 'iva_digital'], customRate: '' })
  })
})
