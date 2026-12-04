// Builds public/geo/world-110m.json: every country as a ready-drawn SVG path, so the site needs no map library.
// Source: Natural Earth 1:110m (public domain), through the world-atlas package (ISC).
// Run from web/: node scripts/build-map.mjs
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs'
import { createRequire } from 'node:module'
import { geoEqualEarth, geoPath, geoArea } from 'd3-geo'
import { feature } from 'topojson-client'
import countries from 'i18n-iso-countries'

const require = createRequire(import.meta.url)
const topo = JSON.parse(readFileSync(require.resolve('world-atlas/countries-110m.json'), 'utf8'))
const all = feature(topo, topo.objects.countries).features.filter((f) => f.id !== '010') // no Antarctica

const W = 1000
const projection = geoEqualEarth().fitWidth(W, { type: 'FeatureCollection', features: all })
const path = geoPath(projection)
const [[, y0], [, y1]] = path.bounds({ type: 'FeatureCollection', features: all })
projection.translate([projection.translate()[0], projection.translate()[1] - y0 + 4])
const H = Math.ceil(y1 - y0 + 8)

// One decimal place is plenty at this size and keeps the file small.
const round = (d) => d.replace(/-?\d+\.\d+/g, (n) => (Math.round(+n * 10) / 10).toString())

// France's 110m outline includes French Guiana; on a map of who funds an outlet that reads as South America.
for (const f of all) {
  if (f.id === '250' && f.geometry.type === 'MultiPolygon')
    f.geometry = { ...f.geometry, coordinates: f.geometry.coordinates.filter((poly) => poly[0][0][0] > -20) }
}

const out = []
for (const f of all) {
  const num = f.id ? String(f.id).padStart(3, '0') : ''
  const a3 = (num && countries.numericToAlpha3(num)) || ''
  const a2 = (num && countries.numericToAlpha2(num)) || ''
  // Marker point: the centre of the country's biggest piece (France's is in Europe, not French Guiana).
  let main = f.geometry
  if (main.type === 'MultiPolygon') {
    const parts = main.coordinates.map((c) => ({ type: 'Polygon', coordinates: c }))
    main = parts.sort((p, q) => geoArea(q) - geoArea(p))[0]
  }
  const [x, y] = path.centroid(main)
  out.push({ i: a3 || f.properties.name, a: a2, n: f.properties.name, d: round(path(f)), x: Math.round(x * 10) / 10, y: Math.round(y * 10) / 10 })
}

mkdirSync('public/geo', { recursive: true })
writeFileSync('public/geo/world-110m.json', JSON.stringify({
  source: 'Natural Earth 1:110m (public domain) via world-atlas; Equal Earth projection',
  w: W, h: H, countries: out,
}))
console.log(`wrote public/geo/world-110m.json: ${out.length} countries, ${W}x${H}`)
