// Finances de l'école (direction seulement) : frais, paiements, impayés.
import { useState } from 'react'
import * as store from './store'
import * as pdf from './pdf'
import { METHODS, ledger, money, parseMoney, receiptNumber } from './money'
import { Panel, Pick, Table } from './Table.jsx'
import { Empty, FormSheet, PdfButton, frDate, isoDay, shareText } from './ui.jsx'

const { find, studentName, className, studentsOf, save } = store
const classes = (s, all) => [['', all], ...s.data.classes.map((c) => [c.uid, c.name])]
const Add = ({ children, ...p }) => <button className="btn dark" type="button" {...p}>+ {children}</button>
const feeClass = (f) => (f.class_uid ? className(f.class_uid) : 'Toutes les classes')
const nameOf = (p) => { const x = find('students', p.student_uid); return x ? studentName(x) : 'Élève retiré' }
const sum = (list, key) => list.reduce((t, x) => t + x[key], 0)

/** Totaux de l'école. L'argent reçu compte aussi les élèves partis. */
export function totals(s, year) {
  const of = ledger(s.data, year)
  const rows = s.data.students.map(of)
  const cash = sum(s.data.payments.filter((p) => !p.cancelled && p.year === year && p.method !== 'remise'), 'amount')
  return { due: sum(rows, 'due') - sum(rows, 'off'), cash, left: rows.reduce((t, r) => t + Math.max(0, r.left), 0), late: sum(rows, 'late'), lateCount: rows.filter((r) => r.late > 0).length }
}

export function Totals({ s, school }) {
  const t = totals(s, school.year)
  return <div className="kpis">
    <div><b>{money(t.due)}</b><small>à percevoir, remises déduites</small></div>
    <div><b>{money(t.cash)}</b><small>encaissés</small></div>
    <div><b>{money(t.left)}</b><small>reste à payer</small></div>
    <div><b className={t.late ? 'red' : ''}>{money(t.late)}</b><small>en retard</small></div>
  </div>
}

// ------------------------------------------------------------------ frais

export function FeesView({ s, school }) {
  const [modal, setModal] = useState(null)
  const carried = sum(s.data.fees.filter((f) => f.year === school.year && f.student_uid), 'amount')
  const count = (f) => (f.class_uid ? studentsOf(f.class_uid).length : s.data.students.filter((x) => x.class_uid).length)
  return <>
    <Totals s={s} school={school} />
    <Table label="Frais de scolarité" rows={s.data.fees.filter((f) => f.year === school.year && !f.student_uid)} search={(f) => f.name + ' ' + feeClass(f)} placeholder="Frais ou classe" unit={['ligne de frais', 'lignes de frais']} onOpen={(f) => setModal({ ...f, amount: String(f.amount) })}
      action={<Add onClick={() => setModal({})}>Ajouter des frais</Add>} empty="Aucun frais pour cette année. Ajoutez par exemple l'inscription, puis chaque tranche avec sa date limite."
      cols={[{ label: 'Frais', cell: (f) => f.name, sort: (f) => f.name }, { label: 'Classe', cell: feeClass, sort: feeClass }, { label: 'Date limite', cell: (f) => (f.due_on ? frDate(f.due_on) : '—'), sort: (f) => f.due_on },
        { label: 'Montant par élève', num: true, cell: (f) => money(f.amount), sort: (f) => f.amount }, { label: 'Élèves', num: true, cell: count, sort: count }, { label: 'Total', num: true, cell: (f) => <b>{money(f.amount * count(f))}</b>, sort: (f) => f.amount * count(f) }]} />
    {carried > 0 && <p className="hint">S'y ajoutent {money(carried)} de restes à payer des années passées, visibles sur la fiche des élèves.</p>}
    <p className="hint">Année {school.year}. Pour un paiement en plusieurs fois, ajoutez une ligne par tranche.</p>
    {modal && <FormSheet title={modal.uid ? 'Modifier les frais' : 'Ajouter des frais'} initial={modal} onClose={() => setModal(null)}
      fields={[{ k: 'name', label: 'Nom', required: true, max: 60, placeholder: 'Ex : Inscription, 1re tranche' }, { k: 'class_uid', label: 'Classe', options: s.data.classes.map((c) => [c.uid, c.name]), empty: 'Toutes les classes' },
        { k: 'amount', label: 'Montant par élève (FCFA)', inputMode: 'numeric', required: true, max: 12, placeholder: 'Ex : 50 000' }, { k: 'due_on', label: 'Date limite de paiement', type: 'date' }]}
      onSubmit={(v) => {
        const amount = parseMoney(v.amount)
        if (!(amount >= 1 && amount <= 100000000)) throw new Error('Écrivez le montant en chiffres, par exemple 50 000.')
        return save('fees', { uid: modal.uid || store.newUid('f'), name: v.name, class_uid: v.class_uid || null, amount, due_on: v.due_on || null, year: modal.year || school.year })
      }}
      onDelete={modal.uid && (() => store.remove('fees', modal.uid))} />}
  </>
}

// ------------------------------------------------------------------ paiements

/** Fenêtre d'encaissement. « student » : élève déjà choisi. */
export function PayForm({ s, school, student, toast, onClose }) {
  const of = ledger(s.data, school.year)
  const pick = student ? [] : [{ k: 'class_uid', label: 'Classe', options: s.data.classes.map((c) => [c.uid, c.name]), empty: 'Choisir…', required: true, resets: 'student_uid' },
    { k: 'student_uid', label: 'Élève', required: true, disabled: (v) => !v.class_uid, empty: (v) => (v.class_uid ? 'Choisir…' : 'Choisissez d\'abord la classe'), options: (v) => (v.class_uid ? studentsOf(v.class_uid) : []).map((x) => [x.uid, studentName(x) + ' (reste ' + money(of(x).left) + ')']) }]
  return <FormSheet title={student ? 'Paiement de ' + studentName(student) : 'Enregistrer un paiement'} text={student && 'Reste à payer : ' + money(of(student).left)} submit="Enregistrer" onClose={onClose}
    initial={{ method: 'especes', paid_on: isoDay() }}
    fields={[...pick, { k: 'amount', label: 'Montant (FCFA)', inputMode: 'numeric', required: true, max: 12, placeholder: 'Ex : 50 000' }, { k: 'method', label: 'Moyen de paiement', options: Object.entries(METHODS) },
      { k: 'paid_on', label: 'Date', type: 'date', required: true }, { k: 'reference', label: 'Référence (facultatif)', max: 60, placeholder: 'N° de transaction ou de chèque' }]}
    onSubmit={async (v) => {
      const x = student || find('students', v.student_uid)
      const { left, due } = of(x)
      const amount = parseMoney(v.amount)
      if (!(amount >= 1)) throw new Error('Écrivez le montant en chiffres, par exemple 50 000.')
      if (!due) throw new Error('Ajoutez d\'abord les frais de cette classe dans « Frais ».')
      if (amount > left) throw new Error(left > 0 ? 'Ce montant dépasse le reste à payer : ' + money(left) + '.' : 'Cet élève n\'a plus rien à payer.')
      if (v.paid_on > isoDay()) throw new Error('La date du paiement est dans le futur.')
      const me = store.current().staff
      await save('payments', { uid: store.newUid('p'), student_uid: x.uid, year: school.year, amount, method: v.method, paid_on: v.paid_on, reference: v.reference || null, number: receiptNumber(v.paid_on), cancelled: false, author_uid: me, author_name: find('staff', me)?.name })
      toast((v.method === 'remise' ? 'Remise enregistrée' : 'Paiement enregistré') + '. Reste à payer : ' + money(left - amount) + '.')
    }} />
}

/** Reçu pour la famille : le reste à payer est celui du jour de l'impression. */
export function receiptOf(s, school, p) {
  const x = find('students', p.student_uid)
  return { school, payment: p, name: nameOf(p), class: x ? className(x.class_uid) : null, matricule: x?.matricule, left: x && p.year === school.year ? ledger(s.data, school.year)(x).left : null }
}

export function PaymentTable({ s, school, rows, toast, hideName, tools, action }) {
  const [cancel, setCancel] = useState(null)
  const cls = (p) => className(find('students', p.student_uid)?.class_uid)
  return <>
    <Table label="Paiements" rows={rows} tools={tools} action={action} search={hideName ? null : (p) => [nameOf(p), cls(p), p.number, p.reference].join(' ')} placeholder="Élève ou n° de reçu" unit={['paiement']} empty="Aucun paiement."
      cols={[...(hideName ? [] : [{ label: 'Élève', cell: (p) => <b>{nameOf(p)}</b>, sort: nameOf }, { label: 'Classe', cell: cls, sort: cls }]),
        { label: 'Date', cell: (p) => frDate(p.paid_on), sort: (p) => p.paid_on }, { label: 'Montant', num: true, cell: (p) => <b style={p.cancelled ? { textDecoration: 'line-through' } : undefined}>{money(p.amount)}</b>, sort: (p) => p.amount },
        { label: 'Moyen', cell: (p) => <span>{METHODS[p.method]}{p.reference && <small>{p.reference}</small>}</span>, sort: (p) => METHODS[p.method] }, { label: 'N° de reçu', cell: (p) => p.number },
        { label: 'Reçu par', opt: true, cell: (p) => p.author_name || '—', sort: (p) => p.author_name },
        { label: 'Actions', act: true, cell: (p) => (p.cancelled ? <span><span className="pill no">Annulé</span><small>{p.cancel_reason}</small></span> : <span className="acts">
          {p.method !== 'remise' && <PdfButton toast={toast} className="btn sm out" run={() => pdf.receipt(receiptOf(s, school, p))}>Reçu</PdfButton>}{p.year === school.year && <button type="button" className="btn sm out" onClick={() => setCancel(p)}>Annuler</button>}</span>) }]} />
    {cancel && <FormSheet title="Annuler ce paiement ?" danger submit="Annuler le paiement" text={nameOf(cancel) + ', ' + money(cancel.amount) + '. Il restera visible dans la liste, barré. L\'annulation est définitive.'} fields={[{ k: 'reason', label: 'Motif', required: true, max: 200, placeholder: 'Ex : erreur de montant' }]} onClose={() => setCancel(null)}
      onSubmit={async (v) => { await save('payments', { uid: cancel.uid, cancelled: true, cancel_reason: v.reason }); toast('Paiement annulé.') }} />}
  </>
}

const MONTH = (m) => { const t = new Date(m + '-15T12:00').toLocaleDateString('fr-FR', { month: 'long', year: 'numeric' }); return t.charAt(0).toUpperCase() + t.slice(1) }

export function PaymentsView({ s, school, toast }) {
  const [pay, setPay] = useState(false)
  const [f, setF] = useState({ cls: '', method: '', when: '' })
  const set = (k) => (v) => setF((o) => ({ ...o, [k]: v }))
  const months = [...new Set(s.data.payments.map((p) => p.paid_on.slice(0, 7)))].sort().reverse()
  const rows = s.data.payments.filter((p) => (!f.cls || find('students', p.student_uid)?.class_uid === f.cls) && (!f.method || p.method === f.method) && p.paid_on.startsWith(f.when))
  const cash = rows.filter((p) => !p.cancelled && p.method !== 'remise')
  const title = 'Paiements' + (f.when ? ' : ' + (f.when.length === 10 ? frDate(f.when) : MONTH(f.when)) : '')
  return <>
    <div className="big"><div className="grow"><small>Argent reçu, selon les filtres ci-dessous</small><b>{money(sum(cash, 'amount'))}</b></div>
      <PdfButton toast={toast} className="btn sm" run={() => pdf.table(school, title, ['Date', 'N° de reçu', 'Élève', 'Classe', 'Moyen', 'Reçu par', 'Montant'], cash.map((p) => [frDate(p.paid_on), p.number, nameOf(p), className(find('students', p.student_uid)?.class_uid), METHODS[p.method], p.author_name, money(p.amount)]), ['Total', '', '', '', '', '', money(sum(cash, 'amount'))])}>Journal en PDF</PdfButton></div>
    <PaymentTable s={s} school={school} rows={rows} toast={toast} action={<Add onClick={() => setPay(true)}>Enregistrer un paiement</Add>}
      tools={<><Pick label="Période" value={f.when} onChange={set('when')} options={[['', 'Toutes les dates'], [isoDay(), 'Aujourd\'hui'], ...months.map((m) => [m, MONTH(m)])]} /><Pick label="Classe" value={f.cls} onChange={set('cls')} options={classes(s, 'Toutes les classes')} />
        <Pick label="Moyen de paiement" value={f.method} onChange={set('method')} options={[['', 'Tous les moyens'], ...Object.entries(METHODS)]} /></>} />
    {pay && <PayForm s={s} school={school} toast={toast} onClose={() => setPay(false)} />}
  </>
}

// ------------------------------------------------------------------ impayés

export function UnpaidView({ s, school, go, toast }) {
  const [cls, setCls] = useState('')
  const [only, setOnly] = useState('late')
  const [pay, setPay] = useState(null)
  const of = ledger(s.data, school.year)
  const rows = s.data.students.filter((x) => !cls || x.class_uid === cls).map((x) => ({ ...x, m: of(x) })).filter((x) => (only === 'late' ? x.m.late > 0 : x.m.left > 0))
  const key = only === 'late' ? 'late' : 'left'
  const total = rows.reduce((t, x) => t + x.m[key], 0)
  const remind = (x) => shareText(school.name + '\nBonjour, il reste ' + money(x.m.left) + ' à payer pour la scolarité ' + school.year + ' de ' + studentName(x) + (x.m.late ? ', dont ' + money(x.m.late) + ' en retard' : '') + '. Merci de passer à l\'école ou de nous contacter' + (school.phone ? ' au ' + school.phone : '') + '.', toast)
  return <>
    <div className="big"><div className="grow"><small>{only === 'late' ? 'Total en retard' : 'Total restant à payer'}</small><b>{money(total)}</b></div>
      {rows.length > 0 && <PdfButton toast={toast} className="btn sm" run={() => pdf.table(school, (only === 'late' ? 'Paiements en retard' : 'Restes à payer') + (cls ? ' : ' + className(cls) : ''), ['Élève', 'Matricule', 'Classe', 'À payer', 'Payé', 'Reste', 'En retard'], rows.map((x) => [studentName(x), x.matricule, className(x.class_uid), money(x.m.due - x.m.off), money(x.m.paid), money(x.m.left), money(x.m.late)]), ['Total', '', '', ...[(m) => m.due - m.off, (m) => m.paid, (m) => m.left, (m) => m.late].map((get) => money(rows.reduce((t, x) => t + get(x.m), 0)))])}>Liste en PDF</PdfButton>}</div>
    <Table label="Impayés" rows={rows} unit={['élève']} search={(x) => [studentName(x), x.matricule, className(x.class_uid)].join(' ')} placeholder="Nom, matricule ou classe" onOpen={(x) => go('student', { student: x.uid })}
      empty={only === 'late' ? 'Aucun retard de paiement.' : 'Tous les frais sont payés.'}
      tools={<><Pick label="Situation" value={only} onChange={setOnly} options={[['late', 'En retard'], ['left', 'Tous les restes à payer']]} /><Pick label="Classe" value={cls} onChange={setCls} options={classes(s, 'Toutes les classes')} /></>}
      cols={[{ label: 'Élève', cell: studentName, sort: studentName }, { label: 'Classe', cell: (x) => className(x.class_uid), sort: (x) => className(x.class_uid) }, { label: 'À payer', num: true, opt: true, cell: (x) => money(x.m.due - x.m.off), sort: (x) => x.m.due - x.m.off },
        { label: 'Payé', num: true, cell: (x) => money(x.m.paid), sort: (x) => x.m.paid }, { label: 'Reste', num: true, cell: (x) => <b>{money(x.m.left)}</b>, sort: (x) => x.m.left }, { label: 'En retard', num: true, cell: (x) => <span className={x.m.late ? 'red' : ''}>{money(x.m.late)}</span>, sort: (x) => x.m.late },
        { label: 'Actions', act: true, cell: (x) => <span className="acts"><button type="button" className="btn sm dark" onClick={() => setPay(x)}>Encaisser</button><button type="button" className="btn sm out" onClick={() => remind(x)}>Relancer</button></span> }]} />
    {pay && <PayForm s={s} school={school} student={pay} toast={toast} onClose={() => setPay(null)} />}
  </>
}

// ------------------------------------------------------------------ fiche élève et tableau de bord

export function StudentFees({ s, school, x, toast }) {
  const [pay, setPay] = useState(false)
  const m = ledger(s.data, school.year)(x)
  return <Panel title="Scolarité à payer" link={m.left > 0 ? 'Encaisser' : null} onLink={() => setPay(true)}>
    {m.lines.length === 0 ? <Empty>Aucun frais pour cette classe.</Empty> : <Lines m={m} />}
    {pay && <PayForm s={s} school={school} student={x} toast={toast} onClose={() => setPay(false)} />}
  </Panel>
}

export function Lines({ m }) {
  return <>
    {m.lines.map((l) => <div className="kv" key={l.uid}><span>{l.name}{l.due_on && <><br /><small className="mut">avant le {frDate(l.due_on)}</small></>}</span><span>{money(l.amount)}</span></div>)}
    {m.off > 0 && <div className="kv"><span>Remise ou bourse</span><span>- {money(m.off)}</span></div>}
    <div className="kv"><span>Déjà payé</span><b className="good">{money(m.paid)}</b></div>
    <div className="kv"><span>{m.left < 0 ? 'Trop-perçu' : 'Reste à payer'}{m.late > 0 && <><br /><small className="red">dont {money(m.late)} en retard</small></>}</span><b>{money(Math.abs(m.left))}</b></div>
  </>
}

export function FeesPanel({ s, school, go }) {
  const t = totals(s, school.year)
  const rate = t.due > 0 ? Math.min(100, Math.round((1 - t.left / t.due) * 100)) : 0
  return <Panel title="Frais de scolarité" link={t.due ? 'Voir les impayés' : 'Fixer les frais'} onLink={() => go(t.due ? 'unpaid' : 'fees')}>
    {t.due === 0 ? <Empty>Aucun frais fixé pour cette année.</Empty> : <>
      <div className="kv"><span>Encaissés</span><b>{money(t.cash)}</b></div>
      <div className="kv"><span>Reste à payer</span><b>{money(t.left)}</b></div>
      <div className="kv"><span>En retard</span><b className={t.late ? 'red' : ''}>{money(t.late)}{t.lateCount > 0 && ' (' + t.lateCount + (t.lateCount > 1 ? ' élèves)' : ' élève)')}</b></div>
      <span className="meter" style={{ marginTop: 10 }} role="img" aria-label={rate + ' % payés'}><i style={{ width: rate + '%' }} /></span><small className="mut">{rate} % payés</small>
    </>}
  </Panel>
}
