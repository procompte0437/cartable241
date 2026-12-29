// Enseignant : ses matières, puis ses classes dans chaque matière. Mêmes règles que le serveur (TeacherService) :
// une matière n'a qu'un enseignant par classe, le nouveau remplace l'ancien, et les notes restent.
import * as store from './store'

const { find, className } = store
const data = () => store.getState().data
const coursesOf = (t) => data().courses.filter((c) => c.staff_uid === t.uid)

/** Celles choisies à l'inscription, et celles déjà données depuis une classe. */
export const subjectsOf = (t) => [...new Set([...(t.subject_uids || []), ...coursesOf(t).map((c) => c.subject_uid)])].map((uid) => find('subjects', uid)).filter(Boolean)
export const classesOf = (t) => data().classes.filter((k) => coursesOf(t).some((c) => c.class_uid === k.uid))
/** Un enseignant sans classe n'a pas encore de code à recevoir. */
export const needsClasses = (t) => t.role === 'teacher' && t.uid !== 'owner' && !t.joined && !classesOf(t).length

export async function saveStaff(v, old) {
  const row = { ...v, uid: old?.uid || store.newUid('t') }
  if (row.role === 'teacher') {
    const lost = old ? coursesOf(old).filter((c) => !v.subject_uids.includes(c.subject_uid)) : []
    if (lost.length) await store.save('courses', lost.map((c) => ({ ...c, staff_uid: null })))
  }
  await store.save('staff', row)
  return row
}

const key = (subject) => 'in:' + subject.uid
export function classFields(t) {
  const subjects = subjectsOf(t)
  return subjects.map((m) => ({
    k: key(m), type: 'checks', required: true, label: subjects.length > 1 ? 'Classes en ' + m.name : 'Ses classes en ' + m.name,
    options: data().classes.map((c) => {
      const other = find('staff', data().courses.find((x) => x.class_uid === c.uid && x.subject_uid === m.uid)?.staff_uid)
      return [c.uid, c.name, other && other.uid !== t.uid ? 'déjà à ' + other.name : '']
    }),
  }))
}
export const classValues = (t) => Object.fromEntries(subjectsOf(t).map((m) => [key(m), coursesOf(t).filter((c) => c.subject_uid === m.uid).map((c) => c.class_uid)]))

export async function saveClasses(t, v) {
  const rows = []
  for (const m of subjectsOf(t)) {
    const picked = v[key(m)] || []
    for (const c of coursesOf(t)) if (c.subject_uid === m.uid && !picked.includes(c.class_uid)) rows.push({ ...c, staff_uid: null })
    for (const cls of picked) {
      const known = data().courses.find((c) => c.class_uid === cls && c.subject_uid === m.uid)
      if (known?.staff_uid !== t.uid) rows.push({ ...(known || { uid: store.newUid('c') + rows.length, class_uid: cls, subject_uid: m.uid, coef: 1 }), staff_uid: t.uid })
    }
  }
  if (rows.length) await store.save('courses', rows)
}

/** « Maths : 6e A, 5e A » pour chaque matière. */
export const teaching = (t) => subjectsOf(t).map((m) => { const l = coursesOf(t).filter((c) => c.subject_uid === m.uid).map((c) => className(c.class_uid)); return m.name + (l.length ? ' : ' + l.join(', ') : '') })
