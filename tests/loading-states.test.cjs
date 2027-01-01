const { test } = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
require('./helpers/register-ts.cjs')
const React = require('react')
const { renderToStaticMarkup } = require('react-dom/server')
const { Button } = require('../src/components/ui/button.tsx')
const { ConfirmModal } = require('../src/components/ui/confirm-modal.tsx')
const { SkeletonStatus, StatTilesSkeleton } = require('../src/components/ui/skeleton.tsx')

const src = path.join(__dirname, '../src')
const files = dir => fs.readdirSync(dir, { withFileTypes: true }).flatMap(e => e.isDirectory() ? files(path.join(dir, e.name)) : e.name.endsWith('.tsx') ? [path.join(dir, e.name)] : [])
const render = (type, props, ...children) => renderToStaticMarkup(React.createElement(type, props, ...children))

test('a busy button is blocked, announced and shows a single spinner', () => {
  const busy = render(Button, { loading: true }, 'Guardando…')
  assert.match(busy, /disabled=""/); assert.match(busy, /aria-busy="true"/)
  assert.equal(busy.match(/data-spinner=""/g).length, 1)
  const idle = render(Button, {}, 'Guardar')
  assert.doesNotMatch(idle, /data-spinner=|disabled=""|aria-busy/)
})

test('asChild keeps a single child', () => {
  assert.match(render(Button, { asChild: true }, React.createElement('a', { href: '/x' }, 'Ir')), /^<a [^>]*href="\/x"[^>]*>Ir<\/a>$/)
})

test('a confirmation in progress cannot be dismissed', () => {
  let cancelled = 0
  const dialog = ConfirmModal({ open: true, busy: true, onConfirm() {}, onCancel() { cancelled++ } })
  dialog.props.onOpenChange(false)
  assert.equal(cancelled, 0)
  ConfirmModal({ open: true, onConfirm() {}, onCancel() { cancelled++ } }).props.onOpenChange(false)
  assert.equal(cancelled, 1)
})

test('skeletons are announced once and hidden from the reading order', () => {
  const html = render(SkeletonStatus, { label: 'Cargando tus gastos' }, React.createElement(StatTilesSkeleton))
  assert.equal(html.match(/role="status"/g).length, 1)
  assert.match(html, /Cargando tus gastos<\/span><div aria-hidden="true"/)
})

test('spinners and skeletons come only from the shared components', () => {
  const shared = new Set(['spinner.tsx', 'skeleton.tsx'])
  const offenders = files(src).filter(f => !shared.has(path.basename(f)) && /animate-(spin|pulse)(?!-)\b/.test(fs.readFileSync(f, 'utf8')))
  assert.deepEqual(offenders.map(f => path.relative(src, f)), [])
})
