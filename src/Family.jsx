// Espace famille : le parent suit ses enfants, l'élève suit sa propre scolarité.
// Lecture seule (sauf le motif d'une absence), disponible hors ligne.
import { useEffect, useState } from 'react'
import * as store from './store'
import * as pdf from './pdf'
import { Notifications } from './Notifications.jsx'
import { openAlertSettings } from './alerts'
import { average, general } from './calc'
import { Path } from './Path.jsx'
import { Lines } from './Fees.jsx'
import { METHODS, balance, money } from './money'
import { CardPreview } from './Cards.jsx'
import { Help } from './Help.jsx'
import { Week } from './Timetable.jsx'
import { NoticeCard } from './Notice.jsx'
import { Chapters } from './Program.jsx'
import { Confirm, Empty, FormSheet, JoinSheet, PdfButton, Photo, PhotoPick, Seg, Terms, Tiles, avg20, dayLabel, frDate, mark, plural, slotName, termName } from './ui.jsx'

const VIEWS = { absence: 'absences', retard: 'absences', present: 'absences', note: 'marks', bulletin: 'reports', devoir: 'notices', message: 'notices', paiement: 'fees' }

export default function FamilySpace({ s, page, go, header, account, toast }) {
  const [id, setId] = useState(null)
  const [adding, setAdding] = useState(false)
  const child = s.family.find((c) => c.id === id) || s.family[0]
  const unread = (child?.notices || []).filter((n) => n.sent_at > s.seenAt).length
  const several = s.family.length > 1
  const titles = { child: child?.name, home: store.current()?.role === 'student' ? 'Mon espace' : several ? 'Mes enfants' : 'Mon enfant', program: 'Programme annuel', marks: 'Notes', reports: 'Bulletins', absences: 'Absences', timetable: 'Emploi du temps', help: 'Aide', alerts: 'Notifications', notices: 'Devoirs et messages', card: 'Carte scolaire', fees: 'Frais de scolarité', path: 'Parcours', account: 'Mon compte' }
  const View = { home: several ? Children : Home, child: Home, program: Program, marks: Marks, reports: Reports, absences: Absences, timetable: Timetable, notices: Notices, card: Card, fees: Fees, path: Parcours }[page.view]
  return <>
    {header({ title: titles[page.view], sub: child && !['account', 'help', 'alerts'].includes(page.view) && (['home', 'child'].includes(page.view) ? (page.view === 'home' && several ? plural(s.family.length, 'enfant') : child.school.name) : child.name) })}
    {page.view === 'account' ? account : page.view === 'help' ? <main className="pad"><Help role="family" go={go} /></main> : page.view === 'alerts' ? <main className="pad"><Notifications s={s} onOpen={(n) => { setId(n.student); go(VIEWS[n.kind]) }} /></main> : <main className="pad narrow">
      {several && !['home', 'child'].includes(page.view) && <Seg label="Enfant" value={child.id} onChange={setId} options={s.family.map((c) => [c.id, c.first_name])} />}
      {s.alertsOff && page.view === 'home' && <div className="found"><b>Les notifications sont coupées.</b> Vous ne serez pas prévenu des absences ni des notes. <button type="button" className="rowlink" style={{ textDecoration: 'underline' }} onClick={openAlertSettings}>Les activer</button></div>}
      {child ? <View key={child.id} s={s} c={child} go={go} toast={toast} unread={unread} onPick={(x) => { setId(x); go('child') }} /> : <Empty>{s.sync.running ? 'Chargement…' : s.sync.error || 'Aucun élève rattaché. Ajoutez un code dans « Mon compte ».'}</Empty>}
      {page.view === 'home' && store.current()?.role === 'parent' && <button type="button" className="linkbtn" onClick={() => setAdding(true)}>+ Ajouter un enfant</button>}
      {adding && <JoinSheet parent onClose={() => setAdding(false)} />}
    </main>}
  </>
}

/** Moyennes par matière et générale, provisoires tant que le bulletin n'est pas publié. */
function averages(c, term) {
  const lines = c.courses.map((x) => {
    const evals = c.evaluations.filter((e) => e.course_uid === x.uid && e.term === term)
    return { ...x, evals, avg: average(evals) }
  })
  return { lines, avg: general(lines) }
}
const lastTerm = (c) => c.evaluations.reduce((t, e) => Math.max(t, e.term), 1)
const Mark = ({ e }) => <span className={'num ' + (!e.absent && e.value < e.max / 2 ? 'red' : '')}>{e.absent ? 'Abs' : <>{mark(e.value)}<small style={{ display: 'inline' }}>/{mark(e.max)}</small></>}</span>

/** Raccourcis du parent : un toucher ouvre le dossier de l'enfant. */
function Children({ s, onPick }) {
  return <div className="faces kids">{s.family.map((c) => {
    const news = c.notices.filter((n) => n.sent_at > s.seenAt).length
    return <button key={c.id} type="button" onClick={() => onPick(c.id)}><Photo big hash={c.photo_hash} path={'/family/' + c.id + '/photo'} name={c.name} /><b>{c.name}</b><small>{c.class || 'Sans classe'}</small><small>{c.school.name}</small>{news > 0 && <i>{plural(news, 'nouveau message', 'nouveaux messages')}</i>}</button>
  })}</div>
}

function Home({ c, go, unread, toast }) {
  const [busy, setBusy] = useState(false)
  async function pick(file) {
    setBusy(true)
    try { await store.saveChildPhoto(c.id, file); toast('Photo enregistrée. Les enseignants la verront dans leur liste.') } catch (e) { toast(e.message) } finally { setBusy(false) }
  }
  const open = c.absences.filter((a) => !a.justified).length
  const report = c.reports[c.reports.length - 1]
  const last = c.evaluations[0]
  const chapters = (c.programs || []).flatMap((p) => p.chapters)
  const tiles = [
    ['absences', 'absences', 'Absences', open ? open + ' non justifiée' + (open > 1 ? 's' : '') : c.absences.length ? 'Toutes justifiées' : 'Aucune'],
    ['reports', 'reports', 'Bulletin', report ? termName(report.term, report.terms) + ' : ' + avg20(report.avg) : 'Pas encore publié'],
    ['card', 'card', 'Carte', 'Carte scolaire'],
    ['path', 'path', 'Parcours', 'Année par année'],
    ['marks', 'grades', 'Notes', last ? 'Dernière : ' + (last.absent ? 'Abs' : mark(last.value) + '/' + mark(last.max)) : 'Pas encore de note'],
    ['notices', 'notices', 'Devoirs', unread ? plural(unread, 'nouveau', 'nouveaux') : 'Et messages', unread],
    ['program', 'program', 'Programme', chapters.length ? chapters.filter((x) => x.done).length + ' / ' + chapters.length + ' chapitres' : 'De l\'année'],
    ['timetable', 'timetable', 'Horaires', 'De la semaine'],
    ...(c.fees ? [['fees', 'fees', 'Frais', 'Et paiements']] : []),
  ]
  return <>
    <div className="face"><Photo big hash={c.photo_hash} path={'/family/' + c.id + '/photo'} name={c.name} /><b>{c.name}</b><small>{[c.class, c.school.name].filter(Boolean).join(' · ')}</small>
      {c.relation === 'parent' && <PhotoPick key={c.photo_hash ? 'y' : 'n'} again={!!c.photo_hash} busy={busy} onPick={pick} />}</div>
    <Tiles label={'Dossier de ' + c.first_name} items={tiles.map(([key, icon, title, sub, badge]) => ({ key, icon, title, sub, badge, onClick: () => go(key) }))} />
  </>
}

const Parcours = ({ c, toast }) => <Path history={c.history || []} reports={c.reports} toast={toast} />

function Program({ c }) {
  const list = c.courses.map((x) => ({ ...x, chapters: (c.programs || []).find((p) => p.course_uid === x.uid)?.chapters || [] })).filter((x) => x.chapters.length)
  if (!list.length) return <Empty>L'école n'a pas encore partagé les programmes.</Empty>
  return <div className="help"><div className="list">{list.map((x) => <details key={x.uid}><summary>{x.subject} <small className="mut">{x.chapters.filter((y) => y.done).length} / {plural(x.chapters.length, 'chapitre')}</small></summary><Chapters list={x.chapters} terms={c.school.terms} /></details>)}</div></div>
}

function Marks({ c }) {
  const [term, setTerm] = useState(() => lastTerm(c))
  const { lines, avg } = averages(c, term)
  const shown = lines.filter((l) => l.evals.length)
  return <>
    <Terms terms={c.school.terms} value={term} onChange={setTerm} />
    <div className="big"><span className="grow"><small>Moyenne provisoire</small><b>{avg20(avg)}</b><small>Le bulletin publié par l'école fait foi.</small></span></div>
    {shown.length === 0 && <Empty>Aucune note au {termName(term, c.school.terms)}.</Empty>}
    {shown.map((l) => <section key={l.uid} className="card">
      <div className="kv"><span><b style={{ textAlign: 'left', display: 'block' }}>{l.subject}</b><small className="mut">{[l.teacher, 'coef. ' + mark(l.coef)].filter(Boolean).join(' · ')}</small></span><b className="num" style={{ fontSize: 22 }}>{avg20(l.avg)}</b></div>
      {l.evals.map((e) => <div className="kv" key={e.uid}><span>{e.title}<br /><small className="mut">{frDate(e.held_on)}{e.weight !== 1 ? ' · compte ×' + mark(e.weight) : ''}</small></span><Mark e={e} /></div>)}
    </section>)}
  </>
}

/** Absences figées dans le bulletin : la période, puis le cumul depuis la rentrée. */
function AbsenceLines({ r }) {
  const a = r.absences
  const text = (x) => plural(x.total, 'absence') + (x.unjustified ? ', dont ' + x.unjustified + ' non justifiée' + (x.unjustified > 1 ? 's' : '') : '') + ' · ' + plural(x.late, 'retard')
  return <>
    <div className="kv"><span>{a.year ? termName(r.term, r.terms) : 'Année'}</span><b>{text(a)}</b></div>
    {a.year && <div className="kv"><span>Depuis la rentrée</span><b>{text(a.year)}</b></div>}
  </>
}

function Timetable({ c }) {
  const lessons = (c.lessons || []).map((l) => ({ ...l, course: c.courses.find((x) => x.uid === l.course_uid) })).filter((l) => l.course).map((l) => ({ ...l, title: l.course.subject, sub: l.course.teacher }))
  return lessons.length ? <Week lessons={lessons} /> : <Empty>L'école n'a pas encore partagé l'emploi du temps.</Empty>
}

function Reports({ c, toast }) {
  if (!c.reports.length) return <Empty>Aucun bulletin publié pour le moment.</Empty>
  return [...c.reports].reverse().map((r) => <section key={r.year + r.term}>
    <h2>{termName(r.term, r.terms)} · {r.year}</h2>
    <div className="big"><span className="grow"><small>Moyenne générale</small><b>{avg20(r.avg)}</b><small>{r.mention} · classe {avg20(r.classAvg)}</small></span><span><small>Rang</small><b>{r.rank}<small style={{ display: 'inline' }}>/{r.ranked}</small></b></span></div>
    <div className="tablewrap"><table><thead><tr><th>Matière</th><th className="n">Coef.</th><th className="n">Moy.</th></tr></thead><tbody>
      {r.lines.map((l) => <tr key={l.subject}><td><b>{l.subject}</b>{l.remark && <small>{l.remark}</small>}</td><td className="n">{mark(l.coef)}</td><td className={'n ' + (l.avg !== null && l.avg < 10 ? 'red' : '')}><b>{avg20(l.avg)}</b></td></tr>)}
    </tbody></table></div>
    <div className="card"><AbsenceLines r={r} /></div>
    {r.annual !== null && <div className="card"><div className="kv"><span>Moyenne annuelle</span><b>{avg20(r.annual)} ({r.annualRank}e)</b></div></div>}
    {r.remark && <div className="card"><small className="mut">Avis du conseil de classe</small><br />{r.remark}</div>}
    <PdfButton toast={toast} className="btn wide dark" run={() => pdf.reports([r])}>Télécharger le bulletin</PdfButton>
  </section>)
}

function Absences({ c, toast }) {
  const [modal, setModal] = useState(null)
  if (!c.absences.length) return <Empty>Aucune absence ni retard.</Empty>
  return <>
    {c.absences.map((a) => <div className="card" key={a.id}>
      <div className="kv"><span><b style={{ textAlign: 'left', display: 'block' }}>{dayLabel(a.day)}</b><small className="mut">{slotName(a.slot)} · {a.kind === 'retard' ? 'retard' : 'absence'}</small></span><span className={'pill ' + (a.justified ? 'ok' : a.parent_reason ? 'wait' : 'no')}>{a.justified ? 'Justifié' : a.parent_reason ? 'Motif donné' : 'Non justifié'}</span></div>
      {a.parent_reason && <p className="hint">{c.relation === 'parent' ? 'Votre motif' : 'Motif du parent'} : {a.parent_reason}</p>}{a.reason && <p className="hint">L'école : {a.reason}</p>}
      {c.relation === 'parent' && !a.justified && <button type="button" className="btn sm out" onClick={() => setModal(a)}>{a.parent_reason ? 'Modifier le motif' : 'Expliquer'}</button>}
    </div>)}
    {modal && <FormSheet title="Expliquer à l'école" text="La direction verra ce motif et décidera de justifier l'absence." initial={{ reason: modal.parent_reason }} submit="Envoyer" fields={[{ k: 'reason', label: 'Motif', type: 'area', max: 200, required: true }]} onClose={() => setModal(null)}
      onSubmit={async (v) => { await store.explainAbsence(c.id, modal.id, v.reason); toast('Motif enregistré. L\'école le reçoit dès qu\'il y a internet.') }} />}
  </>
}

function Notices({ s, c }) {
  const [seen] = useState(s.seenAt) // les nouveaux restent marqués pendant la lecture
  useEffect(() => { store.markRead() }, [])
  if (!c.notices.length) return <Empty>Aucun message.</Empty>
  return c.notices.map((n) => <NoticeCard key={n.uid} n={n} isNew={n.sent_at > seen} path={(h) => '/family/' + c.id + '/images/' + h} />)
}

function Fees({ c, toast }) {
  if (!c.fees) return <Empty>L'école n'a pas partagé ces informations.</Empty>
  const m = { lines: c.fees.lines, ...balance(c.fees.lines, c.fees.payments) }
  if (!m.lines.length && !c.fees.payments.length) return <Empty>L'école n'a pas encore indiqué les frais.</Empty>
  const cash = c.fees.payments.filter((p) => p.method !== 'remise')
  return <>
    <div className="card"><Lines m={m} /></div>
    <h2>Paiements reçus par l'école</h2>
    {cash.length === 0 && <Empty>Aucun paiement enregistré.</Empty>}
    {cash.map((p) => <div className="item" key={p.uid}><span className="grow"><b>{money(p.amount)}</b><small>{frDate(p.paid_on)} · {METHODS[p.method]} · {p.number}</small></span>
      <PdfButton toast={toast} className="btn sm out" run={() => pdf.receipt({ school: c.school, payment: p, name: c.name, class: c.class, matricule: c.matricule, left: m.left })}>Reçu</PdfButton></div>)}
    <p className="hint">Une erreur ? Contactez l'école{c.school.phone ? ' au ' + c.school.phone : ''}.</p>
  </>
}

function Card({ c, toast }) {
  const [drop, setDrop] = useState(false)
  const [view, setView] = useState(false)
  return <>
    <div className="idcard"><Photo big hash={c.photo_hash} path={'/family/' + c.id + '/photo'} name={c.name} /><div><b>{c.name}</b><small>{c.school.name}</small><small>Classe : {c.class || '—'} · {c.school.year}</small><small>Matricule : {c.matricule || '—'}</small>{c.birth_date && <small>Né(e) le {frDate(c.birth_date)}</small>}</div></div>
    <button type="button" className="btn wide dark" onClick={() => setView(true)}>Voir la carte</button>
    {view && <CardPreview people={[{ ...c, path: '/family/' + c.id + '/photo' }]} name={'Carte ' + c.name} toast={toast} onClose={() => setView(false)} />}
    <div className="card"><div className="kv"><span>Absences et retards</span><b>{plural(c.absences.length, 'signalement')}</b></div><div className="kv"><span>Téléphone de l'école</span><b>{c.school.phone || '—'}</b></div></div>
    <button type="button" className="linkbtn red" onClick={() => setDrop(true)}>Retirer cet élève de mon compte</button>
    {drop && <Confirm title={'Retirer ' + c.first_name + ' ?'} danger submit="Retirer" text="Vous ne verrez plus sa scolarité. L'école garde ses données ; le code permettra de le rajouter." onClose={() => setDrop(false)} onSubmit={() => store.unlinkChild(c.id)} />}
  </>
}
