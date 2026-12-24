// Les écrans simples, dans l'ordre du dessin : établissement → niveaux → classes → élèves → un élève.
// Tout le reste (réglages, listes, finances) est rangé dans « Administration ».
import { useRef, useState } from 'react'
import * as store from './store'
import * as pdf from './pdf'
import { average, general } from './calc'
import { byLevel, levelOf } from './levels'
import { Icon } from './icons.jsx'
import { CardPreview } from './Cards.jsx'
import { Empty, PdfButton, Photo, Terms, Tiles, avg20, frDate, isoDay, mark, plural, shareText, termName } from './ui.jsx'

const { find, studentName, subjectOf, className, studentsOf } = store
const count = (classes) => classes.reduce((n, c) => n + studentsOf(c.uid).length, 0)
const norm = (t) => String(t || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()

/** Accueil : l'établissement, puis ses niveaux. */
export function Home({ s, go, boss, school, setup, notes }) {
  const levels = byLevel(s.data.classes)
  const mine = !boss && !store.isCenseur() // un enseignant trouve ses classes dès le premier écran
  return <>
    <div className="schoolcard"><Icon name="classes" /><span><small>Établissement</small><b>{school.name}</b><small>{[school.city, 'Année ' + school.year].filter(Boolean).join(' · ')}</small></span></div>
    {notes}
    {setup}
    {mine && levels.length > 0 ? <><h2>Mes classes</h2><ClassTiles classes={s.data.classes} go={go} /></> : levels.length === 0 ? !setup && <Empty>{boss ? 'Aucune classe pour le moment.' : 'La direction ne vous a pas encore donné de classe.'}</Empty> : <>
      <h2>Choisissez un niveau</h2>
      <Tiles label="Niveaux" items={levels.map(([l, classes]) => ({ key: l, title: l, sub: plural(classes.length, 'classe') + ' · ' + plural(count(classes), 'élève'), onClick: () => go('level', { level: l }) }))} />
    </>}
  </>
}

const ClassTiles = ({ classes, go }) => <Tiles label="Classes" items={classes.map((c) => ({ key: c.uid, title: c.name, sub: plural(studentsOf(c.uid).length, 'élève'), onClick: () => go('class', { uid: c.uid }) }))} />

export function LevelView({ s, go, level }) {
  const classes = s.data.classes.filter((c) => levelOf(c) === level)
  if (!classes.length) return <Empty>Aucune classe dans ce niveau.</Empty>
  return <><h2 style={{ marginTop: 0 }}>Choisissez une classe</h2>
    <ClassTiles classes={classes} go={go} /></>
}

/** Photos des élèves : un toucher ouvre la fiche, deux touchers marquent absent (ou l'annulent). */
function Faces({ s, list, cls, go, roll, toast }) {
  const wait = useRef(null) // { uid, timer } : premier toucher, en attente du second
  const day = isoDay()
  const slot = new Date().getHours() < 13 ? 'M' : 'A'
  const today = new Map(s.data.absences.filter((a) => a.day === day && a.slot === slot).map((a) => [a.student_uid, a.kind]))
  const open = (x) => go('student', { student: x.uid })
  async function toggle(x) {
    const uid = store.absenceUid(day, slot, x.uid)
    if (today.get(x.uid) === 'absence') { await store.remove('absences', uid); return toast(studentName(x) + ' : présent.') }
    await store.save('absences', { uid, student_uid: x.uid, class_uid: cls, day, slot, kind: 'absence' })
    toast(studentName(x) + ' : absent ' + (slot === 'M' ? 'ce matin.' : 'cet après-midi.'))
  }
  function touch(x) {
    if (!roll) return open(x)
    const first = wait.current
    if (first) { clearTimeout(first.timer); wait.current = null }
    if (first?.uid === x.uid) return toggle(x)
    wait.current = { uid: x.uid, timer: setTimeout(() => { wait.current = null; open(x) }, 350) }
  }
  return <div className="faces">{list.map((x) => {
    const kind = today.get(x.uid)
    return <button key={x.uid} type="button" className={kind || undefined} onClick={() => touch(x)}><Photo big hash={x.photo_hash} path={store.studentPhotoPath(x.uid)} name={studentName(x)} /><b>{x.last_name}</b><small>{x.first_name}</small>{kind && <i>{kind === 'retard' ? 'En retard' : 'Absent'}</i>}</button>
  })}</div>
}

/** Une classe : ce qu'on y fait chaque jour, puis les élèves avec leur photo. */
export function ClassHome({ s, go, boss, uid, toast }) {
  const [q, setQ] = useState('')
  const cls = find('classes', uid)
  if (!cls) return <Empty>Cette classe n'est plus disponible.</Empty>
  const list = studentsOf(uid)
  const courses = s.data.courses.filter((c) => c.class_uid === uid)
  const shown = list.filter((x) => norm(studentName(x) + ' ' + x.matricule).includes(norm(q.trim())))
  const roll = boss || courses.length > 0
  return <>
    <Tiles small label="Actions" items={!roll ? [{ icon: 'key', title: 'Codes', onClick: () => go('codes', { cls: uid }) }] : [
      { icon: 'roll', title: 'Appel', onClick: () => go('roll', { cls: uid }) }, { icon: 'grades', title: 'Notes', onClick: () => (courses.length === 1 ? go('course', { course: courses[0].uid }) : go('courses', { cls: uid })) },
      { icon: 'notices', title: 'Devoirs', onClick: () => go('notices', { cls: uid }) }, { icon: 'program', title: 'Programme', onClick: () => go('programs', { cls: uid }) },
      { icon: 'timetable', title: 'Horaires', onClick: () => go('timetable', { cls: uid }) }, ...(boss ? [{ icon: 'honor', title: 'Honneur', onClick: () => go('honor', { cls: uid }) }] : []),
    ]} />
    <h2>{plural(list.length, 'élève')}</h2>
    {roll && list.length > 0 && <p className="hint">Touchez <b>deux fois</b> la photo d'un élève absent. Une seule fois ouvre sa fiche.</p>}
    {list.length > 12 && <div className="bar"><div className="search"><Icon name="search" /><input className="field" type="search" aria-label="Chercher un élève" placeholder="Chercher un élève" value={q} onChange={(e) => setQ(e.target.value)} /></div></div>}
    {shown.length === 0 ? <Empty>{q ? 'Aucun élève trouvé.' : 'Aucun élève dans cette classe.'}</Empty>
      : <Faces s={s} list={shown} cls={uid} go={go} roll={roll} toast={toast} />}
  </>
}

const Face = ({ x }) => <div className="face"><Photo big hash={x.photo_hash} path={store.studentPhotoPath(x.uid)} name={studentName(x)} /><b>{studentName(x)}</b><small>{className(x.class_uid)}{x.matricule && ' · ' + x.matricule}</small></div>

/** Codes d'une famille, à remettre par le censeur. */
function FamilyCodes({ x, school, toast }) {
  if (!x.parent_code) return <Empty>Les codes arrivent avec internet.</Empty>
  return <section className="card">
    <div className="kv"><span>Code parent</span><b className="code">{x.parent_code}</b></div>
    <div className="kv"><span>Code élève</span><b className="code">{x.student_code}</b></div>
    <div className="actions" style={{ marginBottom: 0 }}><button className="btn dark" type="button" onClick={() => shareText('Cartable241 – ' + school.name + '\nSuivez la scolarité de ' + studentName(x) + ' : installez Cartable241, choisissez « Je suis parent » et entrez le code ' + x.parent_code, toast)}>Partager le code parent</button></div>
  </section>
}

/** Un élève : sa photo, puis absences, notes, bulletin et carte. */
export function StudentHome({ s, x, go, boss, school, toast }) {
  const [card, setCard] = useState(false)
  const abs = s.data.absences.filter((a) => a.student_uid === x.uid)
  const open = abs.filter((a) => !a.justified).length
  const reports = s.data.reports.filter((r) => r.student_uid === x.uid).length
  const to = (view) => () => go(view, { student: x.uid })
  if (!boss && !s.data.courses.some((c) => c.class_uid === x.class_uid)) return <>
    <Face x={x} />
    <FamilyCodes x={x} school={school} toast={toast} />
  </>
  return <>
    <Face x={x} />
    <Tiles label="Dossier de l'élève" items={[
      { icon: 'absences', title: 'Absences', sub: abs.length ? plural(abs.length, 'signalement') + (open ? ', ' + open + ' non justifié' + (open > 1 ? 's' : '') : '') : 'Aucune', onClick: to('studentabs') },
      { icon: 'grades', title: 'Notes', sub: boss ? 'Toutes les matières' : 'Mes matières', onClick: to('studentmarks') },
      ...(boss ? [{ icon: 'reports', title: 'Bulletin', sub: reports ? plural(reports, 'bulletin') : 'Pas encore publié', onClick: to('studentreports') }, { icon: 'card', title: 'Carte', sub: 'Carte scolaire', onClick: () => setCard(true) }] : []),
    ]} />
    {boss && <button type="button" className="linkbtn" onClick={to('studentcfg')}>Modifier la fiche, la photo ou les codes</button>}
    {card && <CardPreview people={[pdf.cardOf(school, x, className(x.class_uid))]} name={'Carte ' + studentName(x)} toast={toast} onClose={() => setCard(false)} />}
  </>
}

export function StudentMarks({ s, x, boss, school }) {
  const courses = s.data.courses.filter((c) => c.class_uid === x.class_uid)
  const evals = s.data.evaluations.filter((e) => courses.some((c) => c.uid === e.course_uid))
  const [term, setTerm] = useState(() => evals.reduce((t, e) => Math.max(t, e.term), 1))
  const lines = courses.map((c) => {
    const l = evals.filter((e) => e.course_uid === c.uid && e.term === term).map((e) => ({ ...e, g: find('grades', store.gradeUid(e.uid, x.uid)) })).filter((e) => e.g && (e.g.absent || e.g.value !== null))
    return { ...c, l, avg: average(l.map((e) => ({ ...e.g, max: e.max, weight: e.weight }))) }
  }).filter((c) => c.l.length)
  return <>
    <Terms terms={school.terms} value={term} onChange={setTerm} />
    {boss && lines.length > 0 && <div className="big"><span className="grow"><small>Moyenne provisoire</small><b>{avg20(general(lines))}</b></span></div>}
    {lines.length === 0 && <Empty>Aucune note au {termName(term, school.terms)}.</Empty>}
    {lines.map((c) => <section key={c.uid} className="card">
      <div className="kv"><b style={{ textAlign: 'left' }}>{subjectOf(c)}</b><b className={c.avg !== null && c.avg < 10 ? 'red' : ''}>{avg20(c.avg)}</b></div>
      {c.l.map((e) => <div className="kv" key={e.uid}><span>{e.title}<br /><small className="mut">{frDate(e.held_on)}</small></span><span>{e.g.absent ? 'Abs' : mark(e.g.value) + ' / ' + mark(e.max)}</span></div>)}
    </section>)}
  </>
}

export function StudentReports({ s, x, toast }) {
  const list = s.data.reports.filter((r) => r.student_uid === x.uid).map((r) => r.data).sort((a, b) => (b.year + b.term).localeCompare(a.year + a.term))
  if (!list.length) return <Empty>Aucun bulletin publié pour cet élève.</Empty>
  return list.map((r) => <section className="card" key={r.year + r.term}>
    <div className="kv"><b>{termName(r.term, r.terms)} · {r.year}</b><b>{avg20(r.avg)}</b></div>
    <div className="kv"><span>Rang</span><b>{r.rank} sur {r.ranked}</b></div><div className="kv"><span>Mention</span><b>{r.mention}</b></div>
    <div className="actions" style={{ marginBottom: 0 }}><PdfButton toast={toast} className="btn dark" run={() => pdf.reports([r])}>Ouvrir le bulletin</PdfButton></div>
  </section>)
}
