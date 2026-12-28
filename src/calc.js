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
