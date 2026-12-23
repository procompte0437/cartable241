// Règles de calcul des frais de scolarité. Montants en francs CFA, sans centimes.
import { isoDay } from './ui.jsx'

export const METHODS = { especes: 'Espèces', mobile: 'Mobile Money', virement: 'Virement', cheque: 'Chèque', remise: 'Remise ou bourse' }
export const money = (n) => Number(n || 0).toLocaleString('fr-FR') + ' FCFA'

/** « 50 000 » ou « 50.000 » → 50000 ; illisible → NaN. */
export function parseMoney(text) {
  const t = String(text ?? '').replace(/fcfa|cfa/i, '').replace(/[\s.\u00A0\u202F]/g, '')
  return /^\d{1,9}$/.test(t) ? Number(t) : NaN
}

/**
 * Situation d'un élève : due (à payer), paid (argent reçu), off (remises), left (reste,
 * négatif si trop-perçu) et late (échéances passées non couvertes).
 */
export function balance(lines, payments) {
  const sum = (list) => list.reduce((t, x) => t + x.amount, 0)
  const due = sum(lines)
  const paid = sum(payments.filter((p) => p.method !== 'remise'))
  const off = sum(payments.filter((p) => p.method === 'remise'))
  const past = sum(lines.filter((l) => l.due_on && l.due_on < isoDay()))
  return { due, paid, off, left: due - paid - off, late: Math.max(0, past - paid - off) }
}

/** Situation de tous les élèves d'une école pour une année : ledger(data, year)(élève). */
export function ledger(data, year) {
  const fees = data.fees.filter((f) => f.year === year)
  const by = new Map()
  for (const p of data.payments) {
    if (p.cancelled || p.year !== year) continue
    if (!by.has(p.student_uid)) by.set(p.student_uid, [])
    by.get(p.student_uid).push(p)
  }
  return (x) => {
    const lines = fees.filter((f) => (f.student_uid ? f.student_uid === x.uid : x.class_uid && (!f.class_uid || f.class_uid === x.class_uid)))
    return { lines, ...balance(lines, by.get(x.uid) || []) }
  }
}

/** Numéro de reçu créé sans internet : la date et 5 caractères tirés au hasard. */
export function receiptNumber(day) {
  const letters = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'
  return 'R' + day.slice(2).replaceAll('-', '') + '-' + [...crypto.getRandomValues(new Uint8Array(5))].map((n) => letters[n % 32]).join('')
}
