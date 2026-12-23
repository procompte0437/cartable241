// Espace école : direction (tout) et enseignants (leurs classes et leurs matières).
import { useEffect, useMemo, useRef, useState } from 'react'
import * as store from './store'
import * as pdf from './pdf'
import { average, mean, parseMark, parseStudents } from './calc'
import { Confirm, Empty, FormSheet, PdfButton, Photo, SLOTS, Seg, Terms, avg20, dayLabel, frDate, isoDay, mark, placeFields, plural, shareText, slotName, termName, usePlaces } from './ui.jsx'
import { NoticeCard } from './Notice.jsx'

const { find, studentName, subjectOf, className, studentsOf, save } = store

export default function SchoolSpace({ s, page, go, header, account, toast }) {
  const boss = store.isDirection()
  const school = store.current().school
  const toJustify = s.data.absences.filter((a) => a.parent_reason && !a.justified).length
  const items = boss ? [
    { key: 'home', icon: '🏠', label: 'Accueil' },
    { sep: 'Organisation' },
    { key: 'classes', icon: '🏫', label: 'Classes et élèves' }, { key: 'subjects', icon: '📚', label: 'Matières' }, { key: 'staff', icon: '👩‍🏫', label: 'Personnel' },
    { sep: 'Vie scolaire' },
    { key: 'roll', icon: '✋', label: 'Faire l\'appel' }, { key: 'absences', icon: '📅', label: 'Absences', badge: toJustify }, { key: 'courses', icon: '📝', label: 'Notes' },
    { key: 'reports', icon: '🎓', label: 'Bulletins' }, { key: 'notices', icon: '📣', label: 'Messages' },
    { sep: 'Établissement' }, { key: 'settings', icon: '⚙️', label: 'Réglages de l\'école' },
  ] : [
    { key: 'home', icon: '🏠', label: 'Accueil' }, { key: 'courses', icon: '📝', label: 'Notes' }, { key: 'roll', icon: '✋', label: 'Faire l\'appel' },
    { key: 'absences', icon: '📅', label: 'Absences' }, { key: 'notices', icon: '📣', label: 'Devoirs et messages' },
  ]
  const course = page.course && find('courses', page.course)
  const evaluation = page.evaluation && find('evaluations', page.evaluation)
  const student = page.student && find('students', page.student)
  const p = { s, go, boss, school, toast }
  const views = {
    home: [school.name, boss ? 'Direction · ' + school.year : 'Enseignant · ' + school.year, () => <Home {...p} toJustify={toJustify} />],
    account: ['Mon compte', null, () => account],
    classes: ['Classes', school.name, () => <Classes {...p} />],
    class: [className(page.uid), plural(studentsOf(page.uid).length, 'élève'), () => <ClassView {...p} uid={page.uid} />],
    student: [studentName(student), student && className(student.class_uid), () => (student ? <StudentView {...p} x={student} /> : <Empty>Cet élève n'est plus dans l'école.</Empty>)],
    subjects: ['Matières', school.name, () => <Subjects {...p} />],
    staff: ['Personnel', school.name, () => <StaffView {...p} />],
    roll: ['Faire l\'appel', null, () => <Roll {...p} />],
    absences: ['Absences', 'et retards', () => <Absences {...p} />],
    courses: ['Notes', 'Choisissez une matière', () => <Courses {...p} />],
    course: [subjectOf(course), course && className(course.class_uid), () => (course ? <CourseView {...p} course={course} /> : <Empty>Cette matière n'est plus disponible.</Empty>)],
    evaluation: [evaluation?.title, evaluation && subjectOf(find('courses', evaluation.course_uid)) + ' · sur ' + mark(evaluation.max), () => (evaluation ? <GradeEntry {...p} evaluation={evaluation} /> : <Empty>Cette évaluation a été supprimée.</Empty>)],
    reports: ['Bulletins', school.year, () => <Reports {...p} />],
    notices: [boss ? 'Messages' : 'Devoirs et messages', school.name, () => <Notices {...p} />],
    settings: ['Réglages', school.name, () => <Settings {...p} />],
  }
  const [title, sub, body] = views[page.view]
  return <>{header({ title, sub, items, badge: boss ? toJustify : 0 })}{page.view === 'account' ? body() : <main className="pad">{body()}</main>}</>
}

const Item = ({ icon, title, sub, right, onClick }) => (
  <button className="item" type="button" onClick={onClick}>{icon}<span className="grow"><b>{title}</b>{sub && <small>{sub}</small>}</span>{right}<span className="chev">›</span></button>
)
const Ico = ({ children }) => <span className="ico">{children}</span>

// ------------------------------------------------------------------ accueil

function Home({ s, go, boss, school, toJustify }) {
  const d = s.data
  const today = d.absences.filter((a) => a.day === isoDay())
  const { daysLeft } = store.access()
  if (!boss) {
    return <>
      <div className="kpis">
        <button type="button" className="hot" onClick={() => go('roll')}><b>✋</b><small>Faire l'appel</small></button>
        <button type="button" onClick={() => go('absences')}><b>{today.length}</b><small>absents ou en retard</small></button>
        <button type="button" onClick={() => go('notices')}><b>📣</b><small>Donner un devoir</small></button>
      </div>
      <h2>Mes classes</h2><Courses s={s} go={go} />
    </>
  }
  const steps = [
    ['classes', 'Créer les classes', d.classes.length], ['subjects', 'Ajouter les matières', d.subjects.length], ['staff', 'Ajouter les enseignants', d.staff.length > 1],
    ['classes', 'Donner les matières à chaque classe', d.courses.length], ['classes', 'Inscrire les élèves', d.students.length],
  ]
  const left = steps.filter((x) => !x[2])
  return <>
    {daysLeft <= 15 && <div className="found" style={{ margin: '0 0 12px' }}><b>Il reste {plural(daysLeft, 'jour')} d'accès.</b> Pensez à renouveler l'abonnement de l'école.</div>}
    <div className="kpis">
      <button type="button" className="hot" onClick={() => go('classes')}><b>{d.students.length}</b><small>élèves</small></button>
      <button type="button" onClick={() => go('classes')}><b>{d.classes.length}</b><small>classes</small></button>
      <button type="button" onClick={() => go('absences')}><b>{today.length}</b><small>absents aujourd'hui</small></button>
    </div>
    {left.length > 0 && <><h2>Pour démarrer</h2>{steps.map(([view, label, ok], i) => <Item key={label} icon={<Ico>{ok ? '✅' : i + 1}</Ico>} title={label} onClick={() => go(view)} />)}</>}
    {toJustify > 0 && <Item icon={<Ico>💬</Ico>} title={plural(toJustify, 'motif') + ' à vérifier'} sub="Des parents ont expliqué une absence" onClick={() => go('absences')} />}
    <h2>Raccourcis</h2>
    <Item icon={<Ico>✋</Ico>} title="Faire l'appel" onClick={() => go('roll')} />
    <Item icon={<Ico>📝</Ico>} title="Notes" sub={plural(d.evaluations.length, 'évaluation')} onClick={() => go('courses')} />
    <Item icon={<Ico>🎓</Ico>} title="Bulletins" sub={'Année ' + school.year} onClick={() => go('reports')} />
    <Item icon={<Ico>📣</Ico>} title="Messages" sub="Écrire aux familles ou aux enseignants" onClick={() => go('notices')} />
  </>
}

// ------------------------------------------------------------------ organisation (direction)

function Classes({ s, go }) {
  const [add, setAdd] = useState(false)
  const lost = s.data.students.filter((x) => !find('classes', x.class_uid))
  return <>
    <button className="btn wide dark" type="button" onClick={() => setAdd(true)}>+ Nouvelle classe</button>
    {s.data.classes.length === 0 && <Empty>Aucune classe. Commencez par la première : 6e A, CM2…</Empty>}
    {s.data.classes.map((c) => <Item key={c.uid} icon={<Ico>🏫</Ico>} title={c.name} sub={plural(studentsOf(c.uid).length, 'élève') + ' · ' + plural(s.data.courses.filter((x) => x.class_uid === c.uid).length, 'matière')} onClick={() => go('class', { uid: c.uid })} />)}
    {lost.length > 0 && <><h2>Élèves sans classe</h2>{lost.map((x) => <Item key={x.uid} title={studentName(x)} onClick={() => go('student', { student: x.uid })} />)}</>}
    {add && <FormSheet title="Nouvelle classe" fields={[{ k: 'name', label: 'Nom de la classe', required: true, max: 40, placeholder: 'Ex : 6e A' }]} submit="Créer" onClose={() => setAdd(false)}
      onSubmit={(v) => save('classes', { uid: store.newUid('k'), name: v.name, position: Math.max(0, ...s.data.classes.map((c) => c.position)) + 1 })} />}
  </>
}

const STUDENT_FIELDS = [
  { k: 'last_name', label: 'Nom', required: true, max: 60 }, { k: 'first_name', label: 'Prénom', max: 60 },
  { k: 'sex', label: 'Sexe', options: [['F', 'Fille'], ['M', 'Garçon']], empty: 'Non précisé' },
  { k: 'birth_date', label: 'Date de naissance', type: 'date' }, { k: 'birth_place', label: 'Lieu de naissance', max: 60 }, { k: 'matricule', label: 'Matricule', max: 30 },
]

function ClassView({ s, go, uid, toast, school }) {
  const [tab, setTab] = useState('students')
  const [modal, setModal] = useState(null)
  const [q, setQ] = useState('')
  const close = () => setModal(null)
  const list = studentsOf(uid)
  const shown = list.filter((x) => studentName(x).toLowerCase().includes(q.trim().toLowerCase()))
  const courses = s.data.courses.filter((c) => c.class_uid === uid)
  const cls = find('classes', uid)
  if (!cls) return <Empty>Cette classe a été supprimée.</Empty>
  const free = s.data.subjects.filter((m) => !courses.some((c) => c.subject_uid === m.uid) || m.uid === modal?.course?.subject_uid)
  return <>
    <Seg label="Classe" value={tab} onChange={setTab} options={[['students', 'Élèves'], ['courses', 'Matières'], ['docs', 'Documents']]} />
    {tab === 'students' && <>
      <div className="row2"><button className="btn dark" type="button" onClick={() => setModal('add')}>+ Élève</button><button className="btn out" type="button" onClick={() => setModal('paste')}>Coller une liste</button></div>
      {list.length > 8 && <input className="field" type="search" aria-label="Rechercher un élève" placeholder="Rechercher un élève" style={{ marginBottom: 10 }} value={q} onChange={(e) => setQ(e.target.value)} />}
      {shown.length === 0 && <Empty>{q ? 'Aucun élève à ce nom.' : 'Aucun élève dans cette classe.'}</Empty>}
      {shown.map((x) => <Item key={x.uid} icon={<Photo hash={x.photo_hash} path={store.studentPhotoPath(x.uid)} name={studentName(x)} />} title={studentName(x)} onClick={() => go('student', { student: x.uid })}
        sub={(x.matricule || 'Sans matricule') + (x.parents ? ' · ' + plural(x.parents, 'parent connecté', 'parents connectés') : '')} />)}
      <button className="linkbtn" type="button" onClick={() => setModal('rename')}>Modifier la classe</button>
    </>}
    {tab === 'courses' && <>
      <button className="btn wide dark" type="button" disabled={!s.data.subjects.length} onClick={() => setModal({ course: {} })}>+ Matière dans cette classe</button>
      {!s.data.subjects.length && <><Empty>Ajoutez d'abord les matières de l'école.</Empty><button className="btn wide" type="button" onClick={() => go('subjects')}>Ajouter les matières</button></>}
      {courses.map((c) => <Item key={c.uid} icon={<Ico>📚</Ico>} title={subjectOf(c)} sub={'Coef. ' + mark(c.coef) + ' · ' + (find('staff', c.staff_uid)?.name || 'Sans enseignant')} onClick={() => setModal({ course: c })} />)}
    </>}
    {tab === 'docs' && (list.length === 0 ? <Empty>Inscrivez d'abord des élèves.</Empty> : <>
      <PdfButton toast={toast} className="btn wide dark" run={() => pdf.cards(school, list, cls.name)}>Cartes scolaires</PdfButton><p className="hint">Une carte par élève, avec sa photo et un QR code, à découper.</p>
      <PdfButton toast={toast} className="btn wide out" run={() => pdf.codes(school, list, cls.name)}>Codes des familles</PdfButton><p className="hint">Un coupon par élève, à remettre aux parents en main propre.</p>
      <PdfButton toast={toast} className="btn wide out" run={() => pdf.classList(school, list, cls.name)}>Liste de la classe</PdfButton>
    </>)}

    {modal === 'add' && <FormSheet title="Nouvel élève" fields={STUDENT_FIELDS} submit="Inscrire" onClose={close} onSubmit={(v) => save('students', { ...v, uid: store.newUid('e'), class_uid: uid })} />}
    {modal === 'paste' && <FormSheet title="Coller une liste" submit="Inscrire" onClose={close} text="Un élève par ligne, copié depuis Excel ou séparé par des points-virgules : Nom ; Prénom ; Sexe (F ou M) ; Naissance ; Matricule. Seul le nom est obligatoire."
      fields={[{ k: 'list', label: 'Élèves', type: 'area', required: true, placeholder: 'Mba ; Aïcha ; F ; 12/03/2014 ; 26-001' }]}
      onSubmit={async (v) => {
        const rows = parseStudents(v.list)
        const known = new Set(list.map((x) => studentName(x).toLowerCase()))
        const fresh = rows.filter((r) => !known.has(studentName(r).toLowerCase()))
        if (!fresh.length) throw new Error(rows.length ? 'Ces élèves sont déjà dans la classe.' : 'Aucun nom trouvé dans cette liste.')
        await save('students', fresh.map((r) => ({ ...r, uid: store.newUid('e'), class_uid: uid })))
        toast(plural(fresh.length, 'élève inscrit', 'élèves inscrits') + (rows.length > fresh.length ? ', ' + (rows.length - fresh.length) + ' déjà présent(s).' : '.'))
      }} />}
    {modal === 'rename' && <FormSheet title="Modifier la classe" initial={{ name: cls.name }} fields={[{ k: 'name', label: 'Nom de la classe', required: true, max: 40 }]} onClose={close} onSubmit={(v) => save('classes', { uid, name: v.name })}
      onDelete={async () => { if (list.length || courses.length) throw new Error('Retirez d\'abord ses élèves et ses matières.'); await store.remove('classes', uid) }} />}
    {modal?.course && <FormSheet title={modal.course.uid ? subjectOf(modal.course) : 'Ajouter une matière'} initial={{ coef: '1', ...modal.course, ...(modal.course.uid && { coef: String(modal.course.coef) }) }} onClose={close}
      fields={[...(modal.course.uid ? [] : [{ k: 'subject_uid', label: 'Matière', options: free.map((m) => [m.uid, m.name]), empty: 'Choisir…', required: true }]),
        { k: 'staff_uid', label: 'Enseignant', options: s.data.staff.map((t) => [t.uid, t.name]), empty: 'Pas encore' }, { k: 'coef', label: 'Coefficient', inputMode: 'decimal', required: true }]}
      onSubmit={(v) => { const coef = parseMark(v.coef); if (!(coef >= 0.5 && coef <= 20)) throw new Error('Le coefficient va de 0,5 à 20.'); return save('courses', { uid: modal.course.uid || store.newUid('c'), class_uid: uid, subject_uid: v.subject_uid, staff_uid: v.staff_uid, coef }) }}
      onDelete={modal.course.uid && (async () => { if (s.data.evaluations.some((e) => e.course_uid === modal.course.uid)) throw new Error('Cette matière a déjà des notes : elle ne peut pas être retirée.'); await store.remove('courses', modal.course.uid) })} />}
  </>
}

function StudentView({ s, x, boss, school, toast }) {
  const [modal, setModal] = useState(null)
  const [busy, setBusy] = useState(false)
  const close = () => setModal(null)
  const abs = s.data.absences.filter((a) => a.student_uid === x.uid)
  const reports = s.data.reports.filter((r) => r.student_uid === x.uid).sort((a, b) => a.term - b.term)
  async function pick(e) {
    const file = e.target.files[0]
    e.target.value = ''
    if (!file) return
    setBusy(true)
    try { await store.uploadPhoto(x.uid, file); toast('Photo enregistrée.') } catch (err) { toast(err.message) } finally { setBusy(false) }
  }
  return <>
    <div className="big"><Photo big hash={x.photo_hash} path={store.studentPhotoPath(x.uid)} name={studentName(x)} /><div className="grow"><small>{className(x.class_uid)} · {x.matricule || 'sans matricule'}</small><small>{x.birth_date ? 'Né(e) le ' + frDate(x.birth_date) : 'Naissance non précisée'}{x.birth_place ? ' à ' + x.birth_place : ''}</small></div></div>
    {boss && <>
      <div className="row2"><label className="btn out">{busy ? 'Envoi…' : 'Choisir une photo'}<input type="file" accept="image/*" hidden disabled={busy} onChange={pick} /></label><button className="btn out" type="button" onClick={() => setModal('edit')}>Modifier</button></div>
      <h2>Accès de la famille</h2>
      <div className="card">
        {x.parent_code ? <>
          <div className="kv"><span>Code parent<br /><small className="mut">{x.parents ? plural(x.parents, 'parent connecté', 'parents connectés') : 'Personne encore'}</small></span><b className="code">{x.parent_code}</b></div>
          <div className="kv"><span>Code élève<br /><small className="mut">{x.has_account ? 'Élève connecté' : 'Pas encore utilisé'}</small></span><b className="code">{x.student_code}</b></div>
        </> : <p className="hint">Les codes arrivent dès que l'élève est synchronisé (il faut internet).</p>}
      </div>
      {x.parent_code && <div className="row2"><button className="btn dark" type="button" onClick={() => shareText('Cartable241 – ' + school.name + '\nSuivez la scolarité de ' + studentName(x) + ' : installez Cartable241, choisissez « Je suis parent » et entrez le code ' + x.parent_code, toast)}>Partager le code parent</button><button className="btn out" type="button" onClick={() => setModal('codes')}>Changer les codes</button></div>}
      <PdfButton toast={toast} className="btn wide out" run={() => pdf.cards(school, [x], className(x.class_uid))}>Carte scolaire</PdfButton>
      {reports.map((r) => <PdfButton key={r.uid} toast={toast} className="btn wide out" run={() => pdf.reports([r.data])}>Bulletin du {termName(r.term, school.terms)}</PdfButton>)}
    </>}
    <h2>Absences et retards</h2>
    {abs.length === 0 ? <Empty>Aucune absence.</Empty> : abs.map((a) => <AbsenceRow key={a.uid} a={a} boss={boss} hideName />)}
    {modal === 'edit' && <FormSheet title="Modifier l'élève" initial={x} fields={[...STUDENT_FIELDS, { k: 'class_uid', label: 'Classe', options: s.data.classes.map((c) => [c.uid, c.name]), empty: 'Sans classe' }]} onClose={close} onSubmit={(v) => save('students', v)}
      deleteLabel="Retirer cet élève et effacer ses données" onDelete={() => store.remove('students', x.uid)} />}
    {modal === 'codes' && <Confirm title="Changer les codes ?" danger submit="Changer" text="Les parents et l'élève déjà connectés perdront l'accès. Il faudra leur remettre les nouveaux codes." onClose={close} onSubmit={async () => { await store.renewCodes('students', x.uid); toast('Nouveaux codes prêts.') }} />}
  </>
}

const COMMON = ['Français', 'Mathématiques', 'Anglais', 'Histoire-Géographie', 'Sciences de la vie et de la Terre', 'Physique-Chimie', 'Éducation civique', 'Éducation physique et sportive', 'Espagnol', 'Philosophie']

function Subjects({ s }) {
  const [modal, setModal] = useState(null)
  const list = s.data.subjects
  return <>
    <button className="btn wide dark" type="button" onClick={() => setModal({})}>+ Nouvelle matière</button>
    {list.length === 0 && <><Empty>Aucune matière pour le moment.</Empty><button className="btn wide" type="button" onClick={() => save('subjects', COMMON.map((name, i) => ({ uid: store.newUid('m') + i, name, position: i + 1 })))}>Ajouter les matières courantes</button><p className="hint">{COMMON.join(', ')}. Vous pourrez en retirer.</p></>}
    {list.map((m) => <Item key={m.uid} icon={<Ico>📚</Ico>} title={m.name} onClick={() => setModal(m)} />)}
    {modal && <FormSheet title={modal.uid ? 'Modifier la matière' : 'Nouvelle matière'} initial={modal} fields={[{ k: 'name', label: 'Nom', required: true, max: 60 }]} onClose={() => setModal(null)}
      onSubmit={(v) => save('subjects', { uid: modal.uid || store.newUid('m'), name: v.name, position: modal.position ?? list.length + 1 })}
      onDelete={modal.uid && (async () => { if (s.data.courses.some((c) => c.subject_uid === modal.uid)) throw new Error('Cette matière est enseignée dans une classe : retirez-la d\'abord de la classe.'); await store.remove('subjects', modal.uid) })} />}
  </>
}

function StaffView({ s, school, toast }) {
  const [modal, setModal] = useState(null)
  const [renew, setRenew] = useState(null)
  const fields = [{ k: 'name', label: 'Nom', required: true, max: 60, placeholder: 'Ex : M. Nguema' }, { k: 'phone', label: 'Téléphone', type: 'tel', max: 30 }]
  const role = { k: 'role', label: 'Rôle', options: [['teacher', 'Enseignant : ses classes seulement'], ['direction', 'Direction : accès à tout']] }
  return <>
    <button className="btn wide dark" type="button" onClick={() => setModal({ role: 'teacher' })}>+ Ajouter une personne</button>
    <p className="hint">Chaque personne reçoit un code pour créer son compte. Le code ne sert qu'une fois.</p>
    {s.data.staff.map((t) => (
      <div className="card" key={t.uid}>
        <div className="kv"><span><b style={{ textAlign: 'left', display: 'block' }}>{t.name}</b><small className="mut">{t.role === 'direction' ? 'Direction' : 'Enseignant'} · {plural(s.data.courses.filter((c) => c.staff_uid === t.uid).length, 'matière')}</small></span>
          <span className={'pill ' + (t.joined ? 'ok' : 'wait')}>{t.joined ? 'Connecté' : t.invite_code ? 'Code à remettre' : 'À synchroniser'}</span></div>
        {t.invite_code && <div className="kv"><b className="code">{t.invite_code}</b><button className="btn sm dark" type="button" onClick={() => shareText('Cartable241 – ' + school.name + '\nBonjour ' + t.name + ', installez Cartable241, choisissez « Je suis enseignant » et entrez le code ' + t.invite_code, toast)}>Partager</button></div>}
        <div className="actions"><button className="btn sm out" type="button" onClick={() => setModal(t)}>Modifier</button>{t.uid !== 'owner' && t.joined && <button className="btn sm out" type="button" onClick={() => setRenew(t)}>Couper l'accès</button>}</div>
      </div>
    ))}
    {modal && <FormSheet title={modal.uid ? 'Modifier' : 'Ajouter une personne'} initial={modal} fields={modal.uid === 'owner' ? fields : [...fields, role]} onClose={() => setModal(null)} onSubmit={(v) => save('staff', { ...v, uid: modal.uid || store.newUid('t') })}
      deleteLabel="Retirer de l'école" onDelete={modal.uid && modal.uid !== 'owner' && (async () => { await store.save('courses', s.data.courses.filter((c) => c.staff_uid === modal.uid).map((c) => ({ ...c, staff_uid: null }))); await store.remove('staff', modal.uid) })} />}
    {renew && <Confirm title={'Couper l\'accès de ' + renew.name + ' ?'} danger submit="Couper l'accès" text="Son téléphone ne verra plus l'école. Un nouveau code sera créé si vous voulez lui rendre l'accès." onClose={() => setRenew(null)} onSubmit={() => store.renewCodes('staff', renew.uid)} />}
  </>
}

function Settings({ school, toast }) {
  const [edit, setEdit] = useState(false)
  const places = usePlaces()
  return <>
    <div className="card">
      {[['Nom', school.name], ['Province', school.province], ['Ville', school.city], ['Téléphone', school.phone], ['Chef d\'établissement', school.head], ['Année scolaire', school.year], ['Découpage', school.terms === 2 ? '2 semestres' : '3 trimestres']].map(([k, v]) => <div className="kv" key={k}><span>{k}</span><b>{v || '—'}</b></div>)}
    </div>
    <button className="btn wide dark" type="button" onClick={() => setEdit(true)}>Modifier</button>
    <h2>Abonnement</h2><div className="card"><div className="kv"><span>Accès jusqu'au</span><b>{new Date(school.endsAt).toLocaleDateString('fr-FR')}</b></div><div className="kv"><span>Formule</span><b>{school.status === 'essai' ? 'Essai gratuit' : 'Abonnement'}</b></div></div>
    {edit && <FormSheet title="Réglages de l'école" text="Ces informations apparaissent sur les bulletins et les cartes." initial={{ ...school, province_id: school.provinceId, city_id: school.cityId, terms: String(school.terms) }} onClose={() => setEdit(false)}
      fields={[{ k: 'name', label: 'Nom', required: true, max: 80 }, ...placeFields(places, !!school.cityId), { k: 'phone', label: 'Téléphone', type: 'tel', max: 30 }, { k: 'head', label: 'Chef d\'établissement', max: 60 }, { k: 'year', label: 'Année scolaire', required: true, max: 9 }, { k: 'terms', label: 'Découpage de l\'année', options: [['3', '3 trimestres'], ['2', '2 semestres']] }]}
      onSubmit={async (v) => { await store.saveSchool({ name: v.name, city: v.city, city_id: v.city_id || null, phone: v.phone, head: v.head, year: v.year, terms: Number(v.terms) }); toast('Réglages enregistrés.') }} />}
  </>
}

// ------------------------------------------------------------------ appel et absences

function Roll({ s }) {
  const classes = s.data.classes
  const [classUid, setClassUid] = useState(classes[0]?.uid || '')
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
    <label className="lbl" htmlFor="rc">Classe</label><select id="rc" className="field" value={classUid} onChange={(e) => setClassUid(e.target.value)}>{classes.map((c) => <option key={c.uid} value={c.uid}>{c.name}</option>)}</select>
    <div className="row2">
      <div><label className="lbl" htmlFor="rd">Jour</label><input id="rd" className="field" type="date" max={isoDay()} value={day} onChange={(e) => e.target.value && setDay(e.target.value)} /></div>
      <div><label className="lbl" htmlFor="rs">Moment</label><select id="rs" className="field" value={slot} onChange={(e) => setSlot(e.target.value)}>{SLOTS.map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select></div>
    </div>
    <p className="hint"><b className="good">P</b> présent, <b className="red">A</b> absent, <b>R</b> en retard. Enregistré tout de suite, même sans internet.</p>
    <div className="kpis"><div><b>{states.filter((x) => x !== 'absence').length}</b><small>présents</small></div><div><b>{states.filter((x) => x === 'absence').length}</b><small>absents</small></div><div><b>{states.filter((x) => x === 'retard').length}</b><small>en retard</small></div></div>
    {list.length === 0 && <Empty>Aucun élève dans cette classe.</Empty>}
    {list.map((x, i) => (
      <div className="item" key={x.uid}><span className="grow"><b>{studentName(x)}</b></span>
        <div className="roll" role="group" aria-label={studentName(x)}>{[['P', null, 'présent'], ['A', 'absence', 'absent'], ['R', 'retard', 'en retard']].map(([l, kind, name]) => <button key={l} type="button" className={l + (states[i] === kind ? ' on' : '')} aria-pressed={states[i] === kind} aria-label={name} onClick={() => set(x, kind)}>{l}</button>)}</div>
      </div>
    ))}
  </>
}

function AbsenceRow({ a, boss, hideName }) {
  const [modal, setModal] = useState(false)
  return (
    <div className="card">
      <div className="kv"><span><b style={{ textAlign: 'left', display: 'block' }}>{hideName ? dayLabel(a.day) : studentName(find('students', a.student_uid))}</b><small className="mut">{hideName ? '' : className(a.class_uid) + ' · '}{slotName(a.slot)} · {a.kind === 'retard' ? 'retard' : 'absence'}</small></span><span className={'pill ' + (a.justified ? 'ok' : 'no')}>{a.justified ? 'Justifié' : 'Non justifié'}</span></div>
      {a.parent_reason && <p className="hint">Le parent écrit : « {a.parent_reason} »</p>}{a.reason && <p className="hint">Note de l'école : {a.reason}</p>}
      {boss && <button className="btn sm out" type="button" onClick={() => (a.justified ? save('absences', { uid: a.uid, justified: false }) : setModal(true))}>{a.justified ? 'Annuler la justification' : 'Justifier'}</button>}
      {modal && <FormSheet title="Justifier" initial={{ reason: a.reason || a.parent_reason }} fields={[{ k: 'reason', label: 'Motif', max: 200, placeholder: 'Ex : certificat médical' }]} submit="Justifier" onClose={() => setModal(false)} onSubmit={(v) => save('absences', { uid: a.uid, justified: true, reason: v.reason || null })} />}
    </div>
  )
}

function Absences({ s, boss }) {
  const [only, setOnly] = useState('all')
  const list = s.data.absences.filter((a) => only === 'all' || (only === 'ask' ? a.parent_reason && !a.justified : !a.justified))
  const days = [...new Set(list.map((a) => a.day))].slice(0, 30)
  return <>
    <Seg label="Filtre" value={only} onChange={setOnly} options={[['all', 'Toutes'], ['open', 'Non justifiées'], ['ask', 'Motif reçu']]} />
    {list.length === 0 && <Empty>Rien à afficher.</Empty>}
    {days.map((d) => <section key={d}><h2>{dayLabel(d)}</h2>{list.filter((a) => a.day === d).map((a) => <AbsenceRow key={a.uid} a={a} boss={boss} />)}</section>)}
  </>
}

// ------------------------------------------------------------------ notes

function Courses({ s, go }) {
  const groups = s.data.classes.map((c) => [c, s.data.courses.filter((x) => x.class_uid === c.uid)]).filter(([, l]) => l.length)
  if (!groups.length) return <Empty>Aucune matière attribuée pour le moment.</Empty>
  return groups.map(([c, list]) => <section key={c.uid}><h2>{c.name}</h2>{list.map((x) => <Item key={x.uid} icon={<Ico>📝</Ico>} title={subjectOf(x)} sub={plural(s.data.evaluations.filter((e) => e.course_uid === x.uid).length, 'évaluation') + ' · coef. ' + mark(x.coef)} onClick={() => go('course', { course: x.uid })} />)}</section>)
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
  const avgOf = (x) => average(evals.map((e) => ({ ...grades.get(store.gradeUid(e.uid, x.uid)), max: e.max, weight: e.weight })))
  const rows = list.map((x) => ({ x, avg: avgOf(x), remark: find('remarks', store.remarkUid(term, course.uid, x.uid)) }))
  return <>
    <Terms terms={school.terms} value={term} onChange={setTerm} />
    <Seg label="Affichage" value={tab} onChange={setTab} options={[['evals', 'Évaluations'], ['avg', 'Moyennes et appréciations']]} />
    {tab === 'evals' ? <>
      <button className="btn wide dark" type="button" onClick={() => setModal({ held_on: isoDay(), max: '20', weight: '1' })}>+ Nouvelle évaluation</button>
      {evals.length === 0 && <Empty>Aucune évaluation au {termName(term, school.terms)}.</Empty>}
      {evals.map((e) => {
        const g = list.map((x) => grades.get(store.gradeUid(e.uid, x.uid))).filter((x) => x && (x.absent || x.value !== null))
        return <Item key={e.uid} icon={<Ico>📄</Ico>} title={e.title} sub={frDate(e.held_on) + ' · sur ' + mark(e.max) + ' · ' + g.length + '/' + list.length + ' saisies'} right={<span className="num">{mark(mean(g.map((x) => x.value)))}</span>} onClick={() => go('evaluation', { evaluation: e.uid })} />
      })}
    </> : <>
      <div className="big"><div className="grow"><small>Moyenne de la classe</small><b>{avg20(mean(rows.map((r) => r.avg)))}</b></div><PdfButton toast={toast} className="btn sm" run={() => pdf.gradeSheet(school, course, term, evals, rows, grades)}>Relevé</PdfButton></div>
      {rows.map(({ x, avg, remark }) => <Item key={x.uid} title={studentName(x)} sub={remark?.text || 'Ajouter une appréciation'} right={<span className={'num ' + (avg !== null && avg < 10 ? 'red' : '')}>{avg20(avg)}</span>} onClick={() => setModal({ remarkFor: x, text: remark?.text })} />)}
    </>}
    {modal?.held_on && <EvalForm course={course} term={term} initial={modal} onClose={() => setModal(null)} onSaved={(uid) => go('evaluation', { evaluation: uid })} />}
    {modal?.remarkFor && <FormSheet title={studentName(modal.remarkFor)} initial={{ text: modal.text }} fields={[{ k: 'text', label: 'Appréciation du ' + termName(term, school.terms), type: 'area', max: 200, placeholder: 'Ex : Bon travail, continuez.' }]} onClose={() => setModal(null)}
      onSubmit={(v) => save('remarks', { uid: store.remarkUid(term, course.uid, modal.remarkFor.uid), student_uid: modal.remarkFor.uid, course_uid: course.uid, term, text: v.text || '' })} />}
  </>
}

function EvalForm({ course, term, initial, onClose, onSaved, onDelete, highest = 0 }) {
  return <FormSheet title={initial.uid ? 'Modifier l\'évaluation' : 'Nouvelle évaluation'} initial={initial} onClose={onClose} onDelete={onDelete}
    fields={[{ k: 'title', label: 'Titre', required: true, max: 60, placeholder: 'Ex : Devoir n° 1, Composition' }, { k: 'held_on', label: 'Date', type: 'date', required: true }, { k: 'max', label: 'Notée sur', inputMode: 'decimal', required: true }, { k: 'weight', label: 'Poids dans la moyenne (2 = compte double)', inputMode: 'decimal', required: true }]}
    onSubmit={async (v) => {
      const max = parseMark(v.max)
      const weight = parseMark(v.weight)
      if (!(max >= 1 && max <= 100)) throw new Error('« Notée sur » va de 1 à 100.')
      if (max < highest) throw new Error('Une note déjà saisie dépasse ' + mark(max) + '.')
      if (!(weight >= 0.5 && weight <= 10)) throw new Error('Le poids va de 0,5 à 10.')
      const uid = initial.uid || store.newUid('v')
      await save('evaluations', { uid, course_uid: course.uid, term, title: v.title, held_on: v.held_on, max, weight })
      onSaved?.(uid)
    }} />
}

function GradeEntry({ s, evaluation }) {
  const [edit, setEdit] = useState(false)
  const course = find('courses', evaluation.course_uid)
  const list = studentsOf(course?.class_uid)
  const grades = new Map(s.data.grades.filter((g) => g.eval_uid === evaluation.uid).map((g) => [g.student_uid, g]))
  const values = [...grades.values()].map((g) => g.value).filter((v) => v !== null)
  const set = (x, value, absent) => save('grades', { uid: store.gradeUid(evaluation.uid, x.uid), eval_uid: evaluation.uid, student_uid: x.uid, value, absent })
  return <>
    <div className="big"><div className="grow"><small>Moyenne sur {mark(evaluation.max)} · {frDate(evaluation.held_on)}</small><b>{avg20(mean(values))}</b></div><button className="btn sm" type="button" onClick={() => setEdit(true)}>Modifier</button></div>
    <p className="hint">Chaque note s'enregistre dès que vous passez à la suivante. Une absence ne compte pas dans la moyenne.</p>
    {list.map((x) => <GradeRow key={x.uid} name={studentName(x)} g={grades.get(x.uid)} max={evaluation.max} onSet={(v, a) => set(x, v, a)} />)}
    {edit && <EvalForm course={course} term={evaluation.term} initial={{ ...evaluation, max: String(evaluation.max), weight: String(evaluation.weight) }} highest={Math.max(0, ...values)} onClose={() => setEdit(false)} onDelete={() => store.remove('evaluations', evaluation.uid)} />}
  </>
}

function GradeRow({ name, g, max, onSet }) {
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
      <input className={'field gradein' + (bad ? ' bad' : '')} inputMode="decimal" aria-label={'Note de ' + name} value={draft ?? shown} disabled={g?.absent} placeholder={g?.absent ? 'Abs' : '–'}
        onFocus={(e) => e.target.select()} onChange={(e) => { setDraft(e.target.value); setBad(false) }} onBlur={commit}
        onKeyDown={(e) => { if (e.key === 'Enter') { const all = [...document.querySelectorAll('.gradein:not(:disabled)')]; (all[all.indexOf(e.target) + 1] || e.target).focus(); if (document.activeElement === e.target) e.target.blur() } }} />
      <button type="button" className={'absb' + (g?.absent ? ' on' : '')} aria-pressed={!!g?.absent} aria-label={name + ' absent'} onClick={() => { setDraft(null); setBad(false); onSet(null, !g?.absent) }}>Abs</button>
    </div>
  )
}

// ------------------------------------------------------------------ bulletins

function Reports({ s, school, toast }) {
  const [classUid, setClassUid] = useState(s.data.classes[0]?.uid || '')
  const [term, setTerm] = useState(() => lastTerm(s.data.evaluations))
  const [preview, setPreview] = useState(null)
  const [busy, setBusy] = useState(false)
  const [modal, setModal] = useState(null)
  const published = s.data.reports.filter((r) => r.class_uid === classUid && r.term === term).map((r) => r.data).sort((a, b) => a.name.localeCompare(b.name, 'fr'))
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
    <label className="lbl" htmlFor="bc">Classe</label><select id="bc" className="field" style={{ marginBottom: 10 }} value={classUid} onChange={(e) => change(setClassUid)(e.target.value)}>{s.data.classes.map((c) => <option key={c.uid} value={c.uid}>{c.name}</option>)}</select>
    <Terms terms={school.terms} value={term} onChange={change(setTerm)} />
    <button className="btn wide dark" type="button" disabled={busy} onClick={() => run('preview')}>{busy ? 'Calcul…' : 'Calculer les bulletins'}</button>
    {published.length > 0 && <p className="hint"><span className="pill ok">Publiés</span> Les familles voient {plural(published.length, 'bulletin')}. Si vous corrigez une note, recalculez puis publiez de nouveau.</p>}
    {list.length === 0 && <Empty>{preview ? 'Aucun élève dans cette classe.' : 'Calculez pour voir moyennes et rangs avant de publier.'}</Empty>}
    {list.length > 0 && <>
      <h2>{preview ? 'Aperçu, pas encore publié' : 'Bulletins publiés'}</h2>
      <div className="big"><div className="grow"><small>Moyenne de la classe</small><b>{avg20(list[0].classAvg)}</b></div><div><small>Min {avg20(list[0].min)}</small><small>Max {avg20(list[0].max)}</small></div></div>
      <div className="tablewrap"><table><thead><tr><th>Rang</th><th>Élève</th><th className="n">Moyenne</th></tr></thead><tbody>
        {ranked.map((r) => <tr key={r.uid}><td>{r.rank || '—'}</td><td><b>{r.name}</b><small>{r.remark || r.mention || 'Aucune note'}</small>{preview && <button type="button" className="btn sm out" style={{ marginTop: 6 }} onClick={() => setModal(r)}>Avis du conseil</button>}</td><td className={'n ' + (r.avg !== null && r.avg < 10 ? 'red' : '')}><b>{avg20(r.avg)}</b>{r.annual !== null && <small>An. {avg20(r.annual)}</small>}</td></tr>)}
      </tbody></table></div>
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

function Notices({ s, boss }) {
  const [modal, setModal] = useState(null)
  const me = store.current().staff
  const audiences = [...(boss ? [['all', 'Toute l\'école'], ['families', 'Toutes les familles'], ['staff', 'Le personnel']] : []), ...s.data.classes.map((c) => ['class:' + c.uid, 'Classe ' + c.name])]
  const label = (n) => (n.audience === 'class' ? className(n.class_uid) : { all: 'Toute l\'école', families: 'Familles', staff: 'Personnel' }[n.audience])
  return <>
    <button className="btn wide dark" type="button" disabled={!audiences.length} onClick={() => setModal({ kind: boss ? 'info' : 'devoir', to: audiences[0][0] })}>+ {boss ? 'Nouveau message' : 'Nouveau devoir ou message'}</button>
    {s.data.notices.length === 0 && <Empty>Aucun message.</Empty>}
    {s.data.notices.map((n) => <NoticeCard key={n.uid} n={n} to={label(n)} onEdit={(boss || n.author_uid === me) && (() => setModal({ ...n, to: n.audience === 'class' ? 'class:' + n.class_uid : n.audience }))} />)}
    {modal && <FormSheet title={modal.uid ? 'Modifier' : 'Nouveau message'} initial={modal} submit={modal.uid ? 'Enregistrer' : 'Envoyer'} onClose={() => setModal(null)}
      fields={[{ k: 'kind', label: 'Type', options: [['info', 'Information'], ['devoir', 'Devoir à faire']] }, { k: 'to', label: 'Pour', options: audiences }, { k: 'title', label: 'Titre', required: true, max: 80 }, { k: 'body', label: 'Message', type: 'area', max: 2000 }, { k: 'due_on', label: 'À rendre le', type: 'date', show: (v) => v.kind === 'devoir' }]}
      onSubmit={(v) => { const [audience, class_uid = null] = v.to.split(':'); return save('notices', { uid: modal.uid || store.newUid('n'), kind: v.kind, audience, class_uid, title: v.title, body: v.body || null, due_on: v.kind === 'devoir' ? v.due_on || null : null, sent_at: modal.sent_at || Math.round(store.now()), author_uid: modal.author_uid || me, author_name: modal.author_name || find('staff', me)?.name }) }}
      onDelete={modal.uid && (() => store.remove('notices', modal.uid))} />}
  </>
}
