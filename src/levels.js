// Niveaux d'une école gabonaise, dans l'ordre. Le niveau d'une classe se devine à son nom ;
// la direction peut le corriger dans « Classes ».
export const LEVELS = ['Petite section', 'Moyenne section', 'Grande section', '1re année', '2e année', '3e année', '4e année', '5e année', 'CP', 'CP1', 'CP2', 'CE1', 'CE2', 'CM1', 'CM2', '6e', '5e', '4e', '3e', '2nde', '1re', 'Tle']

const plain = (t) => String(t || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim()
const RULES = [
  [/^(ps|petite section)\b/, () => 'Petite section'], [/^(ms|moyenne section)\b/, () => 'Moyenne section'], [/^(gs|grande section)\b/, () => 'Grande section'],
  [/^([1-5])\s*(?:ere|re|er|eme|e)?\s*annee/, (m) => m[1] + (m[1] === '1' ? 're' : 'e') + ' année'],
  [/^(cp|ce|cm)\s*([12])?\b/, (m) => m[1].toUpperCase() + (m[2] || '')],
  [/^(tle|term|t\b)/, () => 'Tle'],
  [/^2\s*(?:nde|nd|de|eme|e)?(?![0-9])|^seconde/, () => '2nde'], [/^1\s*(?:ere|re|er)?(?![0-9])|^premiere/, () => '1re'],
  [/^([3-6])\s*(?:eme|e)?(?![0-9])/, (m) => m[1] + 'e'],
]

/** Niveau d'une classe : celui choisi par la direction, sinon celui de son nom (« 4e C », « 4C », « Tle D »). */
export function levelOf(cls) {
  if (cls?.level) return cls.level
  const name = plain(cls?.name)
  for (const [rule, level] of RULES) { const m = rule.exec(name); if (m) return level(m) }
  return cls?.name || 'Autres'
}

/** [[niveau, classes]] dans l'ordre des études, les niveaux inconnus à la fin. */
export function byLevel(classes) {
  const map = new Map()
  for (const c of classes) { const l = levelOf(c); map.set(l, [...(map.get(l) || []), c]) }
  const rank = (l) => { const i = LEVELS.indexOf(l); return i < 0 ? 99 : i }
  return [...map].sort(([a], [b]) => rank(a) - rank(b) || a.localeCompare(b, 'fr', { numeric: true }))
}

const SERIES = /^(?:2\s*(?:nde|nd|de|eme|e)?|seconde|1\s*(?:ere|re|er)?|premiere|terminale|term|tle|t)[\s-]*([a-z]+\d?)(?:[\s-]+([a-z0-9]+))?$/
const LYCEE = ['2nde', '1re', 'Tle']
export const levelName = (level) => (level === '1re' ? '1ère' : level)

/** [{ title, level, list }] : une colonne par niveau ; au lycée, une par série dès qu'elle a des sections (« 2nde LE » : 2nde LE A, 2nde LE B…). */
export function columns(classes) {
  return byLevel(classes).flatMap(([level, list]) => {
    const parts = LYCEE.includes(level) ? list.map((c) => SERIES.exec(plain(c.name))) : []
    if (!parts.some((m) => m?.[2])) return [{ title: levelName(level), level, list }]
    const map = new Map()
    list.forEach((c, i) => { const t = levelName(level) + (parts[i] ? ' ' + parts[i][1].toUpperCase() : ''); map.set(t, [...(map.get(t) || []), c]) })
    return [...map].map(([title, l]) => ({ title, level, list: l }))
  })
}

const COLORS = ['#2563EB', '#0E7490', '#047857', '#4D7C0F', '#B45309', '#C2410C', '#DC2626']
/** Couleur d'un niveau, toujours la même : bleu en 6e, jusqu'au rouge en Terminale. */
export const levelColor = (level) => COLORS[(Math.max(0, LEVELS.indexOf(level)) + COLORS.length * 3 - LEVELS.indexOf('6e')) % COLORS.length]
