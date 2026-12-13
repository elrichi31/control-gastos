const { test } = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')

// next/dynamic solo crea su propio Suspense con `loading` o `ssr: false`. Sin ninguno, la primera carga del
// componente sube hasta app/loading.tsx y reemplaza toda la página con el esqueleto: parece una recarga.
function files(dir) {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap(e => e.isDirectory() ? files(path.join(dir, e.name)) : /\.(tsx?|jsx?)$/.test(e.name) ? [path.join(dir, e.name)] : [])
}
function calls(source) {
  const found = []
  for (const m of source.matchAll(/\bdynamic\(/g)) {
    let depth = 0, end = m.index + m[0].length - 1
    for (; end < source.length; end++) {
      if (source[end] === '(') depth++
      else if (source[end] === ')' && --depth === 0) break
    }
    found.push(source.slice(m.index, end + 1))
  }
  return found
}

test('every next/dynamic import has its own Suspense boundary (loading or ssr:false)', () => {
  const offenders = []
  for (const file of files(path.join(__dirname, '../src'))) {
    for (const call of calls(fs.readFileSync(file, 'utf8'))) {
      if (!/\bloading\s*:/.test(call) && !/ssr\s*:\s*false/.test(call)) offenders.push(`${path.relative(path.join(__dirname, '..'), file)}: ${call.slice(0, 90)}`)
    }
  }
  assert.deepEqual(offenders, [])
})
