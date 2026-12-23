// Espace famille : le parent suit ses enfants, l'élève suit sa propre scolarité.
// Lecture seule (sauf le motif d'une absence), disponible hors ligne.
import { useEffect, useState } from 'react'
import * as store from './store'
import * as pdf from './pdf'
import { average, general } from './calc'
import { NoticeCard } from './Notice.jsx'
import { Confirm, Empty, FormSheet, PdfButton, Photo, Seg, Terms, avg20, dayLabel, frDate, mark, plural, slotName, termName } from './ui.jsx'

export default function FamilySpace({ s, page, go, header, account, toast }) {
  const [id, setId] = useState(null)
  const child = s.family.find((c) => c.id === id) || s.family[0]
  const unread = (child?.notices || []).filter((n) => n.sent_at > s.seenAt).length
  const items = [
    { key: 'home', icon: '🏠', label: 'Accueil' }, { key: 'marks', icon: '📝', label: 'Notes' }, { key: 'reports', icon: '🎓', label: 'Bulletins' },
    { key: 'absences', icon: '📅', label: 'Absences' }, { key: 'notices', icon: '📣', label: 'Devoirs et messages', badge: unread }, { key: 'card', icon: '🪪', label: 'Carte scolaire' },
  ]
  const titles = { home: child?.name || 'Cartable241', marks: 'Notes', reports: 'Bulletins', absences: 'Absences', notices: 'Devoirs et messages', card: 'Carte scolaire', account: 'Mon compte' }
  const View = { home: Home, marks: Marks, reports: Reports, absences: Absences, notices: Notices, card: Card }[page.view]
  return <>
    {header({ title: titles[page.view], sub: child && (page.view === 'home' ? [child.class, child.school.name].filter(Boolean).join(' · ') : child.name), items, badge: unread })}
    {page.view === 'account' ? account : <main className="pad">
      {s.family.length > 1 && <Seg label="Enfant" value={child.id} onChange={setId} options={s.family.map((c) => [c.id, c.first_name])} />}
      {child ? <View key={child.id} s={s} c={child} go={go} toast={toast} unread={unread} /> : <Empty>{s.sync.running ? 'Chargement…' : s.sync.error || 'Aucun élève rattaché. Ajoutez un code dans « Mon compte ».'}</Empty>}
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
const EvalRow = ({ c, e }) => <div className="item"><span className="grow"><b>{c.courses.find((x) => x.uid === e.course_uid)?.subject}</b><small>{e.title} · {frDate(e.held_on)}</small></span><Mark e={e} /></div>

function Home({ c, go, unread }) {
  const term = lastTerm(c)
  const open = c.absences.filter((a) => !a.justified).length
  const report = c.reports[c.reports.length - 1]
  return <>
    <button type="button" className="big" style={{ width: '100%', textAlign: 'left' }} onClick={() => go('marks')}>
      <Photo big hash={c.photo_hash} path={'/family/' + c.id + '/photo'} name={c.name} />
      <span className="grow"><small>Moyenne provisoire du {termName(term, c.school.terms)}</small><b>{avg20(averages(c, term).avg)}</b></span>
    </button>
    <div className="kpis">
      <button type="button" onClick={() => go('absences')}><b className={open ? 'red' : ''}>{open}</b><small>non justifiées</small></button>
      <button type="button" onClick={() => go('notices')}><b>{unread}</b><small>nouveaux messages</small></button>
      <button type="button" onClick={() => go('reports')}><b>{c.reports.length}</b><small>bulletins</small></button>
    </div>
    {report && <button type="button" className="item" onClick={() => go('reports')}><span className="ico">🎓</span><span className="grow"><b>Bulletin du {termName(report.term, report.terms)}</b><small>Rang {report.rank} sur {report.ranked} · {report.mention}</small></span><span className="num">{avg20(report.avg)}</span></button>}
    <h2>Dernières notes</h2>
    {c.evaluations.length === 0 ? <Empty>Pas encore de note.</Empty> : c.evaluations.slice(0, 5).map((e) => <EvalRow key={e.uid} c={c} e={e} />)}
  </>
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

function Reports({ c, toast }) {
  if (!c.reports.length) return <Empty>Aucun bulletin publié pour le moment.</Empty>
  return [...c.reports].reverse().map((r) => <section key={r.year + r.term}>
    <h2>{termName(r.term, r.terms)} · {r.year}</h2>
    <div className="big"><span className="grow"><small>Moyenne générale</small><b>{avg20(r.avg)}</b><small>{r.mention} · classe {avg20(r.classAvg)}</small></span><span><small>Rang</small><b>{r.rank}<small style={{ display: 'inline' }}>/{r.ranked}</small></b></span></div>
    <div className="tablewrap"><table><thead><tr><th>Matière</th><th className="n">Coef.</th><th className="n">Moy.</th></tr></thead><tbody>
      {r.lines.map((l) => <tr key={l.subject}><td><b>{l.subject}</b>{l.remark && <small>{l.remark}</small>}</td><td className="n">{mark(l.coef)}</td><td className={'n ' + (l.avg !== null && l.avg < 10 ? 'red' : '')}><b>{avg20(l.avg)}</b></td></tr>)}
    </tbody></table></div>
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
  return c.notices.map((n) => <NoticeCard key={n.uid} n={n} isNew={n.sent_at > seen} />)
}

function Card({ c, toast }) {
  const [drop, setDrop] = useState(false)
  return <>
    <div className="idcard"><Photo big hash={c.photo_hash} path={'/family/' + c.id + '/photo'} name={c.name} /><div><b>{c.name}</b><small>{c.school.name}</small><small>Classe : {c.class || '—'} · {c.school.year}</small><small>Matricule : {c.matricule || '—'}</small>{c.birth_date && <small>Né(e) le {frDate(c.birth_date)}</small>}</div></div>
    <PdfButton toast={toast} className="btn wide dark" run={() => pdf.familyCard(c)}>Carte en PDF</PdfButton>
    <div className="card"><div className="kv"><span>Absences et retards</span><b>{plural(c.absences.length, 'signalement')}</b></div><div className="kv"><span>Téléphone de l'école</span><b>{c.school.phone || '—'}</b></div></div>
    <button type="button" className="linkbtn red" onClick={() => setDrop(true)}>Retirer cet élève de mon compte</button>
    {drop && <Confirm title={'Retirer ' + c.first_name + ' ?'} danger submit="Retirer" text="Vous ne verrez plus sa scolarité. L'école garde ses données ; le code permettra de le rajouter." onClose={() => setDrop(false)} onSubmit={() => store.unlinkChild(c.id)} />}
  </>
}
