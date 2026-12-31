require('./helpers/register-ts.cjs')
const { test } = require('node:test')
const assert = require('node:assert/strict')
const { scheduleDelete, undoDelete, flushPendingDeletes, pendingDeletes, subscribePendingDeletes } = require('../src/lib/pending-deletes.ts')

test('el gasto se oculta al instante y solo se borra al vencer el plazo', async () => {
  let calls = 0
  scheduleDelete(1, async () => { calls++ }, 20)
  assert.equal(pendingDeletes().has(1), true)
  assert.equal(calls, 0)
  await new Promise(resolve => setTimeout(resolve, 40))
  assert.equal(calls, 1)
  assert.equal(pendingDeletes().has(1), false)
})

test('deshacer dentro del plazo no llega nunca al servidor', async () => {
  let calls = 0, notified = 0
  const stop = subscribePendingDeletes(() => { notified++ })
  scheduleDelete(2, async () => { calls++ }, 20)
  assert.equal(undoDelete(2), true)
  assert.equal(pendingDeletes().has(2), false)
  assert.equal(notified, 2)
  stop()
  await new Promise(resolve => setTimeout(resolve, 40))
  assert.equal(calls, 0)
})

test('dos toques sobre el mismo gasto lo borran una sola vez', async () => {
  let calls = 0
  scheduleDelete(3, async () => { calls++ })
  scheduleDelete(3, async () => { calls++ })
  await Promise.all([flushPendingDeletes(), flushPendingDeletes()])
  assert.equal(calls, 1)
})

test('al salir se envía con keepalive y ya no se puede deshacer', async () => {
  let release, options
  scheduleDelete(4, value => { options = value; return new Promise(resolve => { release = resolve }) })
  const done = flushPendingDeletes(true)
  assert.deepEqual(options, { keepalive: true })
  assert.equal(undoDelete(4), false)
  assert.equal(pendingDeletes().has(4), true, 'sigue oculto mientras el servidor responde')
  release()
  await done
  assert.equal(pendingDeletes().has(4), false)
})

test('si el servidor falla, el gasto vuelve a la lista', async () => {
  scheduleDelete(5, async () => { throw new Error('sin red') })
  await flushPendingDeletes()
  assert.equal(pendingDeletes().has(5), false)
})
