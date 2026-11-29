import DE from './regions/DE.json' with { type: 'json' }
import FR from './regions/FR.json' with { type: 'json' }
import AT from './regions/AT.json' with { type: 'json' }
import CH from './regions/CH.json' with { type: 'json' }

// Pays dont on sait situer la ville / le département à partir du code régional.
export const REGIONS = { DE, FR, AT, CH }

export const NOTES = {
  FR: 'En France, le numéro de département est choisi par le propriétaire : ce n’est pas forcément l’origine réelle du véhicule.',
}

// Emprise [[sud, ouest], [nord, est]] de chaque pays (métropole), pour zoomer la carte.
export const BOUNDS = {
  DE: [[47.27, 5.87], [55.06, 15.04]], FR: [[41.33, -5.14], [51.09, 9.56]],
  AT: [[46.37, 9.53], [49.02, 17.16]], CH: [[45.82, 5.96], [47.81, 10.49]],
  IT: [[36.65, 6.63], [47.09, 18.52]], ES: [[35.95, -9.3], [43.79, 3.32]],
  PT: [[36.96, -9.5], [42.15, -6.19]], BE: [[49.5, 2.55], [51.5, 6.4]],
  NL: [[50.75, 3.36], [53.55, 7.23]], LU: [[49.45, 5.73], [50.18, 6.53]],
  GB: [[49.96, -8.65], [60.85, 1.77]], IE: [[51.42, -10.48], [55.39, -5.99]],
  DK: [[54.56, 8.08], [57.75, 15.2]], SE: [[55.34, 11.11], [69.06, 24.17]],
  NO: [[57.98, 4.65], [71.19, 31.1]], FI: [[59.81, 20.55], [70.09, 31.59]],
  IS: [[63.3, -24.55], [66.57, -13.5]], PL: [[49.0, 14.12], [54.84, 24.15]],
  CZ: [[48.55, 12.09], [51.06, 18.86]], SK: [[47.73, 16.83], [49.61, 22.57]],
  HU: [[45.74, 16.11], [48.59, 22.9]], SI: [[45.42, 13.38], [46.88, 16.61]],
  HR: [[42.39, 13.49], [46.55, 19.45]], BA: [[42.56, 15.72], [45.28, 19.62]],
  RS: [[42.23, 18.82], [46.19, 23.01]], ME: [[41.85, 18.43], [43.56, 20.36]],
  MK: [[40.85, 20.45], [42.37, 23.04]], AL: [[39.64, 19.27], [42.66, 21.06]],
  XK: [[41.86, 20.01], [43.27, 21.79]], GR: [[34.8, 19.37], [41.75, 28.25]],
  BG: [[41.24, 22.36], [44.22, 28.61]], RO: [[43.62, 20.26], [48.27, 29.76]],
  MD: [[45.47, 26.62], [48.49, 30.16]], UA: [[44.38, 22.14], [52.38, 40.23]],
  BY: [[51.26, 23.18], [56.17, 32.78]], LT: [[53.9, 20.94], [56.45, 26.84]],
  LV: [[55.67, 20.97], [58.08, 28.24]], EE: [[57.51, 21.76], [59.7, 28.21]],
  MT: [[35.8, 14.18], [36.08, 14.58]], CY: [[34.56, 32.27], [35.7, 34.6]],
  MC: [[43.72, 7.4], [43.75, 7.44]], LI: [[47.05, 9.47], [47.27, 9.64]],
  AD: [[42.43, 1.41], [42.66, 1.79]], SM: [[43.89, 12.4], [43.99, 12.52]],
  TR: [[35.81, 25.66], [42.11, 44.82]],
}
export const EUROPE = [[35, -11], [71, 40]]

const names = new Intl.DisplayNames(['fr'], { type: 'region' })
export const countryName = (iso) => {
  try { return names.of(iso) } catch { return iso }
}
export const flag = (iso) =>
  /^[A-Z]{2}$/.test(iso) ? String.fromCodePoint(...[...iso].map((c) => 0x1f1a5 + c.charCodeAt(0))) : '🏳️'

// Retrouve la région à partir du code lu sur la plaque (« 2a » → 2A, « 7 » → 07, « lö » → LÖ).
export function findRegion(country, code) {
  let c = (code || '').trim().toUpperCase()
  if (country === 'FR' && /^\d$/.test(c)) c = '0' + c
  return REGIONS[country]?.find((r) => r.code === c) || null
}
