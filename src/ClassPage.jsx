// Une classe : les photos des élèves. Sur chaque photo, trois boutons : Absent, Note, Profil.
import { useState } from 'react'
import * as store from './store'
import * as pdf from './pdf'
import { parseMark } from './calc'
import { Icon } from './icons.jsx'
import { NewCodes } from './Signup.jsx'
import { Empty, FormSheet, Photo, Tiles, frDate, isoDay, mark, plural } from './ui.jsx'

const { find, studentName, subjectOf, studentsOf, save } = store
const norm = (t) => String(t || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()

export function ClassHome({ s, go, boss, school, uid, toast }) {
  const [q, setQ] = useState('')
  const [noting, setNoting] = useState(null)
  const [printing, setPrinting] = useState(false)
  const cls = find('classes', uid)
  if (!cls) return <Empty>Cette classe n'est plus disponible.</Empty>
  const list = studentsOf(uid)
  const courses = s.data.courses.filter((c) => c.class_uid === uid)
  const shown = list.filter((x) => norm(studentName(x) + ' ' + x.matricule).includes(norm(q.trim())))
  const teach = boss || courses.length > 0
  const day = isoDay()
  const slot = new Date().getHours() < 13 ? 'M' : 'A'
  const today = new Map(s.data.absences.filter((a) => a.day === day && a.slot === slot).map((a) => [a.student_uid, a.kind]))
  const missing = list.filter((x) => today.get(x.uid) === 'absence').length
  const waiting = s.signups.filter((x) => x.school === school.id && x.class === uid)

  async function toggle(x) {
    const id = store.absenceUid(day, slot, x.uid)
    if (today.get(x.uid) === 'absence') { await store.remove('absences', id); return toast(studentName(x) + ' : présent.') }
    await save('absences', { uid: id, student_uid: x.uid, class_uid: uid, day, slot, kind: 'absence' })
    toast(studentName(x) + ' : absent ' + (slot === 'M' ? 'ce matin.' : 'cet après-midi.'))
  }
  const note = (x) => (courses.length ? setNoting(x) : toast('Ajoutez d\'abord une matière à cette classe, dans « Administration ».'))

  return <>
    {list.length > 0 && teach && <div className="count big"><span className="grow"><small>Appel {slot === 'M' ? 'de ce matin' : 'de cet après-midi'}</small><b>{plural(list.length - missing, 'présent')}{missing > 0 && ' · ' + plural(missing, 'absent')}</b></span></div>}
    {waiting.length > 0 && <div className="found" style={{ marginTop: 0 }}>{plural(waiting.length, 'inscription attend', 'inscriptions attendent')} internet : {waiting.map(studentName).join(', ')}.</div>}
    <NewCodes list={s.newCodes.filter((x) => x.school === school.id && x.class === uid)} />
    {list.length > 12 && <div className="bar"><div className="search"><Icon name="search" /><input className="field" type="search" aria-label="Chercher un élève" placeholder="Chercher un élève" value={q} onChange={(e) => setQ(e.target.value)} /></div></div>}
    {shown.length === 0 ? <Empty>{q ? 'Aucun élève trouvé.' : <>Aucun élève pour le moment.<br />Chaque élève ouvre Cartable241, touche « Je suis élève et je m'inscris », choisit {school.name}, puis {cls.name}.</>}</Empty>
      : <div className="photos">{shown.map((x) => {
        const kind = today.get(x.uid)
        const open = () => go('student', { student: x.uid })
        const name = studentName(x)
        return <article key={x.uid} className={kind}>
          <button type="button" className="ph" aria-label={'Profil de ' + name} onClick={open}><Photo big hash={x.photo_hash} path={store.studentPhotoPath(x.uid)} name={name} /></button>
          <div className="nm"><b>{x.last_name}</b><small>{x.first_name || '\u00A0'}</small></div>
          <div className="do">
            {teach && <button type="button" className="a" aria-pressed={kind === 'absence'} aria-label={'Absent : ' + name} onClick={() => toggle(x)}><Icon name="absences" />{kind === 'retard' ? 'Retard' : 'Absent'}</button>}
            {teach && <button type="button" aria-label={'Note de ' + name} onClick={() => note(x)}><Icon name="grades" />Note</button>}
            <button type="button" aria-label={'Ouvrir le profil de ' + name} onClick={open}><Icon name="account" />Profil</button>
          </div>
        </article>
      })}</div>}
    <h2>Plus</h2>
    <Tiles small label="Autres actions" items={!teach ? [{ icon: 'key', title: 'Codes', onClick: () => go('codes', { cls: uid }) }] : [
      { icon: 'camera', title: 'Inscrire', onClick: () => go('signup', { cls: uid }) },
      { icon: 'reports', title: 'Présences PDF', onClick: () => setPrinting(true) },
      { icon: 'roll', title: 'Retards', onClick: () => go('roll', { cls: uid }) },
      { icon: 'grades', title: 'Relevé de notes', onClick: () => (courses.length === 1 ? go('course', { course: courses[0].uid }) : go('courses', { cls: uid })) },
      { icon: 'notices', title: 'Devoirs', onClick: () => go('notices', { cls: uid }) }, { icon: 'program', title: 'Programme', onClick: () => go('programs', { cls: uid }) },
      ...(boss ? [{ icon: 'reports', title: 'Bulletins', onClick: () => go('reports', { cls: uid }) }, { icon: 'honor', title: 'Honneur', onClick: () => go('honor', { cls: uid }) }] : []),
    ]} />
    {noting && <NoteSheet s={s} x={noting} cls={uid} courses={courses} school={school} toast={toast} onClose={() => setNoting(null)} />}
    {printing && <FormSheet title="Liste des présences" text="Une page par mois. P : présent, A : absent, R : en retard." submit="Préparer le PDF" onClose={() => setPrinting(false)}
      initial={{ from: monthsAgo(1, store.yearStart(school.year)), to: day }} fields={[{ k: 'from', label: 'Du', type: 'date', required: true }, { k: 'to', label: 'Au', type: 'date', required: true }]}
      onSubmit={async (v) => {
        const from = v.from < store.yearStart(school.year) ? store.yearStart(school.year) : v.from
        const to = v.to > day ? day : v.to
        if (from > to) throw new Error('La première date doit être avant la seconde.')
        if (!list.length) throw new Error('Aucun élève dans cette classe.')
        await pdf.attendance(school, cls.name, list, s.data.absences.filter((a) => a.class_uid === uid && a.day >= from && a.day <= to), from, to,
          s.data.lessons.some((l) => l.weekday === 6 && courses.some((c) => c.uid === l.course_uid)))
      }} />}
  </>
}

/** Premier jour du mois, n mois plus tôt, sans remonter avant la rentrée. */
function monthsAgo(n, min) {
  const d = new Date()
  const day = isoDay(new Date(d.getFullYear(), d.getMonth() - n, 1))
  return day < min ? min : day
}

const NEW = 'new'
const last = new Map() // classe → dernière évaluation notée : l'élève suivant n'a plus qu'à recevoir sa note

/** Une note pour un élève : elle va dans son relevé, et compte pour le bulletin. */
function NoteSheet({ s, x, cls, courses, school, toast, onClose }) {
  const today = isoDay()
  const term = Math.min(school.terms, 1 + (school.termStarts || []).filter((d) => d <= today).length)
  const evalsOf = (course) => s.data.evaluations.filter((e) => e.course_uid === course && e.term === term)
  const known = find('evaluations', last.get(cls))
  const start = known && courses.some((c) => c.uid === known.course_uid) && known.term === term ? known : null
  const picked = (v) => (v.eval_uid === NEW ? null : find('evaluations', v.eval_uid))
  const gradeOf = (v) => (picked(v) ? find('grades', store.gradeUid(v.eval_uid, x.uid)) : null)
  const locked = (v) => store.gradeLocked(gradeOf(v)) && !store.gradeCode(cls)
  return <FormSheet title={'Note de ' + studentName(x)} submit="Enregistrer" onClose={onClose}
    initial={{ course_uid: start?.course_uid || (courses.length === 1 ? courses[0].uid : ''), eval_uid: start?.uid || NEW, title: 'Devoir du ' + frDate(today), value: '' }}
    fields={[
      ...(courses.length > 1 ? [{ k: 'course_uid', label: 'Matière', required: true, empty: 'Choisir…', options: courses.map((c) => [c.uid, subjectOf(c)]), fill: () => ({ eval_uid: NEW }) }] : []),
      { k: 'eval_uid', label: 'Devoir', options: (v) => [[NEW, '+ Nouveau devoir'], ...evalsOf(v.course_uid).map((e) => [e.uid, e.title + ' (' + frDate(e.held_on) + ')'])] },
      { k: 'title', label: 'Nom du devoir', required: true, max: 60, show: (v) => v.eval_uid === NEW },
      { k: 'value', label: 'Note', required: true, inputMode: 'decimal', max: 6, placeholder: 'Ex : 12,5', note: (v) => { const g = gradeOf(v); return 'Sur ' + mark(picked(v)?.max || 20) + (g ? '. Note actuelle : ' + (g.absent ? 'absent' : mark(g.value)) : '') } },
      { k: 'code', label: 'Code des notes de la classe', required: true, max: 14, show: locked, note: () => 'Cette note date de plus d\'une heure. Demandez le code au censeur ou à l\'administration.' },
    ]}
    onSubmit={async (v) => {
      const max = picked(v)?.max || 20
      const value = parseMark(v.value)
      if (Number.isNaN(value) || value > max) throw new Error('La note va de 0 à ' + mark(max) + '.')
      if (locked(v)) await store.unlockGrades(cls, v.code)
      let uid = v.eval_uid
      if (uid === NEW) {
        uid = store.newUid('v')
        await save('evaluations', { uid, course_uid: v.course_uid, year: school.year, term, title: v.title, held_on: today, max: 20, weight: 1 })
      }
      await save('grades', { code: store.gradeCode(cls), uid: store.gradeUid(uid, x.uid), eval_uid: uid, student_uid: x.uid, value, absent: false })
      last.set(cls, uid)
      toast(studentName(x) + ' : ' + mark(value) + ' / ' + mark(max) + ' en ' + subjectOf(find('courses', v.course_uid)) + '.')
    }} />
}
