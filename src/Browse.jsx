// Les écrans simples, dans l'ordre du dessin : établissement → classes → un élève (la classe est dans ClassPage).
// Tout le reste (réglages, listes, finances) est rangé dans « Administration ».
import { useState } from 'react'
import * as store from './store'
import * as pdf from './pdf'
import { average, general } from './calc'
import { Board } from './Board.jsx'
import { Icon } from './icons.jsx'
import { Path } from './Path.jsx'
import { CardPreview } from './Cards.jsx'
import { Empty, FormSheet, PdfButton, Photo, Terms, Tiles, avg20, frDate, mark, plural, shareText, termName } from './ui.jsx'

const { find, studentName, subjectOf, className, studentsOf } = store

const size = (c) => plural(studentsOf(c.uid).length, 'élève')

/** Accueil : l'établissement, puis le damier de ses classes. */
export function Home({ s, go, boss, school, setup, notes }) {
  const teacher = !boss && !store.isCenseur()
  return <>
    <div className="schoolcard"><Icon name="classes" /><span><small>Établissement</small><b>{school.name}</b><small>{[school.city, 'Année ' + school.year].filter(Boolean).join(' · ')}</small></span></div>
    {notes}
    {setup}
    {s.data.classes.length > 0 ? <Board classes={s.data.classes} sub={size} onClass={(c) => go('class', { uid: c.uid })} />
      : !setup && <Empty>{s.sync.running ? 'Chargement…' : boss ? 'Aucune classe pour le moment.' : 'La direction ne vous a pas encore donné de classe.'}</Empty>}
    {teacher && <><h2>Raccourcis</h2><Tiles label="Raccourcis" items={[
      { icon: 'notices', title: 'Devoirs', sub: 'Et messages', onClick: () => go('notices') },
      { icon: 'timetable', title: 'Horaires', sub: 'De la semaine', onClick: () => go('timetable') },
    ]} /></>}
  </>
}

const Face = ({ x }) => <div className="face"><Photo big hash={x.photo_hash} path={store.studentPhotoPath(x.uid)} name={studentName(x)} /><b>{studentName(x)}</b><small>{className(x.class_uid)}{x.matricule && ' · ' + x.matricule}</small></div>

/** Codes d'une famille, à remettre par le censeur. */
function FamilyCodes({ x, school, toast }) {
  if (!x.parent_code) return <Empty>Les codes arrivent avec internet.</Empty>
  return <section className="card">
    <div className="kv"><span>Code parent</span><b className="code">{x.parent_code}</b></div>
    <div className="kv"><span>Code élève</span><b className="code">{x.student_code}</b></div>
    <div className="actions" style={{ marginBottom: 0 }}><button className="btn dark" type="button" onClick={() => shareText('Cartable241 – ' + school.name + '\nSuivez la scolarité de ' + studentName(x) + ' : installez Cartable241, touchez « Se connecter » et entrez le code ' + x.parent_code, toast)}>Partager le code parent</button></div>
  </section>
}

/** Un élève : sa photo, puis absences, notes, bulletin et carte. */
export function StudentHome({ s, x, go, boss, school, toast }) {
  const [card, setCard] = useState(false)
  const [edit, setEdit] = useState(false)
  const graded = s.data.grades.some((g) => g.student_uid === x.uid)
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
      ...(boss ? [{ icon: 'reports', title: 'Bulletin', sub: reports ? plural(reports, 'bulletin') : 'Pas encore publié', onClick: to('studentreports') }, { icon: 'card', title: 'Carte', sub: 'Carte scolaire', onClick: () => setCard(true) }, { icon: 'path', title: 'Parcours', sub: 'Année par année', onClick: to('studentpath') }] : []),
    ]} />
    {boss && <button type="button" className="linkbtn" onClick={to('studentcfg')}>Modifier la fiche, la photo ou les codes</button>}
    {!boss && x.self_signup && <button type="button" className="linkbtn" onClick={() => setEdit(true)}>Corriger le nom</button>}
    {edit && <FormSheet title="Corriger le nom" text="Cet élève s'est inscrit lui-même." initial={{ last_name: x.last_name, first_name: x.first_name }} fields={[{ k: 'last_name', label: 'Nom', required: true, max: 60 }, { k: 'first_name', label: 'Prénom', max: 60 }]} onClose={() => setEdit(false)}
      onSubmit={(v) => store.save('students', { uid: x.uid, last_name: v.last_name, first_name: v.first_name })} deleteLabel="Ce n'est pas un élève de la classe : retirer" onDelete={!graded && (() => store.remove('students', x.uid))} />}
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
      {c.l.map((e) => <div className="kv" key={e.uid}><span>{e.title}<br /><small className="mut">{frDate(e.held_on)}</small>{(e.g.history || []).map((h, i) => <small key={i} className="mut" style={{ display: 'block' }}>Avant : {h.absent ? 'Abs' : h.value === null ? 'vide' : mark(h.value)}, changée par {h.by} le {new Date(h.at).toLocaleDateString('fr-FR')}</small>)}</span><span>{e.g.absent ? 'Abs' : mark(e.g.value) + ' / ' + mark(e.max)}</span></div>)}
    </section>)}
  </>
}

export function StudentPath({ s, x, toast }) {
  return <Path history={x.class_history || []} reports={s.data.reports.filter((r) => r.student_uid === x.uid).map((r) => r.data)} toast={toast} />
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
