// Serveur unique : sert la PWA compilée (dist/) et expose POST /api/plaque,
// qui envoie la photo à Claude pour identifier le pays et le code régional.
import http from 'node:http'
import { readFile } from 'node:fs/promises'
import { extname, join, normalize } from 'node:path'
import { fileURLToPath } from 'node:url'
import { createHash, timingSafeEqual } from 'node:crypto'
import Anthropic from '@anthropic-ai/sdk'

const PORT = Number(process.env.PORT || 8787)
const MODEL = process.env.CLAUDE_MODEL || 'claude-haiku-5-5'
const DIST = fileURLToPath(new URL('../dist', import.meta.url))
const MAX_BODY = 3 * 1024 * 1024 // photo réduite côté client : ~200 Ko en pratique
const LIMIT_PER_HOUR = Number(process.env.LIMIT_PER_HOUR || 30)

const client = new Anthropic() // lit ANTHROPIC_API_KEY

// Accès réservé : chaque analyse doit présenter la clé APP_TOKEN (en-tête Authorization: Bearer …).
const digest = (s) => createHash('sha256').update(s).digest()
const authorized = (req) => {
  const token = process.env.APP_TOKEN
  const given = (req.headers.authorization || '').replace(/^Bearer /, '')
  return Boolean(token) && timingSafeEqual(digest(given), digest(token))
}

const SYSTEM = `Tu analyses la photo d'une plaque d'immatriculation de véhicule.
Renvoie :
- country : code ISO 3166-1 alpha-2 du pays qui a délivré la plaque (ex. "DE", "FR", "CH"). Appuie-toi sur le code pays de la bande bleue, le format, les couleurs, la police, les écussons. Chaîne vide si aucune plaque n'est lisible.
- region_code : la partie de la plaque qui indique l'origine géographique, sinon chaîne vide :
  - DE : les 1 à 3 lettres avant les macarons (ex. "M", "HH", "LÖ").
  - AT : les lettres du district avant l'écusson (ex. "W", "KB").
  - CH : les 2 lettres du canton (ex. "VD").
  - FR : le numéro de département de la bande bleue de droite (ex. "75", "2A", "971"). Vide si cette bande est absente ou illisible.
  - Autres pays dont le format encode une région : le code régional tel qu'écrit. Sinon chaîne vide.`

const SCHEMA = {
  type: 'object',
  properties: {
    country: { type: 'string' },
    region_code: { type: 'string' },
  },
  required: ['country', 'region_code'],
  additionalProperties: false,
}

const MEDIA_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp'])

// ponytail: compteur en mémoire par IP, remis à zéro au redémarrage ;
// le plafond de dépense de la console Anthropic reste le vrai garde-fou.
const hits = new Map()
const allowed = (ip) => {
  const now = Date.now()
  const h = hits.get(ip)
  if (!h || now > h.reset) {
    hits.set(ip, { count: 1, reset: now + 3600_000 })
    return true
  }
  return ++h.count <= LIMIT_PER_HOUR
}

const send = (res, status, body) => {
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8' })
  res.end(JSON.stringify(body))
}

const readBody = (req) =>
  new Promise((resolve, reject) => {
    let size = 0
    const chunks = []
    req.on('data', (c) => {
      size += c.length
      if (size <= MAX_BODY) chunks.push(c)
    })
    req.on('end', () =>
      size > MAX_BODY
        ? reject(Object.assign(new Error('Image trop lourde.'), { status: 413 }))
        : resolve(Buffer.concat(chunks).toString('utf8')),
    )
    req.on('error', reject)
  })

export async function identify(image, mediaType) {
  const response = await client.messages.create({
    model: MODEL,
    max_tokens: 2048,
    output_config: { effort: 'low', format: { type: 'json_schema', schema: SCHEMA } },
    system: SYSTEM,
    messages: [
      {
        role: 'user',
        content: [
          { type: 'image', source: { type: 'base64', media_type: mediaType, data: image } },
          { type: 'text', text: 'Identifie cette plaque.' },
        ],
      },
    ],
  })
  const u = response.usage
  console.log(`claude ${MODEL} in=${u.input_tokens} out=${u.output_tokens} stop=${response.stop_reason}`)
  if (response.stop_reason !== 'end_turn') {
    throw Object.assign(new Error(`Analyse interrompue (${response.stop_reason})`), { status: 502 })
  }
  const text = response.content.find((b) => b.type === 'text')?.text
  return JSON.parse(text)
}

async function handleApi(req, res) {
  if (!process.env.ANTHROPIC_API_KEY || !process.env.APP_TOKEN) {
    return send(res, 503, { error: 'Service non configuré.' })
  }
  if (!authorized(req)) return send(res, 401, { error: 'Clé d’accès manquante ou invalide.' })
  const ip = (req.headers['x-forwarded-for'] || req.socket.remoteAddress || '').split(',')[0].trim()
  if (!allowed(ip)) return send(res, 429, { error: 'Trop de photos analysées, réessaie dans une heure.' })
  try {
    const { image, mediaType } = JSON.parse(await readBody(req))
    if (typeof image !== 'string' || !MEDIA_TYPES.has(mediaType) || !/^[A-Za-z0-9+/=]+$/.test(image)) {
      return send(res, 400, { error: 'Image invalide.' })
    }
    send(res, 200, await identify(image, mediaType))
  } catch (err) {
    console.error(err)
    if (err.status === 413) return send(res, 413, { error: err.message })
    if (err instanceof SyntaxError) return send(res, 400, { error: 'Requête invalide.' })
    if (err instanceof Anthropic.RateLimitError) return send(res, 503, { error: 'Service saturé, réessaie dans un instant.' })
    send(res, 502, { error: "L'analyse a échoué, réessaie ou saisis la plaque à la main." })
  }
}

const TYPES = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css',
  '.json': 'application/json', '.webmanifest': 'application/manifest+json',
  '.svg': 'image/svg+xml', '.png': 'image/png', '.ico': 'image/x-icon',
}

async function handleStatic(req, res) {
  const path = normalize(decodeURIComponent(new URL(req.url, 'http://x').pathname))
  const file = join(DIST, path === '/' ? 'index.html' : path)
  if (!file.startsWith(DIST)) return send(res, 403, { error: 'Interdit' })
  try {
    const data = await readFile(file)
    res.writeHead(200, { 'Content-Type': TYPES[extname(file)] || 'application/octet-stream' })
    res.end(data)
  } catch {
    // Application à page unique : toute route inconnue renvoie index.html.
    res.writeHead(200, { 'Content-Type': TYPES['.html'] })
    res.end(await readFile(join(DIST, 'index.html')))
  }
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  http
    .createServer((req, res) => {
      if (req.method === 'POST' && req.url === '/api/plaque') return handleApi(req, res)
      if (req.method === 'GET') return handleStatic(req, res)
      send(res, 405, { error: 'Méthode non autorisée' })
    })
    .listen(PORT, () => {
      console.log(`plaques sur :${PORT} (modèle ${MODEL})`)
      if (!process.env.ANTHROPIC_API_KEY) console.error('ATTENTION : ANTHROPIC_API_KEY vide, les analyses de photo échoueront.')
      if (!process.env.APP_TOKEN) console.error('ATTENTION : APP_TOKEN vide, les analyses de photo sont désactivées.')
    })
}
