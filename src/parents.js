// Parent d'un élève : son numéro relie les frères et sœurs, qu'un seul code parent ouvre ensemble.
import * as store from './store'

/** Même règle que le serveur (SiblingService::key) : « +241 77 12 34 56 » et « 077 12 34 56 » sont le même numéro. */
export function phoneKey(phone) {
  let d = String(phone || '').replace(/\D/g, '').replace(/^00/, '')
  if (d.startsWith('241') && d.length >= 11) d = d.slice(3)
  d = d.replace(/^0+/, '')
  return d.length >= 7 ? d.slice(0, 20) : null
}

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
    { k: 'parent_phone', label: 'Téléphone du parent', type: 'tel', max: 30, placeholder: 'Ex : 077 12 34 56', fill: (phone) => { const name = withPhone(phone, x?.uid).find((y) => y.parent_name)?.parent_name; return name ? { parent_name: name } : {} },
      note: (v) => { const l = withPhone(v.parent_phone, x?.uid); return l.length ? 'Déjà parent de ' + names(l) + ' : le même code ouvrira tous ses enfants.' : '' } },
    { k: 'parent_name', label: 'Nom du parent', max: 60 },
    ...(family.length ? [{ k: 'parent_for', label: 'Nouveau numéro pour', options: [['all', 'Tous ses enfants (' + names([x, ...family]) + ')'], ['one', 'Seulement ' + (x.first_name || x.last_name)]], show: (v) => phoneKey(v.parent_phone) !== phoneKey(x.parent_phone) }] : []),
  ]
}

/** Enregistre l'élève, et les informations du parent chez tous ses enfants. */
export function saveStudent({ parent_for, ...v }, old) {
  const moved = old && phoneKey(old.parent_phone) !== phoneKey(v.parent_phone)
  const others = new Map([...withPhone(v.parent_phone, v.uid), ...(moved && parent_for !== 'one' ? siblingsOf(old) : [])].map((x) => [x.uid, x]))
  const rows = [...others.values()].filter((x) => x.parent_name !== v.parent_name || x.parent_phone !== v.parent_phone)
    .map((x) => ({ ...x, parent_name: v.parent_name, parent_phone: v.parent_phone }))
  return store.save('students', [v, ...rows])
}

/**
 * Inscrit une liste collée. Un élève déjà dans la classe n'est pas recréé : s'il n'a pas encore
 * de parent, celui de la liste est ajouté. Rien de déjà saisi n'est remplacé.
 */
export async function importStudents(rows, classUid) {
  const wrong = rows.find((r) => r.parent_phone && !phoneKey(r.parent_phone))
  if (wrong) throw new Error('Le téléphone du parent de ' + store.studentName(wrong) + ' est incorrect : « ' + wrong.parent_phone + ' ».')
  const nameOf = (r) => {
    const key = phoneKey(r.parent_phone)
    return (key && (withPhone(r.parent_phone).find((x) => x.parent_name) || rows.find((x) => x.parent_name && phoneKey(x.parent_phone) === key))?.parent_name) || r.parent_name
  }
  const same = (x) => store.studentName(x).toLowerCase()
  const known = new Map(store.studentsOf(classUid).map((x) => [same(x), x]))
  const added = []
  const completed = []
  for (const r of rows) {
    const old = known.get(same(r))
    if (!old) added.push({ ...r, parent_name: nameOf(r), uid: store.newUid('e'), class_uid: classUid })
    else if (r.parent_phone && !old.parent_phone) completed.push({ ...old, parent_phone: r.parent_phone, parent_name: old.parent_name || nameOf(r) })
  }
  if (added.length + completed.length) await store.save('students', [...added, ...completed])
  return { added: added.length, completed: completed.length }
}

/** Les parents d'une classe, avec tous leurs enfants de l'école. Un élève sans parent reste dans la liste, à compléter. */
export function parentsOf(classUid) {
  const groups = new Map()
  for (const x of store.studentsOf(classUid)) {
    const key = phoneKey(x.parent_phone) || x.uid
    if (!groups.has(key)) {
      const children = [x, ...siblingsOf(x)]
      groups.set(key, { uid: key, student: x, children, name: x.parent_name, phone: x.parent_phone, code: x.parent_code, connected: Math.max(...children.map((c) => c.parents || 0)) })
    }
  }
  return [...groups.values()].sort((a, b) => !a.name - !b.name || (a.name || '').localeCompare(b.name || '', 'fr'))
}
