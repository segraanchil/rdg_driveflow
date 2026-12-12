/**
 * Free, on-device reading of an OR/CR photo (nothing is uploaded to be read: the text recognition runs in the
 * seller's own browser, Tesseract.js loaded when needed). It is a helper: the seller checks every field and
 * staff check the real document at the inspection.
 *
 *   readOrcr(file, onProgress) -> { fields, unsure, how }
 *     fields: { make, model, year, color, fuel_type, body_type, plate_number, engine_number, chassis_number }
 *     unsure: names of fields that were only found by a guess (not next to their label): the form marks them "check"
 *   parseOrcrWords(words)      -> same, from OCR words [{ text, x0, y0, x1, y1 }] (also used by the tests)
 *
 * How a field is found: the form's labels (PLATE NO., ENGINE NO., CHASSIS NO., MAKE, SERIES, YEAR MODEL, COLOR, FUEL,
 * BODY TYPE) are located, and the value is the text to the right of the label or directly under it; a value is only
 * accepted if it looks right for that field (a plate looks like ABC 1234, a chassis number has no spaces, a year is a
 * real year). Plate, chassis number and year are also looked for anywhere on the page, but marked "check".
 */

const TESSERACT_URL = 'https://cdn.jsdelivr.net/npm/tesseract.js@5.1.1/dist/tesseract.min.js'

const MAKES = ['TOYOTA', 'HONDA', 'MITSUBISHI', 'NISSAN', 'SUZUKI', 'FORD', 'HYUNDAI', 'KIA', 'MAZDA', 'ISUZU', 'CHEVROLET', 'SUBARU', 'BMW',
  'MERCEDES-BENZ', 'MERCEDES', 'VOLKSWAGEN', 'LEXUS', 'AUDI', 'PEUGEOT', 'GEELY', 'MG', 'CHERY', 'FOTON', 'DAIHATSU', 'JEEP', 'VOLVO', 'MINI',
  'SSANGYONG', 'TATA', 'MAHINDRA', 'PORSCHE', 'RENAULT', 'JAC', 'BYD', 'GAC', 'MAXUS', 'DFSK', 'HINO', 'FUSO']

const COLORS = ['WHITE', 'BLACK', 'SILVER', 'GRAY', 'GREY', 'RED', 'BLUE', 'GREEN', 'YELLOW', 'ORANGE', 'BROWN', 'BEIGE', 'GOLD', 'MAROON', 'PEARL', 'MAROON',
  'VIOLET', 'PURPLE', 'PINK', 'BRONZE', 'CHAMPAGNE', 'TITANIUM', 'METALLIC', 'DARK', 'LIGHT']

// label (regex on one cell's text) -> field
const LABELS = [
  ['plate_number', /\bPLATE\b/],
  ['engine_number', /\bENGINE\b|\bMOTOR\b/],
  ['chassis_number', /\bCHASSIS\b|\bSERIAL\b|\bVIN\b/],
  ['make', /\bMAKE\b|\bBRAND\b/],
  ['body_type', /\bBODY\s*TYPE\b/],
  ['year', /\bYEAR\s*MODEL\b|\bYR\.?\s*MODEL\b|\bMODEL\s*YEAR\b/],
  ['model', /\bSERIES\b|\bMODEL\b(?!\s*YEAR)/],
  ['color', /\bCOLOU?R\b/],
  ['fuel_type', /\bFUEL\b/],
]

const THIS_YEAR = new Date().getFullYear()
const clean = (s) => String(s ?? '').toUpperCase().replace(/[|_]/g, ' ').replace(/\s+/g, ' ').trim()
const stripEnds = (s) => s.replace(/^[\s:.\-–—,;]+|[\s:.\-–—,;]+$/g, '')

const toLetters = (s) => s.replace(/0/g, 'O').replace(/1/g, 'I').replace(/5/g, 'S').replace(/8/g, 'B').replace(/2/g, 'Z')
const toDigits = (s) => s.replace(/[OQD]/g, '0').replace(/[IL]/g, '1').replace(/S/g, '5').replace(/B/g, '8').replace(/Z/g, '2')

/** Plate as "ABC 1234" (or "1234 ABC"), fixing the usual letter/number mix-ups, or null. */
export function cleanPlate(raw) {
  const t = clean(raw).replace(/[^A-Z0-9 ]/g, ' ').replace(/\s+/g, ' ').trim()
  const m = t.match(/\b([A-Z0-9]{3})\s?([A-Z0-9]{3,4})\b/)
  if (!m) return null
  const letters = toLetters(m[1]), digits = toDigits(m[2])
  if (/^[A-Z]{3}$/.test(letters) && /^\d{3,4}$/.test(digits)) return `${letters} ${digits}`
  const m2 = t.match(/\b([A-Z0-9]{3,4})\s?([A-Z0-9]{3})\b/) // older plates: 123 ABC
  if (m2 && /^\d{3,4}$/.test(toDigits(m2[1])) && /^[A-Z]{3}$/.test(toLetters(m2[2]))) return `${toDigits(m2[1])} ${toLetters(m2[2])}`
  return null
}

export function cleanVin(raw) {
  const t = clean(raw).replace(/[^A-Z0-9]/g, '')
  if (/^[A-HJ-NPR-Z0-9]{17}$/.test(t)) return t
  const fixed = t.replace(/O/g, '0').replace(/[IQ]/g, '1')
  if (/^[A-HJ-NPR-Z0-9]{17}$/.test(fixed)) return fixed
  return null
}

function cleanChassis(raw) {
  const vin = cleanVin(raw)
  if (vin) return vin
  const t = clean(raw).replace(/[^A-Z0-9\-]/g, '')
  return /^[A-Z0-9\-]{8,20}$/.test(t) && /\d/.test(t) && /[A-Z]/.test(t) ? t : null
}

function cleanEngine(raw) {
  const t = clean(raw).replace(/[^A-Z0-9\-]/g, '')
  return /^[A-Z0-9\-]{5,20}$/.test(t) && /\d/.test(t) ? t : null
}

function cleanYear(raw) {
  const m = clean(raw).replace(/[OQ]/g, '0').match(/\b(19[5-9]\d|20[0-3]\d)\b/)
  return m && Number(m[1]) <= THIS_YEAR + 1 ? m[1] : null
}

function cleanMake(raw) {
  const t = stripEnds(clean(raw))
  const known = MAKES.find((m) => t === m || t.startsWith(m + ' ') || t.includes(' ' + m))
  if (known) return known === 'MERCEDES' ? 'Mercedes-Benz' : titleCase(known)
  return /^[A-Z][A-Z \-]{1,24}$/.test(t) ? titleCase(t) : null
}

function cleanModel(raw) {
  const t = stripEnds(clean(raw)).replace(/[^A-Z0-9 .\-/]/g, '')
  return t.length >= 2 && t.length <= 30 && /[A-Z0-9]/.test(t) ? t.split(' ').map((w) => (w.length <= 3 ? w : titleCase(w))).join(' ') : null
}

function cleanColor(raw) {
  const t = stripEnds(clean(raw)).replace(/[^A-Z \-/]/g, '').trim()
  if (!t || t.length > 24) return null
  return COLORS.some((c) => t.includes(c)) || /^[A-Z]{3,12}( [A-Z]{3,12})?$/.test(t) ? titleCase(t) : null
}

function cleanFuel(raw) {
  const t = clean(raw)
  if (/GAS|PETROL|UNLEAD|GASOLINE/.test(t)) return 'Gasoline'
  if (/DIESEL|DSL/.test(t)) return 'Diesel'
  if (/HYBRID/.test(t)) return 'Hybrid'
  if (/ELEC/.test(t)) return 'Electric'
  return null
}

function cleanBody(raw) {
  const t = stripEnds(clean(raw)).replace(/[^A-Z \-/]/g, '').trim()
  return t.length >= 3 && t.length <= 24 ? t.toLowerCase() : null
}

const titleCase = (s) => s.toLowerCase().replace(/(^|[ \-])([a-z])/g, (_, a, b) => a + b.toUpperCase())

const CLEANERS = {
  plate_number: cleanPlate, engine_number: cleanEngine, chassis_number: cleanChassis, make: cleanMake, model: cleanModel,
  body_type: cleanBody, year: cleanYear, color: cleanColor, fuel_type: cleanFuel,
}

/** Words -> rows (same line) -> cells (words close together). */
function cellsOf(words) {
  const ws = words.filter((w) => clean(w.text)).map((w) => ({ ...w, cy: (w.y0 + w.y1) / 2, h: w.y1 - w.y0 }))
  if (!ws.length) return []
  const hs = ws.map((w) => w.h).sort((a, b) => a - b)
  const mh = hs[Math.floor(hs.length / 2)] || 10
  ws.sort((a, b) => a.cy - b.cy)
  const rows = []
  for (const w of ws) {
    const row = rows.find((r) => Math.abs(r.cy - w.cy) < mh * 0.6)
    if (row) { row.words.push(w); row.cy = (row.cy * (row.words.length - 1) + w.cy) / row.words.length } else rows.push({ cy: w.cy, words: [w] })
  }
  const cells = []
  rows.sort((a, b) => a.cy - b.cy).forEach((row, ri) => {
    row.words.sort((a, b) => a.x0 - b.x0)
    let cur = null
    for (const w of row.words) {
      if (cur && w.x0 - cur.x1 < mh * 1.8) { cur.text += ' ' + w.text; cur.x1 = Math.max(cur.x1, w.x1); cur.y0 = Math.min(cur.y0, w.y0); cur.y1 = Math.max(cur.y1, w.y1) }
      else { cur = { text: w.text, x0: w.x0, x1: w.x1, y0: w.y0, y1: w.y1, row: ri }; cells.push(cur) }
    }
  })
  return cells.map((c) => ({ ...c, t: clean(c.text) }))
}

const labelOf = (t) => LABELS.find(([, re]) => re.test(t))?.[0] ?? null

/** Fields found in OCR words. */
export function parseOrcrWords(words) {
  const cells = cellsOf(words)
  const fields = {}
  const unsure = []
  const all = cells.map((c) => c.t).join('\n')

  const accept = (field, candidates) => {
    for (const cand of candidates) {
      const v = CLEANERS[field](cand)
      if (v) { fields[field] = v; return true }
    }
    return false
  }

  for (const c of cells) {
    const field = labelOf(c.t)
    if (!field || fields[field]) continue
    const cands = []
    // 1. text after the label inside the same cell ("ENGINE NO. 4E-123456")
    const re = LABELS.find(([f]) => f === field)[1]
    const m = c.t.match(re)
    const rest = stripEnds(c.t.slice(m.index + m[0].length).replace(/^\s*(NO\.?|NUMBER|#)\b\.?/, ''))
    if (rest) cands.push(rest)
    // 2. the cell to the right on the same row
    const right = cells.filter((o) => o.row === c.row && o.x0 >= c.x1 - 2 && !labelOf(o.t)).sort((a, b) => a.x0 - b.x0)[0]
    if (right) cands.push(right.t)
    // 3. the cell(s) under the label, overlapping it in x (the usual form layout)
    const w = Math.max(c.x1 - c.x0, 40)
    const below = cells
      .filter((o) => o.row > c.row && o.row <= c.row + 2 && !labelOf(o.t) && o.x1 > c.x0 - w * 0.3 && o.x0 < c.x1 + w * 0.3)
      .sort((a, b) => a.row - b.row || Math.abs(a.x0 - c.x0) - Math.abs(b.x0 - c.x0))
    below.forEach((o) => cands.push(o.t))
    accept(field, cands)
  }

  // Not next to a label: a plate, a 17-character chassis number or a model year anywhere on the page, marked "check".
  if (!fields.plate_number) {
    for (const c of cells) { const p = /\b[A-Z0-9]{3}\s?[A-Z0-9]{3,4}\b/.test(c.t) && cleanPlate(c.t); if (p && /^[A-Z]{3} \d{3,4}$/.test(p)) { fields.plate_number = p; unsure.push('plate_number'); break } }
  }
  if (!fields.chassis_number) {
    const v = all.split(/\s+/).map(cleanVin).find(Boolean)
    if (v) { fields.chassis_number = v; unsure.push('chassis_number') }
  }
  if (!fields.make) {
    const m = MAKES.find((k) => new RegExp(`\\b${k.replace('-', '[- ]')}\\b`).test(all))
    if (m) { fields.make = cleanMake(m); unsure.push('make') }
  }
  return { fields, unsure }
}

// ── The browser part ────────────────────────────────────────────────────────────────────────────────────────

let tessLoad
function loadTesseract() {
  if (window.Tesseract) return Promise.resolve(window.Tesseract)
  tessLoad ??= new Promise((resolve, reject) => {
    const s = document.createElement('script')
    s.src = TESSERACT_URL; s.async = true
    s.onload = () => resolve(window.Tesseract)
    s.onerror = () => { tessLoad = null; reject(new Error('Could not load the reader (check your internet connection).')) }
    document.head.appendChild(s)
  })
  return tessLoad
}

/** The photo as a canvas: long side about 2200 px, greyscale with the contrast stretched (helps small print). */
async function prepare(file) {
  const url = URL.createObjectURL(file)
  try {
    const img = await new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = () => rej(new Error('Not an image')); i.src = url })
    const long = Math.max(img.naturalWidth, img.naturalHeight)
    const s = Math.min(2.5, 2200 / long)
    const c = document.createElement('canvas')
    c.width = Math.round(img.naturalWidth * s); c.height = Math.round(img.naturalHeight * s)
    const x = c.getContext('2d', { willReadFrequently: true })
    x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height)
    x.imageSmoothingQuality = 'high'; x.drawImage(img, 0, 0, c.width, c.height)
    const d = x.getImageData(0, 0, c.width, c.height), p = d.data
    let lo = 255, hi = 0
    const hist = new Uint32Array(256)
    for (let i = 0; i < p.length; i += 4) { const g = (p[i] * 0.299 + p[i + 1] * 0.587 + p[i + 2] * 0.114) | 0; p[i] = g; hist[g]++ }
    const n = p.length / 4; let acc = 0
    for (let v = 0; v < 256; v++) { acc += hist[v]; if (acc > n * 0.01) { lo = v; break } }
    acc = 0
    for (let v = 255; v >= 0; v--) { acc += hist[v]; if (acc > n * 0.01) { hi = v; break } }
    const span = Math.max(40, hi - lo)
    for (let i = 0; i < p.length; i += 4) { const g = Math.max(0, Math.min(255, ((p[i] - lo) * 255) / span)); p[i] = p[i + 1] = p[i + 2] = g }
    x.putImageData(d, 0, 0)
    return c
  } finally {
    URL.revokeObjectURL(url)
  }
}

/** Reads an OR/CR photo. PDFs can't be read here (the seller types the details). Never throws for a bad read: returns no fields. */
export async function readOrcr(file, onProgress = () => {}) {
  if (!file || !file.type.startsWith('image/')) return { fields: {}, unsure: [], how: 'none' }
  onProgress(0.02, 'Loading the reader…')
  const T = await loadTesseract()
  const canvas = await prepare(file)
  let done = 0
  const worker = await T.createWorker('eng', 1, { logger: (m) => { if (m.status === 'recognizing text') onProgress((done + m.progress) / 2, 'Reading the document…') } })
  const merged = { fields: {}, unsure: [], how: 'ocr' }
  try {
    // Two passes: a form is read best as sparse text; plain blocks catch what that pass misses.
    for (const psm of ['11', '6']) {
      await worker.setParameters({ tessedit_pageseg_mode: psm })
      const { data } = await worker.recognize(canvas)
      const words = (data.words ?? []).filter((w) => w.confidence > 30).map((w) => ({ text: w.text, x0: w.bbox.x0, y0: w.bbox.y0, x1: w.bbox.x1, y1: w.bbox.y1 }))
      const r = parseOrcrWords(words)
      for (const [k, v] of Object.entries(r.fields)) {
        const unsureNow = r.unsure.includes(k)
        if (!(k in merged.fields) || (merged.unsure.includes(k) && !unsureNow)) {
          merged.fields[k] = v
          merged.unsure = merged.unsure.filter((u) => u !== k)
          if (unsureNow) merged.unsure.push(k)
        }
      }
      done += 1
    }
  } finally {
    await worker.terminate()
  }
  onProgress(1, 'Done')
  return merged
}
