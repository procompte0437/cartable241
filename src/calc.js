// Moyennes affichées sur le téléphone. Même règle que ReportService côté serveur :
// notes ramenées sur 20 et pondérées, absence ou note manquante ignorée, arrondi au
// centième à chaque étape. Les bulletins officiels, eux, viennent toujours du serveur.

const round = (n) => Math.round((n + Number.EPSILON) * 100) / 100

/** marks : [{ value, absent, max, weight }] → moyenne sur 20 ou null. */
export function average(marks) {
  let sum = 0
  let weights = 0
  for (const m of marks) {
    if (m.absent || m.value === null || m.value === undefined) continue
    sum += (m.value / m.max) * 20 * m.weight
    weights += m.weight
  }
  return weights ? round(sum / weights) : null
}

/** list : [{ avg, coef }] → moyenne générale ou null. */
export function general(list) {
  let sum = 0
  let coefs = 0
  for (const { avg, coef } of list) {
    if (avg === null) continue
    sum += avg * coef
    coefs += coef
  }
  return coefs ? round(sum / coefs) : null
}

export const mean = (values) => {
  const v = values.filter((x) => x !== null && x !== undefined)
  return v.length ? round(v.reduce((a, b) => a + b, 0) / v.length) : null
}

/** « 12,5 » ou « 12.5 » → 12.5 ; vide → null ; illisible → NaN. */
export function parseMark(text) {
  const t = String(text ?? '').trim().replace(',', '.')
  if (t === '') return null
  return /^\d{1,3}(\.\d{1,2})?$/.test(t) ? Number(t) : NaN
}

/**
 * Liste collée depuis Excel ou Word : un élève par ligne, colonnes séparées par une
 * tabulation, un point-virgule ou une virgule : Nom, Prénom, Sexe, Naissance, Matricule.
 */
export function parseStudents(text) {
  const out = []
  for (const line of String(text).split(/\r?\n/)) {
    if (!line.trim()) continue
    const sep = line.includes('\t') ? '\t' : line.includes(';') ? ';' : ','
    const c = line.split(sep).map((x) => x.trim().replace(/^"|"$/g, ''))
    if (!c[0] || /^noms?$/i.test(c[0])) continue // ligne d'en-tête
    const sex = /^(f|fille|féminin)$/i.test(c[2] || '') ? 'F' : /^(m|g|garçon|masculin)$/i.test(c[2] || '') ? 'M' : null
    const fr = /^(\d{1,2})[/.-](\d{1,2})[/.-](\d{4})$/.exec(c[3] || '')
    const birth = fr ? `${fr[3]}-${fr[2].padStart(2, '0')}-${fr[1].padStart(2, '0')}` : /^\d{4}-\d{2}-\d{2}$/.test(c[3] || '') ? c[3] : null
    out.push({ last_name: c[0].slice(0, 60), first_name: (c[1] || '').slice(0, 60) || null, sex, birth_date: birth, matricule: (c[4] || '').slice(0, 30) || null, parent_phone: (c[5] || '').slice(0, 30) || null, parent_name: (c[6] || '').slice(0, 60) || null })
  }
  return out
}
