// Parent d'un élève : son numéro relie les frères et sœurs, qu'un seul code parent ouvre ensemble.
import * as store from './store'
import { phoneKey } from './phone.js'

const withPhone = (phone, uid) => {
  const key = phoneKey(phone)
  return key ? store.getState().data.students.filter((x) => x.uid !== uid && phoneKey(x.parent_phone) === key) : []
}
export const siblingsOf = (x) => withPhone(x.parent_phone, x.uid)

const names = (l) => l.map((x) => x.first_name || x.last_name).join(', ')

/** Champs du parent. Un numéro déjà connu remplit le nom. `x` est l'élève modifié, s'il existe déjà. */
export function parentFields(x) {
  const family = x ? siblingsOf(x) : []
  return [
    { k: 'parent_phone', label: 'Téléphone du parent', type: 'tel', max: 30, placeholder: 'Ex : 077 12 34 56', fill: (phone) => { const l = withPhone(phone, x?.uid); return Object.fromEntries(['parent_name', 'parent_email'].map((k) => [k, l.find((y) => y[k])?.[k]]).filter(([, v]) => v)) },
      note: (v) => { const l = withPhone(v.parent_phone, x?.uid); return l.length ? 'Déjà parent de ' + names(l) + ' : le même code ouvrira tous ses enfants.' : '' } },
    { k: 'parent_name', label: 'Nom du parent', max: 60 },
    { k: 'parent_email', label: 'E-mail du parent (facultatif)', type: 'email', max: 120 },
    ...(family.length ? [{ k: 'parent_for', label: 'Nouveau numéro pour', options: [['all', 'Tous ses enfants (' + names([x, ...family]) + ')'], ['one', 'Seulement ' + (x.first_name || x.last_name)]], show: (v) => phoneKey(v.parent_phone) !== phoneKey(x.parent_phone) }] : []),
  ]
}

/** Enregistre l'élève, et les informations du parent chez tous ses enfants. */
export function saveStudent({ parent_for, ...v }, old) {
  const moved = old && phoneKey(old.parent_phone) !== phoneKey(v.parent_phone)
  const others = new Map([...withPhone(v.parent_phone, v.uid), ...(moved && parent_for !== 'one' ? siblingsOf(old) : [])].map((x) => [x.uid, x]))
  const parent = { parent_name: v.parent_name, parent_phone: v.parent_phone, parent_email: v.parent_email }
  const rows = [...others.values()].filter((x) => Object.keys(parent).some((k) => (x[k] || '') !== (parent[k] || ''))).map((x) => ({ ...x, ...parent }))
  return store.save('students', [v, ...rows])
}

/** Les parents d'une classe, ou de toute l'école sans classe, avec tous leurs enfants. Un élève sans parent reste dans la liste, à compléter. */
export function parentsOf(classUid) {
  const all = store.getState().data.students
  const families = new Map()
  for (const x of all) {
    const key = phoneKey(x.parent_phone)
    if (key) families.set(key, [...(families.get(key) || []), x])
  }
  const groups = new Map()
  for (const x of classUid ? store.studentsOf(classUid) : all) {
    const key = phoneKey(x.parent_phone) || x.uid
    if (!groups.has(key)) {
      const children = [x, ...(families.get(key) || []).filter((y) => y.uid !== x.uid)]
      groups.set(key, { uid: key, student: x, children, name: x.parent_name, phone: x.parent_phone, email: x.parent_email, code: x.parent_code, connected: Math.max(...children.map((c) => c.parents || 0)) })
    }
  }
  return [...groups.values()].sort((a, b) => !a.name - !b.name || (a.name || '').localeCompare(b.name || '', 'fr'))
}
