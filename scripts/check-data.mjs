// Contrôle des données régionales : node scripts/check-data.mjs
import assert from 'node:assert/strict'
import { REGIONS, BOUNDS, findRegion } from '../src/data/countries.js'

for (const [iso, list] of Object.entries(REGIONS)) {
  const [[s, w], [n, e]] = BOUNDS[iso]
  const codes = new Set()
  for (const r of list) {
    assert.ok(!codes.has(r.code), `${iso} ${r.code} en double`)
    codes.add(r.code)
    if (iso === 'FR' && r.code.startsWith('97')) continue // outre-mer, hors emprise métropole
    assert.ok(r.lat >= s && r.lat <= n && r.lon >= w && r.lon <= e, `${iso} ${r.code} ${r.name} hors du pays`)
  }
  console.log(`${iso} : ${list.length} codes OK`)
}

assert.equal(findRegion('FR', '2a').name, 'Corse-du-Sud')
assert.equal(findRegion('FR', '7').code, '07')
assert.equal(findRegion('DE', 'hh').name, 'Hambourg')
assert.equal(findRegion('IT', 'MI'), null)
assert.equal(findRegion('DE', ''), null)
console.log('findRegion OK')
