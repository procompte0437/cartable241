// Emploi du temps : une grille de la semaine, la même pour l'école et pour les familles.
import { useState } from 'react'
import * as store from './store'
import * as pdf from './pdf'
import { Pick } from './Table.jsx'
import { Empty, FormSheet, PdfButton, isoDay } from './ui.jsx'

export const DAYS = ['Lundi', 'Mardi', 'Mercredi', 'Jeudi', 'Vendredi', 'Samedi']
const { find, subjectOf, className, save } = store
const today = () => new Date(isoDay() + 'T12:00').getDay()

/** lessons : [{ uid, weekday, starts_at, ends_at, room, title, sub }] */
export function Week({ lessons, onOpen }) {
  const days = DAYS.map((name, i) => [name, i + 1]).filter(([, d]) => d < 6 || lessons.some((l) => l.weekday === d))
  return <div className="week" style={{ '--n': days.length }}>{days.map(([name, d]) => {
    const list = lessons.filter((l) => l.weekday === d).sort((a, b) => a.starts_at.localeCompare(b.starts_at))
    return <section key={d} className={d === today() ? 'today' : ''} aria-label={name}><h3>{name}</h3>
      {list.length === 0 && <p className="hint">Pas de cours</p>}
      {list.map((l) => { const body = <><small>{l.starts_at} – {l.ends_at}</small><b>{l.title}</b><small>{[l.sub, l.room].filter(Boolean).join(' · ')}</small></>; return onOpen ? <button type="button" key={l.uid} className="lesson" onClick={() => onOpen(l)}>{body}</button> : <div key={l.uid} className="lesson">{body}</div> })}
    </section>
  })}</div>
}

const rowsFor = (s, keep, byClass) => s.data.lessons.map((l) => ({ ...l, course: find('courses', l.course_uid) })).filter((l) => l.course && keep(l.course))
  .map((l) => ({ ...l, title: subjectOf(l.course), sub: byClass ? find('staff', l.course.staff_uid)?.name : className(l.course.class_uid) }))

export function TimetableView({ s, boss, school, toast, go, cls }) {
  const [view, setView] = useState(boss ? 'c:' + (cls || s.data.classes[0]?.uid || '') : 'me')
  const [modal, setModal] = useState(null)
  const [kind, uid] = view.split(':')
  const byClass = kind === 'c'
  const lessons = boss ? rowsFor(s, (c) => (byClass ? c.class_uid : c.staff_uid) === uid, byClass) : rowsFor(s, () => true, false)
  const courses = s.data.courses.filter((c) => (byClass ? c.class_uid : c.staff_uid) === uid)
  const title = !boss ? 'Mon emploi du temps' : 'Emploi du temps : ' + (byClass ? className(uid) : find('staff', uid)?.name)
  if (boss && !s.data.courses.length) return <Empty>Ajoutez d'abord des matières à une classe. <button type="button" className="linkbtn" onClick={() => go('classes')}>Ouvrir les classes</button></Empty>
  return <>
    <div className="bar">
      {boss && <Pick label="Classe ou enseignant" value={view} onChange={setView} options={[...s.data.classes.map((c) => ['c:' + c.uid, 'Classe ' + c.name]), ...s.data.staff.filter((t) => s.data.courses.some((c) => c.staff_uid === t.uid)).map((t) => ['t:' + t.uid, t.name])]} />}
      <div className="baract">{lessons.length > 0 && <PdfButton toast={toast} run={() => pdf.timetable(school, title, lessons)}>Imprimer</PdfButton>}
        {boss && <button className="btn dark" type="button" disabled={!courses.length} onClick={() => setModal({ weekday: '1', starts_at: '08:00', ends_at: '09:00' })}>+ Ajouter un cours</button>}</div>
    </div>
    {boss && !courses.length && <Empty>Cette classe n'a pas encore de matière.</Empty>}
    {!boss && !lessons.length ? <Empty>La direction n'a pas encore rempli votre emploi du temps.</Empty> : <Week lessons={lessons} onOpen={boss ? (l) => setModal({ ...l, weekday: String(l.weekday) }) : null} />}
    {modal && <FormSheet title={modal.uid ? 'Modifier le cours' : 'Ajouter un cours'} initial={modal} onClose={() => setModal(null)}
      fields={[{ k: 'course_uid', label: 'Matière', required: true, empty: 'Choisir…', options: courses.map((c) => [c.uid, byClass ? subjectOf(c) : subjectOf(c) + ' (' + className(c.class_uid) + ')']) }, { k: 'weekday', label: 'Jour', options: DAYS.map((d, i) => [String(i + 1), d]) },
        { k: 'starts_at', label: 'Début', type: 'time', required: true }, { k: 'ends_at', label: 'Fin', type: 'time', required: true }, { k: 'room', label: 'Salle', max: 30, placeholder: 'Ex : Salle 4' }]}
      onSubmit={(v) => {
        const row = { uid: modal.uid || store.newUid('h'), course_uid: v.course_uid, weekday: Number(v.weekday), starts_at: v.starts_at, ends_at: v.ends_at, room: v.room || null }
        if (row.ends_at <= row.starts_at) throw new Error('La fin doit être après le début.')
        const mine = find('courses', row.course_uid)
        const norm = (r) => (r || '').trim().toLowerCase()
        for (const l of s.data.lessons) {
          const c = find('courses', l.course_uid)
          if (!c || l.uid === row.uid || l.weekday !== row.weekday || l.starts_at >= row.ends_at || l.ends_at <= row.starts_at) continue
          const at = ' (' + subjectOf(c) + ', ' + l.starts_at + ' – ' + l.ends_at + ').'
          if (c.class_uid === mine.class_uid) throw new Error('La classe ' + className(c.class_uid) + ' a déjà cours à cette heure' + at)
          if (c.staff_uid && c.staff_uid === mine.staff_uid) throw new Error(find('staff', c.staff_uid)?.name + ' est déjà en ' + className(c.class_uid) + ' à cette heure' + at)
          if (row.room && norm(l.room) === norm(row.room)) throw new Error('La salle « ' + row.room + ' » est déjà prise par ' + className(c.class_uid) + at)
        }
        return save('lessons', row)
      }}
      onDelete={modal.uid && (() => store.remove('lessons', modal.uid))} />}
  </>
}
