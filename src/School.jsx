// Espace école : direction (tout) et enseignants (leurs classes et leurs matières).
import { useEffect, useMemo, useRef, useState } from 'react'
import * as store from './store'
import * as pdf from './pdf'
import { average, mean, parseMark, parseStudents } from './calc'
import { Confirm, Empty, FormSheet, PdfButton, Photo, SLOTS, Seg, Terms, Tiles, avg20, dayLabel, frDate, isoDay, mark, placeFields, plural, shareText, slotName, termName, usePlaces } from './ui.jsx'
import { FeesPanel, FeesView, PaymentTable, PaymentsView, StudentFees, UnpaidView } from './Fees.jsx'
import { Icon } from './icons.jsx'
import { CardPreview } from './Cards.jsx'
import { Help } from './Help.jsx'
import { TimetableView } from './Timetable.jsx'
import { YearView } from './Year.jsx'
import { NoticeCard } from './Notice.jsx'
import { Panel, Pick, Table } from './Table.jsx'
import { ClassHome } from './ClassPage.jsx'
import { SignupForm } from './Signup.jsx'
import { Home, LevelView, StudentHome, StudentMarks, StudentReports } from './Browse.jsx'
import { ProgramView, Programs } from './Program.jsx'
import { Honors } from './Honors.jsx'
import { ParentsTab } from './ParentsTab.jsx'
import { LEVELS, levelOf } from './levels'
import { importStudents, parentFields, saveStudent, siblingsOf } from './parents'

const { find, studentName, subjectOf, className, studentsOf, save } = store

export default function SchoolSpace({ s, page, go, back, header, account, toast }) {
  const boss = store.isDirection()
  const censeur = store.isCenseur()
  const teaches = boss || !censeur || s.data.courses.length > 0 // un censeur peut aussi avoir des cours
  const school = store.current().school
  const toJustify = s.data.absences.filter((a) => a.parent_reason && !a.justified).length
  // Menu court : le quotidien ici, tout le reste dans « Administration ».
  const items = [
    { key: 'home', icon: 'home', label: 'Accueil' }, ...(censeur ? [{ key: 'codes', icon: 'key', label: 'Codes des classes' }] : []), { key: 'notices', icon: 'notices', label: 'Devoirs et messages' },
    ...(boss ? [{ key: 'admin', icon: 'settings', label: 'Administration', badge: toJustify }] : teaches ? [{ key: 'timetable', icon: 'timetable', label: 'Emploi du temps' }] : []),
  ]
  const course = page.course && find('courses', page.course)
  const evaluation = page.evaluation && find('evaluations', page.evaluation)
  const student = page.student && find('students', page.student)
  const p = { s, go, boss, school, toast }
  const ofStudent = (View) => (student ? <View {...p} x={student} /> : <Empty>Cet élève n'est plus dans l'école.</Empty>)
  const views = {
    home: ['Accueil', store.getState().account.name, () => <Home {...p} notes={<Notes {...p} toJustify={toJustify} />} setup={boss && <Setup {...p} />} />],
    level: [page.level, school.name, () => <LevelView {...p} level={page.level} />],
    class: [className(page.uid), plural(studentsOf(page.uid).length, 'élève'), () => <ClassHome {...p} uid={page.uid} />],
    signup: ['Inscrire un élève', className(page.cls), () => find('classes', page.cls) && <SignupForm school={school.id} cls={find('classes', page.cls)} onExit={back} />],
    student: [studentName(student), student && className(student.class_uid), () => ofStudent(StudentHome)],
    studentabs: ['Absences', studentName(student), () => <AbsenceTable rows={s.data.absences.filter((a) => a.student_uid === page.student)} boss={boss} hideName />],
    studentmarks: ['Notes', studentName(student), () => ofStudent(StudentMarks)],
    programs: ['Programme annuel', className(page.cls), () => <Programs {...p} cls={page.cls} />],
    program: [subjectOf(course), course && 'Programme · ' + className(course.class_uid), () => (course ? <ProgramView {...p} course={course} /> : <Empty>Cette matière n'est plus disponible.</Empty>)],
    account: ['Mon compte', null, () => account],
    help: ['Aide', 'Guide d\'utilisation', () => <Help role={boss ? 'direction' : censeur ? 'censeur' : 'teacher'} go={go} />],
    timetable: ['Emploi du temps', school.year, () => <TimetableView {...p} cls={page.cls} />],
    roll: ['Appel', 'Présences du jour', () => <Roll {...p} cls={page.cls} />],
    absences: ['Absences et retards', school.name, () => <Absences {...p} start={page.only} />],
    courses: ['Notes', 'Ouvrez une matière pour saisir les notes', () => <Courses {...p} start={page.cls} />],
    course: [subjectOf(course), course && className(course.class_uid), () => (course ? <CourseView {...p} course={course} /> : <Empty>Cette matière n'est plus disponible.</Empty>)],
    evaluation: [evaluation?.title, evaluation && subjectOf(find('courses', evaluation.course_uid)) + ' · sur ' + mark(evaluation.max), () => (evaluation ? <GradeEntry {...p} evaluation={evaluation} /> : <Empty>Cette évaluation a été supprimée.</Empty>)],
    ...((boss || censeur) && { codes: ['Codes des classes', page.cls ? className(page.cls) : school.name, () => <Codes {...p} cls={page.cls} />] }),
    ...(boss && { // l'administration de l'école ne regarde que la direction
      admin: ['Administration', school.name, () => <Admin {...p} toJustify={toJustify} />], dash: ['Tableau de bord', school.year, () => <Dashboard {...p} />],
      students: ['Élèves', school.name, () => <Students {...p} />], studentcfg: [studentName(student), 'Fiche de l\'élève', () => ofStudent(StudentView)],
      studentreports: ['Bulletins', studentName(student), () => ofStudent(StudentReports)],
      classes: ['Classes', school.name, () => <Classes {...p} />], classcfg: [className(page.uid), 'Réglages de la classe', () => <ClassView {...p} uid={page.uid} />],
      subjects: ['Matières', school.name, () => <Subjects {...p} />], staff: ['Personnel', school.name, () => <StaffView {...p} />],
      reports: ['Bulletins', school.year, () => <Reports {...p} cls={page.cls} />], honor: ['Tableau d\'honneur', school.year, () => <Honors {...p} cls={page.cls} />],
      fees: ['Frais de scolarité', school.year, () => <FeesView {...p} />], payments: ['Paiements', school.year, () => <PaymentsView {...p} />], unpaid: ['Impayés', school.year, () => <UnpaidView {...p} />],
      settings: ['Paramètres', school.name, () => <Settings {...p} />], year: ['Passage d\'année', 'De ' + school.year + ' à l\'année suivante', () => <YearView {...p} />],
    }),
    notices: ['Devoirs et messages', page.cls ? className(page.cls) : school.name, () => <Notices {...p} cls={page.cls} />],
  }
  const [title, sub, body] = views[page.view]
  return <>{header({ title, sub, items, badge: boss ? toJustify : 0 })}{page.view === 'account' ? body() : <main className="pad">{body()}</main>}</>
}

const Item = ({ icon, title, sub, onClick }) => (
  <button className="item" type="button" onClick={onClick}>{icon}<span className="grow"><b>{title}</b>{sub && <small>{sub}</small>}</span><span className="chev">›</span></button>
)

const Who = ({ x }) => <span className="who"><Photo hash={x.photo_hash} path={store.studentPhotoPath(x.uid)} name={studentName(x)} /><span>{studentName(x)}</span></span>
const Bad = ({ v }) => <span className={v !== null && v < 10 ? 'red' : ''}>{avg20(v)}</span>
const Add = ({ children, ...p }) => <button className="btn dark" type="button" {...p}>+ {children}</button>
const classOptions = (s, all) => [...(all ? [['', all]] : []), ...s.data.classes.map((c) => [c.uid, c.name])]

/** Nombre de notes saisies et moyenne d'une évaluation, ramenée sur 20. */
function evalStats(s) {
  const by = new Map()
  for (const g of s.data.grades) if (g.absent || g.value !== null) by.set(g.eval_uid, [...(by.get(g.eval_uid) || []), g])
  return (e) => {
    const l = by.get(e.uid) || []
    const m = mean(l.map((g) => g.value))
    return { count: l.length, avg: m === null || m === undefined ? null : m * 20 / e.max }
  }
}

// ------------------------------------------------------------------ administration

/** Ce que la direction doit voir en ouvrant l'application. */
function Notes({ go, boss, toJustify }) {
  const { daysLeft } = store.access()
  if (!boss) return null
  return <>
    {daysLeft <= 15 && <div className="found"><b>Il reste {plural(daysLeft, 'jour')} d'accès.</b> Pensez à renouveler l'abonnement de l'école.</div>}
    {toJustify > 0 && <div className="found"><b>{plural(toJustify, 'motif')} d'absence à vérifier.</b> Des parents ont écrit à l'école. <button type="button" className="rowlink" style={{ textDecoration: 'underline' }} onClick={() => go('absences', { only: 'ask' })}>Voir</button></div>}
  </>
}

/** Premières étapes d'une nouvelle école ; disparaît une fois tout rempli. */
function Setup({ s, go }) {
  const d = s.data
  const steps = [
    ['classes', 'Créer les classes', d.classes.length], ['subjects', 'Ajouter les matières', d.subjects.length], ['staff', 'Ajouter les enseignants', d.staff.length > 1],
    ['classes', 'Donner les matières à chaque classe', d.courses.length], ['students', 'Inscrire les élèves', d.students.length],
  ]
  if (steps.every((x) => x[2])) return null
  return <Panel title="Mettre l'école en route"><div className="list" style={{ margin: 0 }}>{steps.map(([view, label, ok], i) => <Item key={label} icon={<span className={'ico' + (ok ? ' ok' : '')}>{ok ? <Icon name="check" /> : i + 1}</span>} title={label} onClick={() => go(view)} />)}</div></Panel>
}

function Admin({ go, toJustify }) {
  const parts = [
    ['L\'école', [['students', 'students', 'Élèves'], ['classes', 'classes', 'Classes'], ['subjects', 'subjects', 'Matières'], ['staff', 'staff', 'Personnel'], ['codes', 'key', 'Codes'], ['timetable', 'timetable', 'Emploi du temps'], ['settings', 'settings', 'Paramètres']]],
    ['Résultats et suivi', [['reports', 'reports', 'Bulletins'], ['honor', 'honor', 'Tableau d\'honneur'], ['absences', 'absences', 'Absences', toJustify], ['courses', 'grades', 'Toutes les notes'], ['dash', 'home', 'Tableau de bord'], ['year', 'year', 'Passage d\'année']]],
    ['Finances', [['fees', 'fees', 'Frais'], ['payments', 'payments', 'Paiements'], ['unpaid', 'alert', 'Impayés']]],
  ]
  return parts.map(([title, l]) => <section key={title}><h2>{title}</h2><Tiles small label={title} items={l.map(([key, icon, name, badge]) => ({ key, icon, title: name, badge, onClick: () => go(key) }))} /></section>)
}

/** Codes de chaque classe : la direction les gère, le censeur les distribue. */
function Codes({ s, boss, school, toast, cls }) {
  const [renew, setRenew] = useState(null)
  const list = s.data.classes.filter((c) => !cls || c.uid === cls)
  if (!list.length) return <Empty>Aucune classe pour le moment.</Empty>
  return <>
    <p className="hint" style={{ marginTop: 0 }}>Le <b>code des notes</b> est demandé à un enseignant pour changer une note enregistrée depuis plus d'une heure. Les <b>codes des familles</b> ouvrent l'application aux parents et aux élèves.</p>
    <div className="codes">{list.map((c) => <section className="card" key={c.uid}>
      <div className="kv"><b>{c.name}</b>{c.grades_code ? <span className="code">{c.grades_code}</span> : <span className="mut">Arrive avec internet</span>}</div>
      <div className="actions" style={{ marginBottom: 0 }}>
        {c.grades_code && <button type="button" className="btn sm dark" onClick={() => shareText('Cartable241 – ' + school.name + '\nCode pour changer une note en ' + c.name + ' : ' + c.grades_code, toast)}>Partager le code des notes</button>}
        {studentsOf(c.uid).length > 0 && <PdfButton toast={toast} className="btn sm out" run={() => pdf.codes(school, studentsOf(c.uid), c.name)}>Codes des familles</PdfButton>}
        {boss && c.grades_code && <button type="button" className="btn sm out" onClick={() => setRenew(c)}>Changer</button>}
      </div>
    </section>)}</div>
    {renew && <Confirm title={'Changer le code des notes de ' + renew.name + ' ?'} submit="Changer" text="L'ancien code ne marchera plus. Il faudra distribuer le nouveau." onClose={() => setRenew(null)} onSubmit={async () => { await store.renewCodes('classes', renew.uid); toast('Nouveau code prêt.') }} />}
  </>
}

function Dashboard({ s, go, boss, school }) {
  const d = s.data
  const today = d.absences.filter((a) => a.day === isoDay())
  const stats = evalStats(s)
  const biggest = Math.max(1, ...d.classes.map((c) => studentsOf(c.uid).length))
  const evals = [...d.evaluations].sort((a, b) => b.held_on.localeCompare(a.held_on)).slice(0, 5)
  const notices = [...d.notices].sort((a, b) => b.sent_at - a.sent_at).slice(0, 3)
  return <>
    <div className="kpis">
      <button type="button" onClick={() => go('students')}><b>{d.students.length}</b><small>élèves inscrits</small></button>
      <button type="button" onClick={() => go(boss ? 'classes' : 'courses')}><b>{d.classes.length}</b><small>classes</small></button>
      {boss ? <button type="button" onClick={() => go('staff')}><b>{d.staff.filter((t) => t.role === 'teacher').length}</b><small>enseignants</small></button>
        : <button type="button" onClick={() => go('courses')}><b>{d.evaluations.length}</b><small>évaluations</small></button>}
      <button type="button" onClick={() => go('absences')}><b className={today.length ? 'red' : ''}>{today.length}</b><small>absents ou en retard aujourd'hui</small></button>
    </div>
    <div className="actions quick">
      <button className="btn dark" type="button" onClick={() => go('roll')}><Icon name="roll" />Faire l'appel</button>
      <button className="btn out" type="button" onClick={() => go('courses')}><Icon name="grades" />Saisir des notes</button>
      {boss && <button className="btn out" type="button" onClick={() => go('reports')}><Icon name="reports" />Préparer les bulletins</button>}
      <button className="btn out" type="button" onClick={() => go('notices')}><Icon name="notices" />{boss ? 'Écrire un message' : 'Donner un devoir'}</button>
    </div>
    <div className="cols">
      <div className="stackv">
        <Panel title="Absents et retards du jour" link="Tout voir" onLink={() => go('absences')}>
          {today.length === 0 ? <Empty>Personne n'est signalé aujourd'hui.</Empty> : <div className="tablewrap"><table><tbody>{today.slice(0, 8).map((a) => <tr key={a.uid}><td><b>{studentName(find('students', a.student_uid))}</b><small>{className(a.class_uid)} · {slotName(a.slot)}</small></td><td className="n"><Kind a={a} /></td></tr>)}</tbody></table></div>}
        </Panel>
        <Panel title="Dernières évaluations" link="Toutes les notes" onLink={() => go('courses')}>
          {evals.length === 0 ? <Empty>Aucune évaluation pour le moment.</Empty> : <div className="tablewrap"><table><tbody>{evals.map((e) => { const c = find('courses', e.course_uid); return <tr key={e.uid}><td><button type="button" className="rowlink" onClick={() => go('evaluation', { evaluation: e.uid })}>{e.title}</button><small>{subjectOf(c)} · {className(c?.class_uid)} · {frDate(e.held_on)}</small></td><td className="n"><b><Bad v={stats(e).avg} /></b><small>moyenne</small></td></tr> })}</tbody></table></div>}
        </Panel>
      </div>
      <div className="stackv">
        <Panel title="Effectif par classe" link={boss ? 'Gérer les classes' : null} onLink={() => go('classes')}>
          {d.classes.length === 0 ? <Empty>Aucune classe pour le moment.</Empty> : <div className="tablewrap"><table><tbody>{d.classes.slice(0, 12).map((c) => { const n = studentsOf(c.uid).length; return <tr key={c.uid}><td>{boss ? <button type="button" className="rowlink" onClick={() => go('class', { uid: c.uid })}>{c.name}</button> : <b>{c.name}</b>}</td><td style={{ width: '50%' }}><span className="meter"><i style={{ width: n / biggest * 100 + '%' }} /></span></td><td className="n">{plural(n, 'élève')}</td></tr> })}</tbody></table></div>}
        </Panel>
        {boss && <FeesPanel s={s} school={school} go={go} />}
        <Panel title="Derniers messages" link="Tout voir" onLink={() => go('notices')}>
          {notices.length === 0 ? <Empty>Aucun message.</Empty> : notices.map((n) => <div className="kv" key={n.uid}><span>{n.title}</span><small className="mut">{new Date(n.sent_at).toLocaleDateString('fr-FR')}</small></div>)}
        </Panel>
        {boss && <Panel title="Année scolaire"><div className="kv"><span>Année</span><b>{school.year}</b></div><div className="kv"><span>Découpage</span><b>{school.terms === 2 ? '2 semestres' : '3 trimestres'}</b></div></Panel>}
      </div>
    </div>
  </>
}

// ------------------------------------------------------------------ organisation (direction)

const studentCols = (s, boss, withClass) => [
  { label: 'Élève', cell: (x) => <Who x={x} />, sort: studentName },
  { label: 'Matricule', cell: (x) => x.matricule || '—', sort: (x) => x.matricule },
  ...(withClass ? [{ label: 'Classe', cell: (x) => className(x.class_uid), sort: (x) => className(x.class_uid) }] : []),
  { label: 'Sexe', opt: true, cell: (x) => ({ F: 'Fille', M: 'Garçon' }[x.sex] || '—'), sort: (x) => x.sex },
  { label: 'Naissance', opt: true, cell: (x) => (x.birth_date ? frDate(x.birth_date) : '—'), sort: (x) => x.birth_date },
  ...(boss ? [{ label: 'Famille', cell: (x) => <span className={'pill ' + (x.parents ? 'ok' : '')}>{x.parents ? plural(x.parents, 'parent connecté', 'parents connectés') : 'Pas connectée'}</span>, sort: (x) => x.parents || 0 }] : []),
]
const studentText = (x) => [x.last_name, x.first_name, x.last_name, x.matricule, className(x.class_uid), x.parent_name, x.parent_phone].join(' ')

function Students({ s, go, boss }) {
  const [cls, setCls] = useState('')
  const [add, setAdd] = useState(false)
  const lost = s.data.students.some((x) => !find('classes', x.class_uid))
  const rows = s.data.students.filter((x) => !cls || (cls === 'none' ? !find('classes', x.class_uid) : x.class_uid === cls))
  const ready = s.data.classes.length > 0
  return <>
    {boss && !ready && <div className="found" style={{ marginTop: 0 }}>Créez d'abord une classe pour pouvoir inscrire des élèves. <button type="button" className="rowlink" style={{ textDecoration: 'underline' }} onClick={() => go('classes')}>Créer une classe</button></div>}
    <Table label="Élèves" rows={rows} cols={studentCols(s, boss, true)} search={studentText} placeholder="Nom, matricule ou classe" unit={['élève']} onOpen={(x) => go('studentcfg', { student: x.uid })}
      tools={<Pick label="Classe" value={cls} onChange={setCls} options={[...classOptions(s, 'Toutes les classes'), ...(lost ? [['none', 'Sans classe']] : [])]} />}
      action={boss && <Add disabled={!ready} onClick={() => setAdd(true)}>Nouvel élève</Add>} empty="Aucun élève inscrit." />
    {add && <FormSheet title="Nouvel élève" initial={{ class_uid: find('classes', cls) ? cls : '' }} submit="Inscrire" onClose={() => setAdd(false)} onSubmit={(v) => saveStudent({ ...v, uid: store.newUid('e') })}
      fields={[...STUDENT_FIELDS, { k: 'class_uid', label: 'Classe', options: classOptions(s), empty: 'Choisir…', required: true }, ...parentFields()]} />}
  </>
}

function Classes({ s, go }) {
  const [add, setAdd] = useState(false)
  const rows = s.data.classes.map((c) => { const l = studentsOf(c.uid); return { ...c, n: l.length, f: l.filter((x) => x.sex === 'F').length, m: l.filter((x) => x.sex === 'M').length, k: s.data.courses.filter((x) => x.class_uid === c.uid).length } })
  return <>
    <Table label="Classes" rows={rows} search={(c) => c.name} placeholder="Rechercher une classe" unit={['classe']} onOpen={(c) => go('classcfg', { uid: c.uid })} empty="Aucune classe. Commencez par la première : 6e A, CM2…"
      action={<Add onClick={() => setAdd(true)}>Nouvelle classe</Add>}
      cols={[{ label: 'Classe', cell: (c) => c.name, sort: (c) => c.name }, { label: 'Effectif', num: true, cell: (c) => c.n, sort: (c) => c.n }, { label: 'Filles', num: true, opt: true, cell: (c) => c.f, sort: (c) => c.f },
        { label: 'Garçons', num: true, opt: true, cell: (c) => c.m, sort: (c) => c.m }, { label: 'Matières', num: true, cell: (c) => c.k, sort: (c) => c.k }]} />
    {add && <FormSheet title="Nouvelle classe" fields={CLASS_FIELDS} submit="Créer" onClose={() => setAdd(false)}
      onSubmit={(v) => save('classes', { uid: store.newUid('k'), name: v.name, level: v.level || null, position: Math.max(0, ...s.data.classes.map((c) => c.position)) + 1 })} />}
  </>
}

const CLASS_FIELDS = [{ k: 'name', label: 'Nom de la classe', required: true, max: 40, placeholder: 'Ex : 4e C' }, { k: 'level', label: 'Niveau', empty: (v) => (v.name ? 'Trouvé d\'après le nom : ' + levelOf({ name: v.name }) : 'Trouvé d\'après le nom'), options: LEVELS.map((l) => [l, l]) }]

const STUDENT_FIELDS = [
  { k: 'last_name', label: 'Nom', required: true, max: 60 }, { k: 'first_name', label: 'Prénom', max: 60 },
  { k: 'sex', label: 'Sexe', options: [['F', 'Fille'], ['M', 'Garçon']], empty: 'Non précisé' },
  { k: 'birth_date', label: 'Date de naissance', type: 'date' }, { k: 'birth_place', label: 'Lieu de naissance', max: 60 }, { k: 'matricule', label: 'Matricule', max: 30 },
]

function ClassView({ s, go, uid, toast, school }) {
  const [tab, setTab] = useState('students')
  const [modal, setModal] = useState(null)
  const close = () => setModal(null)
  const list = studentsOf(uid)
  const courses = s.data.courses.filter((c) => c.class_uid === uid)
  const cls = find('classes', uid)
  if (!cls) return <Empty>Cette classe a été supprimée.</Empty>
  const free = s.data.subjects.filter((m) => !courses.some((c) => c.subject_uid === m.uid) || m.uid === modal?.course?.subject_uid)
  return <>
    <Seg label="Classe" value={tab} onChange={setTab} options={[['students', 'Élèves'], ['parents', 'Parents'], ['courses', 'Matières'], ['docs', 'Documents']]} />
    {tab === 'students' && <>
      <Table label="Élèves de la classe" rows={list} cols={studentCols(s, true, false)} search={studentText} placeholder="Nom ou matricule" unit={['élève']} onOpen={(x) => go('studentcfg', { student: x.uid })} empty="Aucun élève dans cette classe."
        action={<><button className="btn out" type="button" onClick={() => setModal('paste')}>Coller une liste</button><Add onClick={() => setModal('add')}>Élève</Add></>} />
      <button className="linkbtn" type="button" onClick={() => setModal('rename')}>Modifier la classe</button>
    </>}
    {tab === 'parents' && <ParentsTab uid={uid} go={go} school={school} toast={toast} />}
    {tab === 'courses' && (s.data.subjects.length === 0 ? <><Empty>Ajoutez d'abord les matières de l'école.</Empty><button className="btn wide" type="button" onClick={() => go('subjects')}>Ajouter les matières</button></>
      : <Table label="Matières de la classe" rows={courses} onOpen={(c) => setModal({ course: c })} unit={['matière']} empty="Aucune matière dans cette classe." action={<Add onClick={() => setModal({ course: {} })}>Matière dans cette classe</Add>}
        cols={[{ label: 'Matière', cell: subjectOf, sort: subjectOf }, { label: 'Enseignant', cell: (c) => find('staff', c.staff_uid)?.name || 'Sans enseignant', sort: (c) => find('staff', c.staff_uid)?.name }, { label: 'Coefficient', num: true, cell: (c) => mark(c.coef), sort: (c) => c.coef }]} />)}
    {tab === 'docs' && (list.length === 0 ? <Empty>Inscrivez d'abord des élèves.</Empty> : <>
      <button type="button" className="btn wide dark" onClick={() => setModal('cards')}>Cartes scolaires</button><p className="hint">Une carte par élève, avec sa photo et un QR code, à découper.</p>
      <PdfButton toast={toast} className="btn wide out" run={() => pdf.codes(school, list, cls.name)}>Codes des familles</PdfButton><p className="hint">Un coupon par élève, à remettre aux parents en main propre.</p>
      <PdfButton toast={toast} className="btn wide out" run={() => pdf.classList(school, list, cls.name)}>Liste de la classe</PdfButton>
    </>)}

    {modal === 'cards' && <CardPreview people={list.map((x) => pdf.cardOf(school, x, cls.name))} name={'Cartes ' + cls.name} toast={toast} onClose={close} />}
    {modal === 'add' && <FormSheet title="Nouvel élève" fields={[...STUDENT_FIELDS, ...parentFields()]} submit="Inscrire" onClose={close} onSubmit={(v) => saveStudent({ ...v, uid: store.newUid('e'), class_uid: uid })} />}
    {modal === 'paste' && <FormSheet title="Coller une liste" submit="Inscrire" onClose={close} text="Un élève par ligne, copié depuis Excel ou séparé par des points-virgules : Nom ; Prénom ; Sexe (F ou M) ; Naissance ; Matricule ; Téléphone du parent ; Nom du parent. Seul le nom est obligatoire. Le même numéro relie les frères et sœurs."
      fields={[{ k: 'list', label: 'Élèves', type: 'area', required: true, placeholder: 'Mba ; Aïcha ; F ; 12/03/2014 ; 26-001 ; 077 12 34 56 ; Mme Mba' }]}
      onSubmit={async (v) => {
        const rows = parseStudents(v.list)
        if (!rows.length) throw new Error('Aucun nom trouvé dans cette liste.')
        const { added, completed } = await importStudents(rows, uid)
        if (!added && !completed) throw new Error('Ces élèves sont déjà dans la classe.')
        const skipped = rows.length - added - completed
        toast([added && plural(added, 'élève inscrit', 'élèves inscrits'), completed && plural(completed, 'parent ajouté', 'parents ajoutés'), skipped && skipped + ' déjà présent(s)'].filter(Boolean).join(', ') + '.')
      }} />}
    {modal === 'rename' && <FormSheet title="Modifier la classe" initial={{ name: cls.name, level: cls.level }} fields={CLASS_FIELDS} onClose={close} onSubmit={(v) => save('classes', { uid, name: v.name, level: v.level || null })}
      onDelete={async () => { if (list.length || courses.length || s.data.fees.some((f) => f.class_uid === uid)) throw new Error('Retirez d\'abord ses élèves, ses matières et ses frais.'); await store.remove('classes', uid) }} />}
    {modal?.course && <FormSheet title={modal.course.uid ? subjectOf(modal.course) : 'Ajouter une matière'} initial={{ coef: '1', ...modal.course, ...(modal.course.uid && { coef: String(modal.course.coef) }) }} onClose={close}
      fields={[...(modal.course.uid ? [] : [{ k: 'subject_uid', label: 'Matière', options: free.map((m) => [m.uid, m.name]), empty: 'Choisir…', required: true }]),
        { k: 'staff_uid', label: 'Enseignant', options: s.data.staff.map((t) => [t.uid, t.name]), empty: 'Pas encore' }, { k: 'coef', label: 'Coefficient', inputMode: 'decimal', required: true }]}
      onSubmit={(v) => { const coef = parseMark(v.coef); if (!(coef >= 0.5 && coef <= 20)) throw new Error('Le coefficient va de 0,5 à 20.'); return save('courses', { uid: modal.course.uid || store.newUid('c'), class_uid: uid, subject_uid: v.subject_uid, staff_uid: v.staff_uid, coef }) }}
      onDelete={modal.course.uid && (async () => { if (s.data.evaluations.some((e) => e.course_uid === modal.course.uid)) throw new Error('Cette matière a déjà des notes : elle ne peut pas être retirée.'); await store.remove('courses', modal.course.uid) })} />}
  </>
}

function StudentView({ s, x, go, boss, school, toast }) {
  const family = siblingsOf(x)
  const [modal, setModal] = useState(null)
  const [busy, setBusy] = useState(false)
  const close = () => setModal(null)
  const abs = s.data.absences.filter((a) => a.student_uid === x.uid)
  const reports = s.data.reports.filter((r) => r.student_uid === x.uid).sort((a, b) => (a.data.year + a.term).localeCompare(b.data.year + b.term))
  async function pick(e) {
    const file = e.target.files[0]
    e.target.value = ''
    if (!file) return
    setBusy(true)
    try { await store.uploadPhoto(x.uid, file); toast('Photo enregistrée.') } catch (err) { toast(err.message) } finally { setBusy(false) }
  }
  return <>
    <div className="cols">
      <Panel title="Identité" link={boss ? 'Modifier' : null} onLink={() => setModal('edit')}>
        <div className="who" style={{ marginBottom: 8 }}><Photo big hash={x.photo_hash} path={store.studentPhotoPath(x.uid)} name={studentName(x)} />
          {boss && <label className="btn sm out">{busy ? 'Envoi…' : 'Choisir une photo'}<input type="file" accept="image/*" hidden disabled={busy} onChange={pick} /></label>}</div>
        {[['Nom', x.last_name], ['Prénom', x.first_name], ['Classe', className(x.class_uid)], ['Matricule', x.matricule], ['Sexe', { F: 'Fille', M: 'Garçon' }[x.sex]], ['Date de naissance', x.birth_date && frDate(x.birth_date)], ['Lieu de naissance', x.birth_place]].map(([k, v]) => <div className="kv" key={k}><span>{k}</span><b>{v || '—'}</b></div>)}
        {boss && <>
          <div className="kv"><span>Parent</span><b>{x.parent_name || '—'}</b></div>
          <div className="kv"><span>Téléphone du parent</span><b>{x.parent_phone || '—'}</b></div>
          {family.map((y) => <div className="kv" key={y.uid}><span>Frère ou sœur</span><button type="button" className="rowlink" onClick={() => go('studentcfg', { student: y.uid })}>{studentName(y)} · {className(y.class_uid)}</button></div>)}
          <div className="actions" style={{ marginBottom: 0 }}>{x.parent_phone ? <button type="button" className="btn sm out" onClick={() => setModal('sibling')}>Inscrire un frère ou une sœur</button> : <button type="button" className="btn sm dark" onClick={() => setModal('edit')}>Ajouter le parent</button>}</div>
        </>}
      </Panel>
      {boss && <div className="stackv">
        <Panel title="Accès de la famille">
          {x.parent_code ? <>
            <div className="kv"><span>Code parent<br /><small className="mut">{x.parents ? plural(x.parents, 'parent connecté', 'parents connectés') : 'Personne encore'}</small></span><b className="code">{x.parent_code}</b></div>
            <div className="kv"><span>Code élève<br /><small className="mut">{x.has_account ? 'Élève connecté' : 'Pas encore utilisé'}</small></span><b className="code">{x.student_code}</b></div>
            {family.length > 0 && <p className="hint">Le code parent ouvre aussi {family.map((y) => studentName(y) + ' (' + className(y.class_uid) + ')').join(', ')}.</p>}
            <div className="actions" style={{ marginBottom: 0 }}><button className="btn sm dark" type="button" onClick={() => shareText('Cartable241 – ' + school.name + '\nSuivez la scolarité de ' + studentName(x) + ' : installez Cartable241, choisissez « Je suis parent » et entrez le code ' + x.parent_code, toast)}>Partager le code parent</button><button className="btn sm out" type="button" onClick={() => setModal('codes')}>Changer les codes</button></div>
          </> : <p className="hint">Les codes arrivent dès que l'élève est synchronisé (il faut internet).</p>}
        </Panel>
        <StudentFees s={s} school={school} x={x} toast={toast} />
        <Panel title="Documents"><div className="actions" style={{ margin: 0 }}>
          <button type="button" className="btn sm out" onClick={() => setModal('card')}>Carte scolaire</button>
          {reports.map((r) => <PdfButton key={r.uid} toast={toast} className="btn sm out" run={() => pdf.reports([r.data])}>Bulletin du {termName(r.term, r.data.terms)}{r.data.year !== school.year && ' ' + r.data.year}</PdfButton>)}
        </div></Panel>
      </div>}
    </div>
    {boss && <><h2>Paiements</h2><PaymentTable s={s} school={school} toast={toast} hideName rows={s.data.payments.filter((p) => p.student_uid === x.uid)} /></>}
    <h2>Absences et retards</h2>
    <AbsenceTable rows={abs} boss={boss} hideName />
    {modal === 'card' && <CardPreview people={[pdf.cardOf(school, x, className(x.class_uid))]} name={'Carte ' + studentName(x)} toast={toast} onClose={close} />}
    {modal === 'edit' && <FormSheet title="Modifier l'élève" initial={{ ...x, parent_for: 'all' }} fields={[...STUDENT_FIELDS, { k: 'class_uid', label: 'Classe', options: s.data.classes.map((c) => [c.uid, c.name]), empty: 'Sans classe' }, ...parentFields(x)]} onClose={close} onSubmit={(v) => saveStudent(v, x)}
      deleteLabel="Retirer cet élève et effacer ses données" onDelete={() => store.remove('students', x.uid)} />}
    {modal === 'sibling' && <FormSheet title="Inscrire un frère ou une sœur" initial={{ last_name: x.last_name, parent_name: x.parent_name, parent_phone: x.parent_phone }} submit="Inscrire" onClose={close}
      fields={[...STUDENT_FIELDS, { k: 'class_uid', label: 'Classe', options: classOptions(s), empty: 'Choisir…', required: true }, ...parentFields()]}
      onSubmit={async (v) => { await saveStudent({ ...v, uid: store.newUid('e') }); toast('Élève inscrit. Le même code parent l\'ouvre aussi.') }} />}
    {modal === 'codes' && <Confirm title="Changer les codes ?" danger submit="Changer" text={'Les parents et l\'élève déjà connectés perdront l\'accès. Il faudra leur remettre les nouveaux codes.' + (family.length ? ' Le code parent change aussi pour ' + family.map(studentName).join(', ') + '.' : '')} onClose={close} onSubmit={async () => { await store.renewCodes('students', x.uid); toast('Nouveaux codes prêts.') }} />}
  </>
}

const COMMON = ['Français', 'Mathématiques', 'Anglais', 'Histoire-Géographie', 'Sciences de la vie et de la Terre', 'Physique-Chimie', 'Éducation civique', 'Éducation physique et sportive', 'Espagnol', 'Philosophie']

function Subjects({ s }) {
  const [modal, setModal] = useState(null)
  const list = s.data.subjects
  const rows = list.map((m) => { const c = s.data.courses.filter((x) => x.subject_uid === m.uid); return { ...m, classes: c.map((x) => className(x.class_uid)), staff: [...new Set(c.map((x) => find('staff', x.staff_uid)?.name).filter(Boolean))] } })
  return <>
    <Table label="Matières" rows={rows} search={(m) => m.name + ' ' + m.staff.join(' ')} placeholder="Matière ou enseignant" unit={['matière']} onOpen={(m) => setModal(find('subjects', m.uid))} empty="Aucune matière pour le moment."
      action={<Add onClick={() => setModal({})}>Nouvelle matière</Add>}
      cols={[{ label: 'Matière', cell: (m) => m.name, sort: (m) => m.name }, { label: 'Classes', cell: (m) => m.classes.join(', ') || '—', sort: (m) => m.classes.length }, { label: 'Enseignants', cell: (m) => m.staff.join(', ') || '—', sort: (m) => m.staff[0] }]} />
    {list.length === 0 && <><button className="btn wide" type="button" onClick={() => save('subjects', COMMON.map((name, i) => ({ uid: store.newUid('m') + i, name, position: i + 1 })))}>Ajouter les matières courantes</button><p className="hint">{COMMON.join(', ')}. Vous pourrez en retirer.</p></>}
    {modal && <FormSheet title={modal.uid ? 'Modifier la matière' : 'Nouvelle matière'} initial={modal} fields={[{ k: 'name', label: 'Nom', required: true, max: 60 }]} onClose={() => setModal(null)}
      onSubmit={(v) => save('subjects', { uid: modal.uid || store.newUid('m'), name: v.name, position: modal.position ?? list.length + 1 })}
      onDelete={modal.uid && (async () => { if (s.data.courses.some((c) => c.subject_uid === modal.uid)) throw new Error('Cette matière est enseignée dans une classe : retirez-la d\'abord de la classe.'); await store.remove('subjects', modal.uid) })} />}
  </>
}

function StaffView({ s, school, toast }) {
  const [modal, setModal] = useState(null)
  const [renew, setRenew] = useState(null)
  const fields = [{ k: 'name', label: 'Nom', required: true, max: 60, placeholder: 'Ex : M. Nguema' }, { k: 'phone', label: 'Téléphone', type: 'tel', max: 30 }]
  const role = { k: 'role', label: 'Rôle', options: [['teacher', 'Enseignant : ses classes seulement'], ['censeur', 'Censeur : distribue les codes'], ['direction', 'Direction : accès à tout']] }
  return <>
    <Table label="Personnel" rows={s.data.staff} search={(t) => t.name + ' ' + (t.phone || '')} placeholder="Nom ou téléphone" unit={['personne']} onOpen={setModal}
      action={<Add onClick={() => setModal({ role: 'teacher' })}>Ajouter une personne</Add>}
      cols={[{ label: 'Nom', cell: (t) => t.name, sort: (t) => t.name }, { label: 'Rôle', cell: (t) => ({ direction: 'Direction', censeur: 'Censeur' }[t.role] || 'Enseignant'), sort: (t) => t.role }, { label: 'Téléphone', cell: (t) => t.phone || '—', sort: (t) => t.phone },
        { label: 'Matières', num: true, cell: (t) => s.data.courses.filter((c) => c.staff_uid === t.uid).length, sort: (t) => s.data.courses.filter((c) => c.staff_uid === t.uid).length },
        { label: 'Accès', cell: (t) => (t.invite_code ? <span className="code">{t.invite_code}</span> : <span className={'pill ' + (t.joined ? 'ok' : 'wait')}>{t.joined ? 'Connecté' : 'À synchroniser'}</span>) },
        { label: 'Actions', act: true, cell: (t) => (t.invite_code ? <button className="btn sm dark" type="button" onClick={() => shareText('Cartable241 – ' + school.name + '\nBonjour ' + t.name + ', installez Cartable241, choisissez « Je suis enseignant ou censeur » et entrez le code ' + t.invite_code, toast)}>Partager le code</button>
          : t.uid !== 'owner' && t.joined && <button className="btn sm out" type="button" onClick={() => setRenew(t)}>Couper l'accès</button>) }]} />
    <p className="hint">Chaque personne reçoit un code pour créer son compte. Le code ne sert qu'une fois.</p>
    {modal && <FormSheet title={modal.uid ? 'Modifier' : 'Ajouter une personne'} initial={modal} fields={modal.uid === 'owner' ? fields : [...fields, role]} onClose={() => setModal(null)} onSubmit={(v) => save('staff', { ...v, uid: modal.uid || store.newUid('t') })}
      deleteLabel="Retirer de l'école" onDelete={modal.uid && modal.uid !== 'owner' && (async () => { await store.save('courses', s.data.courses.filter((c) => c.staff_uid === modal.uid).map((c) => ({ ...c, staff_uid: null }))); await store.remove('staff', modal.uid) })} />}
    {renew && <Confirm title={'Couper l\'accès de ' + renew.name + ' ?'} danger submit="Couper l'accès" text="Son téléphone ne verra plus l'école. Un nouveau code sera créé si vous voulez lui rendre l'accès." onClose={() => setRenew(null)} onSubmit={() => store.renewCodes('staff', renew.uid)} />}
  </>
}

function Settings({ school, toast }) {
  const [edit, setEdit] = useState(false)
  const places = usePlaces()
  const starts = school.termStarts || []
  return <>
    <div className="cols">
      <Panel title="Établissement" link="Modifier" onLink={() => setEdit(true)}>
        {[['Nom', school.name], ['Province', school.province], ['Ville', school.city], ['Téléphone', school.phone], ['Chef d\'établissement', school.head], ['Année scolaire', school.year], ['Découpage', school.terms === 2 ? '2 semestres' : '3 trimestres'], ...starts.map((d, i) => ['Début du ' + termName(i + 2, school.terms), frDate(d)])].map(([k, v]) => <div className="kv" key={k}><span>{k}</span><b>{v || '—'}</b></div>)}
      </Panel>
      <Panel title="Abonnement"><div className="kv"><span>Accès jusqu'au</span><b>{new Date(school.endsAt).toLocaleDateString('fr-FR')}</b></div><div className="kv"><span>Formule</span><b>{school.status === 'essai' ? 'Essai gratuit' : 'Abonnement'}</b></div></Panel>
    </div>
    {edit && <FormSheet title="Informations de l'établissement" text="Ces informations apparaissent sur les bulletins et les cartes. Les dates servent à compter les absences de chaque période." initial={{ ...school, province_id: school.provinceId, city_id: school.cityId, terms: String(school.terms), t2: starts[0], t3: starts[1] }} onClose={() => setEdit(false)}
      fields={[{ k: 'name', label: 'Nom', required: true, max: 80 }, ...placeFields(places, !!school.cityId), { k: 'phone', label: 'Téléphone', type: 'tel', max: 30 }, { k: 'head', label: 'Chef d\'établissement', max: 60 }, { k: 'year', label: 'Année scolaire', required: true, max: 9 }, { k: 'terms', label: 'Découpage de l\'année', options: [['3', '3 trimestres'], ['2', '2 semestres']] },
        { k: 't2', label: 'Début de la 2e période', type: 'date', required: true }, { k: 't3', label: 'Début de la 3e période', type: 'date', required: true, show: (v) => v.terms === '3' }]}
      onSubmit={async (v) => { await store.saveSchool({ name: v.name, city: v.city, city_id: v.city_id || null, phone: v.phone, head: v.head, year: v.year, terms: Number(v.terms), term_starts: v.terms === '3' ? [v.t2, v.t3] : [v.t2] }); toast('Paramètres enregistrés.') }} />}
  </>
}

// ------------------------------------------------------------------ appel et absences

function Roll({ s, school, cls }) {
  const classes = s.data.classes
  const [classUid, setClassUid] = useState(cls || classes[0]?.uid || '')
  const [day, setDay] = useState(isoDay())
  const [slot, setSlot] = useState(new Date().getHours() < 13 ? 'M' : 'A')
  const list = studentsOf(classUid)
  const byUid = new Map(s.data.absences.map((a) => [a.uid, a]))
  if (!classes.length) return <Empty>Aucune classe pour le moment.</Empty>
  const states = list.map((x) => byUid.get(store.absenceUid(day, slot, x.uid))?.kind || null)
  const set = (x, kind) => {
    const uid = store.absenceUid(day, slot, x.uid)
    if (!kind) return byUid.has(uid) && store.remove('absences', uid)
    return save('absences', { uid, student_uid: x.uid, class_uid: classUid, day, slot, kind })
  }
  return <>
    <div className="bar">
      <Pick label="Classe" value={classUid} onChange={setClassUid} options={classOptions(s)} />
      <input className="field pick" type="date" aria-label="Jour" min={store.yearStart(school.year)} max={isoDay()} value={day} onChange={(e) => e.target.value >= store.yearStart(school.year) && e.target.value <= isoDay() && setDay(e.target.value)} />
      <Pick label="Moment" value={slot} onChange={setSlot} options={SLOTS} />
    </div>
    <p className="hint"><b className="good">P</b> présent, <b className="red">A</b> absent, <b>R</b> en retard. Enregistré tout de suite, même sans internet.</p>
    <div className="kpis three slim"><div><b>{states.filter((x) => x !== 'absence').length}</b><small>présents</small></div><div><b>{states.filter((x) => x === 'absence').length}</b><small>absents</small></div><div><b>{states.filter((x) => x === 'retard').length}</b><small>en retard</small></div></div>
    {list.length === 0 && <Empty>Aucun élève dans cette classe.</Empty>}
    {list.length > 0 && <div className="list slim">{list.map((x, i) => (
      <div className="item" key={x.uid}><Photo hash={x.photo_hash} path={store.studentPhotoPath(x.uid)} name={studentName(x)} /><span className="grow"><b>{studentName(x)}</b></span>
        <div className="roll" role="group" aria-label={studentName(x)}>{[['P', null, 'présent'], ['A', 'absence', 'absent'], ['R', 'retard', 'en retard']].map(([l, kind, name]) => <button key={l} type="button" className={l + (states[i] === kind ? ' on' : '')} aria-pressed={states[i] === kind} aria-label={name} title={name} onClick={() => set(x, kind)}>{l}</button>)}</div>
      </div>
    ))}</div>}
  </>
}

const Kind = ({ a }) => <span className={'pill ' + (a.kind === 'retard' ? 'wait' : 'no')}>{a.kind === 'retard' ? 'Retard' : 'Absence'}</span>

function AbsenceTable({ rows, boss, hideName, tools }) {
  const [modal, setModal] = useState(null)
  const name = (a) => studentName(find('students', a.student_uid))
  return <>
    <Table label="Absences et retards" rows={rows} tools={tools} search={hideName ? null : (a) => name(a) + ' ' + className(a.class_uid)} placeholder="Nom de l'élève" unit={['signalement']} empty="Aucune absence ni retard."
      cols={[...(hideName ? [] : [{ label: 'Élève', cell: (a) => <b>{name(a)}</b>, sort: name }, { label: 'Classe', cell: (a) => className(a.class_uid), sort: (a) => className(a.class_uid) }]),
        { label: 'Date', cell: (a) => dayLabel(a.day), sort: (a) => a.day }, { label: 'Moment', cell: (a) => slotName(a.slot) }, { label: 'Type', cell: (a) => <Kind a={a} />, sort: (a) => a.kind },
        { label: 'Motif', cell: (a) => (a.reason || a.parent_reason ? <span>{a.reason}{a.parent_reason && <small>Parent : « {a.parent_reason} »</small>}</span> : '—') },
        { label: 'Statut', cell: (a) => <span className={'pill ' + (a.justified ? 'ok' : a.parent_reason ? 'wait' : 'no')}>{a.justified ? 'Justifié' : a.parent_reason ? 'À vérifier' : 'Non justifié'}</span>, sort: (a) => (a.justified ? 1 : 0) },
        ...(boss ? [{ label: 'Actions', act: true, cell: (a) => <button className="btn sm out" type="button" onClick={() => (a.justified ? save('absences', { uid: a.uid, justified: false }) : setModal(a))}>{a.justified ? 'Annuler la justification' : 'Justifier'}</button> }] : [])]} />
    {modal && <FormSheet title="Justifier" initial={{ reason: modal.reason || modal.parent_reason }} fields={[{ k: 'reason', label: 'Motif', max: 200, placeholder: 'Ex : certificat médical' }]} submit="Justifier" onClose={() => setModal(null)} onSubmit={(v) => save('absences', { uid: modal.uid, justified: true, reason: v.reason || null })} />}
  </>
}

function Absences({ s, boss, start = 'all' }) {
  const [only, setOnly] = useState(start)
  const [cls, setCls] = useState('')
  const rows = s.data.absences.filter((a) => (!cls || a.class_uid === cls) && (only === 'all' || (!a.justified && (only === 'open' || a.parent_reason))))
  return <AbsenceTable rows={rows} boss={boss} tools={<><Pick label="Classe" value={cls} onChange={setCls} options={classOptions(s, 'Toutes les classes')} />
    <Pick label="Statut" value={only} onChange={setOnly} options={[['all', 'Tous les statuts'], ['open', 'Non justifiées'], ['ask', 'Motif à vérifier']]} /></>} />
}

// ------------------------------------------------------------------ notes

function Courses({ s, go, boss, start = '' }) {
  const [cls, setCls] = useState(start)
  const count = (c) => s.data.evaluations.filter((e) => e.course_uid === c.uid).length
  const teacher = (c) => find('staff', c.staff_uid)?.name
  return <Table label="Matières à noter" rows={s.data.courses.filter((c) => !cls || c.class_uid === cls)} unit={['matière']} onOpen={(c) => go('course', { course: c.uid })}
    search={(c) => [subjectOf(c), className(c.class_uid), teacher(c)].join(' ')} placeholder="Matière, classe ou enseignant" empty="Aucune matière attribuée pour le moment."
    tools={<Pick label="Classe" value={cls} onChange={setCls} options={classOptions(s, 'Toutes les classes')} />}
    cols={[{ label: 'Matière', cell: subjectOf, sort: subjectOf }, { label: 'Classe', cell: (c) => className(c.class_uid), sort: (c) => className(c.class_uid) }, ...(boss ? [{ label: 'Enseignant', cell: (c) => teacher(c) || 'Sans enseignant', sort: teacher }] : []),
      { label: 'Coefficient', num: true, opt: true, cell: (c) => mark(c.coef), sort: (c) => c.coef }, { label: 'Évaluations', num: true, cell: count, sort: count }]} />
}

/** Dernière période où il y a des notes : celle qu'on veut presque toujours ouvrir. */
const lastTerm = (evals) => evals.reduce((t, e) => Math.max(t, e.term), 1)

function CourseView({ s, go, course, school, toast }) {
  const all = s.data.evaluations.filter((e) => e.course_uid === course.uid)
  const [term, setTerm] = useState(() => lastTerm(all))
  const [tab, setTab] = useState('evals')
  const [modal, setModal] = useState(null)
  const evals = all.filter((e) => e.term === term)
  const grades = useMemo(() => new Map(s.data.grades.map((g) => [g.uid, g])), [s.data])
  const list = studentsOf(course.class_uid)
  const stats = evalStats(s)
  const avgOf = (x) => average(evals.map((e) => ({ ...grades.get(store.gradeUid(e.uid, x.uid)), max: e.max, weight: e.weight })))
  const rows = list.map((x) => ({ x, avg: avgOf(x), remark: find('remarks', store.remarkUid(term, course.uid, x.uid)) }))
  return <>
    <Terms terms={school.terms} value={term} onChange={setTerm} />
    <Seg label="Affichage" value={tab} onChange={setTab} options={[['evals', 'Évaluations'], ['avg', 'Carnet de notes']]} />
    {tab === 'evals' ? <>
      <Table label="Évaluations" rows={evals} onOpen={(e) => go('evaluation', { evaluation: e.uid })} unit={['évaluation']} empty={'Aucune évaluation au ' + termName(term, school.terms) + '.'}
        action={<Add onClick={() => setModal({ held_on: isoDay(), max: '20', weight: '1' })}>Nouvelle évaluation</Add>}
        cols={[{ label: 'Évaluation', cell: (e) => e.title, sort: (e) => e.title }, { label: 'Date', cell: (e) => frDate(e.held_on), sort: (e) => e.held_on }, { label: 'Notée sur', num: true, opt: true, cell: (e) => mark(e.max) }, { label: 'Poids', num: true, opt: true, cell: (e) => mark(e.weight) },
          { label: 'Notes saisies', num: true, cell: (e) => stats(e).count + ' / ' + list.length }, { label: 'Moyenne sur 20', num: true, cell: (e) => <b><Bad v={stats(e).avg} /></b>, sort: (e) => stats(e).avg }]} />
    </> : <>
      <div className="big"><div className="grow"><small>Moyenne de la classe</small><b>{avg20(mean(rows.map((r) => r.avg)))}</b></div><PdfButton toast={toast} className="btn sm" run={() => pdf.gradeSheet(school, course, term, evals, rows, grades)}>Relevé en PDF</PdfButton></div>
      {rows.length === 0 ? <Empty>Aucun élève dans cette classe.</Empty> : <div className="tablewrap"><table className="book" aria-label="Carnet de notes">
        <thead><tr><th>Élève</th>{evals.map((e) => <th key={e.uid} className="n"><button type="button" onClick={() => go('evaluation', { evaluation: e.uid })}>{e.title}<small>sur {mark(e.max)}</small></button></th>)}<th className="n">Moyenne</th><th>Appréciation</th></tr></thead>
        <tbody>{rows.map(({ x, avg, remark }) => <tr key={x.uid}><td><b>{studentName(x)}</b></td>{evals.map((e) => { const g = grades.get(store.gradeUid(e.uid, x.uid)); return <td key={e.uid} className="n">{g?.absent ? 'Abs' : mark(g?.value ?? null)}</td> })}
          <td className="n"><b><Bad v={avg} /></b></td><td><button type="button" className="rowlink" style={{ fontWeight: 400 }} onClick={() => setModal({ remarkFor: x, text: remark?.text })}>{remark?.text || '+ Appréciation'}</button></td></tr>)}</tbody>
      </table></div>}
    </>}
    {modal?.held_on && <EvalForm course={course} term={term} year={school.year} initial={modal} onClose={() => setModal(null)} onSaved={(uid) => go('evaluation', { evaluation: uid })} />}
    {modal?.remarkFor && <FormSheet title={studentName(modal.remarkFor)} initial={{ text: modal.text }} fields={[{ k: 'text', label: 'Appréciation du ' + termName(term, school.terms), type: 'area', max: 200, placeholder: 'Ex : Bon travail, continuez.' }]} onClose={() => setModal(null)}
      onSubmit={(v) => save('remarks', { uid: store.remarkUid(term, course.uid, modal.remarkFor.uid), student_uid: modal.remarkFor.uid, course_uid: course.uid, term, text: v.text || '' })} />}
  </>
}

function EvalForm({ course, term, year, initial, onClose, onSaved, onDelete, code, highest = 0 }) {
  return <FormSheet title={initial.uid ? 'Modifier l\'évaluation' : 'Nouvelle évaluation'} initial={initial} onClose={onClose} onDelete={onDelete}
    fields={[{ k: 'title', label: 'Titre', required: true, max: 60, placeholder: 'Ex : Devoir n° 1, Composition' }, { k: 'held_on', label: 'Date', type: 'date', required: true }, { k: 'max', label: 'Notée sur', inputMode: 'decimal', required: true }, { k: 'weight', label: 'Poids dans la moyenne (2 = compte double)', inputMode: 'decimal', required: true }]}
    onSubmit={async (v) => {
      const max = parseMark(v.max)
      const weight = parseMark(v.weight)
      if (!(max >= 1 && max <= 100)) throw new Error('« Notée sur » va de 1 à 100.')
      if (max < highest) throw new Error('Une note déjà saisie dépasse ' + mark(max) + '.')
      if (!(weight >= 0.5 && weight <= 10)) throw new Error('Le poids va de 0,5 à 10.')
      const uid = initial.uid || store.newUid('v')
      await save('evaluations', { code, uid, course_uid: course.uid, year: initial.year || year, term, title: v.title, held_on: v.held_on, max, weight })
      onSaved?.(uid)
    }} />
}

function GradeEntry({ s, evaluation, toast }) {
  const [edit, setEdit] = useState(false)
  const [asking, setAsking] = useState(false)
  const course = find('courses', evaluation.course_uid)
  const list = studentsOf(course?.class_uid)
  const grades = new Map(s.data.grades.filter((g) => g.eval_uid === evaluation.uid).map((g) => [g.student_uid, g]))
  const values = [...grades.values()].map((g) => g.value).filter((v) => v !== null)
  const code = store.gradeCode(course?.class_uid)
  const frozen = (g) => !code && store.gradeLocked(g)
  const anyFrozen = [...grades.values()].some(frozen)
  const set = (x, value, absent) => save('grades', { code, uid: store.gradeUid(evaluation.uid, x.uid), eval_uid: evaluation.uid, student_uid: x.uid, value, absent })
  return <>
    <div className="big"><div className="grow"><small>Moyenne sur {mark(evaluation.max)} · {frDate(evaluation.held_on)}</small><b>{avg20(mean(values))}</b></div><button className="btn sm" type="button" onClick={() => (anyFrozen ? setAsking(true) : setEdit(true))}>Modifier</button></div>
    {anyFrozen && <div className="found"><b>Des notes sont verrouillées.</b> Pour en changer une, demandez le code de la classe au censeur ou à l'administration.<div className="actions" style={{ marginBottom: 0 }}><button type="button" className="btn sm dark" onClick={() => setAsking(true)}><Icon name="key" />Entrer le code</button></div></div>}
    <p className="hint">Chaque note s'enregistre dès que vous passez à la suivante. Une absence ne compte pas dans la moyenne.</p>
    {list.length === 0 ? <Empty>Aucun élève dans cette classe.</Empty> : <div className="list slim">{list.map((x) => <GradeRow key={x.uid} name={studentName(x)} g={grades.get(x.uid)} max={evaluation.max} frozen={frozen(grades.get(x.uid))} onSet={(v, a) => set(x, v, a)} />)}</div>}
    {edit && <EvalForm course={course} term={evaluation.term} initial={{ ...evaluation, max: String(evaluation.max), weight: String(evaluation.weight) }} highest={Math.max(0, ...values)} onClose={() => setEdit(false)} onDelete={() => save('evaluations', { ...evaluation, code, deleted: true })} code={code} />}
    {asking && <FormSheet title="Code de la classe" text={'Il permet de changer les notes de ' + className(course?.class_uid) + '.'} submit="Déverrouiller" fields={[{ k: 'code', label: 'Code des notes', required: true, max: 14, placeholder: 'Ex : N7KQ2M9XD' }]} onClose={() => setAsking(false)}
      onSubmit={async (v) => { const ok = await store.unlockGrades(course.class_uid, v.code); toast(ok ? 'Notes déverrouillées.' : 'Sans internet, le code sera vérifié à l\'envoi des notes.') }} />}
  </>
}

function GradeRow({ name, g, max, frozen, onSet }) {
  const shown = g?.value === null || g?.value === undefined ? '' : String(g.value).replace('.', ',')
  const [draft, setDraft] = useState(null) // null = affiche la valeur enregistrée
  const [bad, setBad] = useState(false)
  function commit() {
    if (draft === null) return
    const v = parseMark(draft)
    if (Number.isNaN(v) || v > max) return setBad(true) // gardée à l'écran, en rouge, jusqu'à correction
    setBad(false)
    setDraft(null)
    if (v !== (g?.value ?? null)) onSet(v, false)
  }
  // Page quittée sans sortir du champ : la note tapée est quand même enregistrée.
  const last = useRef(commit)
  useEffect(() => { last.current = commit })
  useEffect(() => () => last.current(), [])
  return (
    <div className="item"><span className="grow"><b>{name}</b>{bad && <small className="red" role="alert">Note entre 0 et {mark(max)}</small>}</span>
      <input className={'field gradein' + (bad ? ' bad' : '')} inputMode="decimal" aria-label={'Note de ' + name} value={draft ?? shown} disabled={g?.absent || frozen} placeholder={g?.absent ? 'Abs' : '–'}
        onFocus={(e) => e.target.select()} onChange={(e) => { setDraft(e.target.value); setBad(false) }} onBlur={commit}
        onKeyDown={(e) => { if (e.key === 'Enter') { const all = [...document.querySelectorAll('.gradein:not(:disabled)')]; (all[all.indexOf(e.target) + 1] || e.target).focus(); if (document.activeElement === e.target) e.target.blur() } }} />
      <button type="button" disabled={frozen} className={'absb' + (g?.absent ? ' on' : '')} aria-pressed={!!g?.absent} aria-label={name + ' absent'} onClick={() => { setDraft(null); setBad(false); onSet(null, !g?.absent) }}>Abs</button>
    </div>
  )
}

// ------------------------------------------------------------------ bulletins

function Reports({ s, school, toast, cls }) {
  const [classUid, setClassUid] = useState(cls || s.data.classes[0]?.uid || '')
  const [term, setTerm] = useState(() => lastTerm(s.data.evaluations))
  const [preview, setPreview] = useState(null)
  const [busy, setBusy] = useState(false)
  const [modal, setModal] = useState(null)
  const published = s.data.reports.filter((r) => r.class_uid === classUid && r.term === term && r.data.year === school.year).map((r) => r.data).sort((a, b) => a.name.localeCompare(b.name, 'fr'))
  const change = (fn) => (v) => { fn(v); setPreview(null) }
  async function run(action) {
    setBusy(true)
    try {
      const res = await store.reports(action, classUid, term)
      if (action === 'preview') setPreview(res.reports)
      else { setPreview(null); toast(action === 'publish' ? plural(res.published, 'bulletin publié', 'bulletins publiés') + '.' : 'Bulletins retirés aux familles.') }
    } catch (e) { toast(e.message) } finally { setBusy(false) }
  }
  if (!s.data.classes.length) return <Empty>Aucune classe pour le moment.</Empty>
  const list = preview || published
  const ranked = [...list].sort((a, b) => (a.rank || 999) - (b.rank || 999))
  return <>
    <div className="bar">
      <Pick label="Classe" value={classUid} onChange={change(setClassUid)} options={classOptions(s)} />
      <Pick label="Période" value={String(term)} onChange={(v) => change(setTerm)(Number(v))} options={Array.from({ length: school.terms }, (_, i) => [String(i + 1), termName(i + 1, school.terms)])} />
      <div className="baract"><button className="btn dark" type="button" disabled={busy} onClick={() => run('preview')}>{busy ? 'Calcul…' : 'Calculer les bulletins'}</button></div>
    </div>
    {published.length > 0 && <p className="hint"><span className="pill ok">Publiés</span> Les familles voient {plural(published.length, 'bulletin')}. Si vous corrigez une note ou une absence, recalculez puis publiez de nouveau.</p>}
    {list.length === 0 && <Empty>{preview ? 'Aucun élève dans cette classe.' : 'Calculez pour voir moyennes et rangs avant de publier.'}</Empty>}
    {list.length > 0 && <>
      <h2>{preview ? 'Aperçu, pas encore publié' : 'Bulletins publiés'}</h2>
      <div className="big"><div className="grow"><small>Moyenne de la classe</small><b>{avg20(list[0].classAvg)}</b></div><div><small>Min {avg20(list[0].min)}</small><small>Max {avg20(list[0].max)}</small></div></div>
      <Table label="Résultats de la classe" rows={ranked} unit={['élève']} cols={[
        { label: 'Élève', cell: (r) => <b>{r.name}</b>, sort: (r) => r.name }, { label: 'Rang', num: true, cell: (r) => r.rank || '—', sort: (r) => r.rank }, { label: 'Moyenne', num: true, cell: (r) => <b><Bad v={r.avg} /></b>, sort: (r) => r.avg },
        ...(ranked.some((r) => r.annual !== null) ? [{ label: 'Moyenne annuelle', num: true, cell: (r) => avg20(r.annual), sort: (r) => r.annual }] : []),
        { label: 'Absences', num: true, cell: (r) => <span>{r.absences.total}{r.absences.unjustified > 0 && <small className="red">{r.absences.unjustified} non just.</small>}</span>, sort: (r) => r.absences.total }, { label: 'Retards', num: true, cell: (r) => r.absences.late, sort: (r) => r.absences.late },
        { label: 'Mention', cell: (r) => r.mention || 'Aucune note' }, { label: 'Avis du conseil', cell: (r) => r.remark || '—' },
        ...(preview ? [{ label: 'Actions', act: true, cell: (r) => <button type="button" className="btn sm out" onClick={() => setModal(r)}>{r.remark ? 'Modifier l\'avis' : 'Donner un avis'}</button> }] : [])]} />
      {preview && <button className="btn wide" type="button" disabled={busy || !list.some((r) => r.avg !== null)} onClick={() => setModal('publish')}>Publier aux familles</button>}
      <PdfButton toast={toast} className="btn wide out" run={() => pdf.reports(list.filter((r) => r.avg !== null))}>Tous les bulletins</PdfButton>
      {!preview && <button className="linkbtn red" type="button" onClick={() => setModal('unpublish')}>Retirer ces bulletins aux familles</button>}
    </>}
    {modal === 'publish' && <Confirm title="Publier les bulletins ?" text={'Les familles de ' + className(classUid) + ' verront le bulletin du ' + termName(term, school.terms) + '.'} submit="Publier" onClose={() => setModal(null)} onSubmit={() => run('publish')} />}
    {modal === 'unpublish' && <Confirm title="Retirer les bulletins ?" danger text="Les familles ne les verront plus. Vous pourrez les publier de nouveau." submit="Retirer" onClose={() => setModal(null)} onSubmit={() => run('unpublish')} />}
    {modal?.uid && <FormSheet title={modal.name} initial={{ text: modal.remark }} fields={[{ k: 'text', label: 'Avis du conseil de classe', type: 'area', max: 200 }]} onClose={() => setModal(null)}
      onSubmit={async (v) => { await save('remarks', { uid: store.remarkUid(term, null, modal.uid), student_uid: modal.uid, course_uid: null, term, text: v.text || '' }); setPreview((l) => l.map((r) => (r.uid === modal.uid ? { ...r, remark: v.text } : r))) }} />}
  </>
}

// ------------------------------------------------------------------ messages

function Notices({ s, boss, cls }) {
  const [modal, setModal] = useState(null)
  const me = store.current().staff
  const audiences = [...(boss ? [['all', 'Toute l\'école'], ['families', 'Toutes les familles'], ['staff', 'Le personnel']] : []), ...s.data.classes.map((c) => ['class:' + c.uid, 'Classe ' + c.name])]
  const label = (n) => (n.audience === 'class' ? className(n.class_uid) : { all: 'Toute l\'école', families: 'Familles', staff: 'Personnel' }[n.audience])
  const list = cls ? s.data.notices.filter((n) => n.audience === 'class' && n.class_uid === cls) : s.data.notices
  const start = (kind) => () => setModal({ kind, to: cls ? 'class:' + cls : kind === 'devoir' ? 'class:' + s.data.classes[0].uid : audiences[0][0] })
  return <>
    <div className="actions" style={{ marginTop: 0 }}><Add disabled={!s.data.classes.length} onClick={start('devoir')}>Devoir de maison</Add><button type="button" className="btn out" disabled={!audiences.length} onClick={start('info')}>+ Message</button></div>
    {list.length === 0 && <Empty>{cls ? 'Aucun devoir pour cette classe.' : 'Aucun message.'}</Empty>}
    {list.map((n) => <NoticeCard key={n.uid} n={n} path={store.imagePath} to={label(n)} onEdit={(boss || n.author_uid === me) && (() => setModal({ ...n, to: n.audience === 'class' ? 'class:' + n.class_uid : n.audience }))} />)}
    {modal && <FormSheet title={modal.uid ? 'Modifier' : modal.kind === 'devoir' ? 'Devoir de maison' : 'Nouveau message'} initial={modal} submit={modal.uid ? 'Enregistrer' : 'Envoyer'} onClose={() => setModal(null)}
      fields={[{ k: 'kind', label: 'Type', options: [['info', 'Information'], ['devoir', 'Devoir à faire']] }, { k: 'to', label: 'Pour', options: audiences }, { k: 'title', label: 'Titre', required: true, max: 80 }, { k: 'images', label: 'Photos (facultatif)', type: 'images' }, { k: 'body', label: 'Texte (facultatif)', type: 'area', max: 2000 }, { k: 'due_on', label: 'À rendre le', type: 'date', show: (v) => v.kind === 'devoir' }]}
      onSubmit={(v) => { const [audience, class_uid = null] = v.to.split(':'); return store.saveNotice({ uid: modal.uid || store.newUid('n'), kind: v.kind, audience, class_uid, title: v.title, body: v.body || null, images: v.images || [], due_on: v.kind === 'devoir' ? v.due_on || null : null, sent_at: modal.sent_at || Math.round(store.now()), author_uid: modal.author_uid || me, author_name: modal.author_name || find('staff', me)?.name }) }}
      onDelete={modal.uid && (() => store.remove('notices', modal.uid))} />}
  </>
}
