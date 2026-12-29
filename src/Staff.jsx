// Personnel et codes d'accès : la direction inscrit un enseignant avec ses matières, puis choisit ses classes et reçoit son code.
import { useState } from 'react'
import * as store from './store'
import { Confirm, FormSheet, Seg, Sheet, shareText } from './ui.jsx'
import { Table } from './Table.jsx'
import { classFields, classValues, classesOf, needsClasses, saveClasses, saveStaff, subjectsOf, teaching } from './teachers'

const ROLES = { direction: 'Direction', censeur: 'Censeur' }

export function StaffView({ s, go, school, toast }) {
  const [modal, setModal] = useState(null)
  const [classes, setClasses] = useState(null) // enseignant dont on choisit les classes
  const [code, setCode] = useState(null) // uid de la personne dont on montre le code
  const [renew, setRenew] = useState(null)
  const [group, setGroup] = useState('all')
  const shown = code && store.find('staff', code)
  const share = (t) => shareText('Cartable241 – ' + school.name + '\nBonjour ' + t.name + ', installez Cartable241, touchez « Se connecter » et entrez le code ' + t.invite_code, toast)
  const ready = s.data.subjects.length > 0 && s.data.classes.length > 0
  const isTeacher = (v) => v.role === 'teacher'
  const people = s.data.staff.filter((t) => group === 'all' || isTeacher(t) === (group === 'teachers'))
  const fields = [
    { k: 'name', label: 'Nom', required: true, max: 60, placeholder: 'Ex : M. Nguema' }, { k: 'phone', label: 'Téléphone', type: 'tel', max: 30 }, { k: 'email', label: 'E-mail (facultatif)', type: 'email', max: 120 },
    ...(modal?.uid === 'owner' ? [] : [
      { k: 'role', label: 'Rôle', options: [['teacher', 'Enseignant : ses classes seulement'], ['censeur', 'Censeur : distribue les codes'], ['direction', 'Direction : accès à tout']] },
      { k: 'subject_uids', type: 'checks', label: 'Ses matières', required: true, show: isTeacher, options: s.data.subjects.map((m) => [m.uid, m.name]) },
    ]),
  ]
  async function submit(v) {
    const row = await saveStaff(v, modal.uid ? modal : null)
    if (row.uid === 'owner') return
    // Une matière sans classe : on enchaîne sur le choix des classes, puis le code s'affiche.
    if (isTeacher(row) && Object.values(classValues(row)).some((l) => !l.length)) setClasses(row)
    else if (!modal.uid) setCode(row.uid)
  }
  return <>
    {!ready && <div className="found" style={{ marginTop: 0 }}><b>Avant d'ajouter un enseignant :</b> {s.data.classes.length ? '' : <button type="button" className="rowlink" style={{ textDecoration: 'underline' }} onClick={() => go('classes')}>créez les classes</button>}{!s.data.classes.length && !s.data.subjects.length && ' et '}{s.data.subjects.length ? '' : <button type="button" className="rowlink" style={{ textDecoration: 'underline' }} onClick={() => go('subjects')}>ajoutez les matières</button>}.</div>}
    <Seg label="Personnel" value={group} onChange={setGroup} options={[['all', 'Tous'], ['teachers', 'Enseignants'], ['admin', 'Administration']]} />
    <Table label="Personnel" rows={people} search={(t) => [t.name, t.phone, ...teaching(t)].join(' ')} placeholder="Nom, matière ou classe" unit={['personne']} onOpen={(t) => setModal({ ...t, subject_uids: subjectsOf(t).map((m) => m.uid) })}
      action={<button className="btn dark" type="button" onClick={() => setModal({ role: ready && group !== 'admin' ? 'teacher' : 'censeur', subject_uids: [] })}>+ Ajouter une personne</button>}
      cols={[{ label: 'Nom', cell: (t) => t.name, sort: (t) => t.name }, { label: 'Rôle', cell: (t) => ROLES[t.role] || 'Enseignant', sort: (t) => t.role },
        { label: 'Matières et classes', cell: (t) => { const l = teaching(t); return l.length ? <span>{l.map((x) => <span key={x} style={{ display: 'block' }}>{x}</span>)}</span> : '—' }, sort: (t) => classesOf(t).length },
        { label: 'Code', cell: (t) => (t.disabled ? <span className="pill wait">Désactivé</span> : needsClasses(t) ? <span className="pill wait">Classes à choisir</span> : t.invite_code ? <span className="code">{t.invite_code}</span> : <span className={'pill ' + (t.joined ? 'ok' : 'wait')}>{t.joined ? 'Connecté' : 'Arrive avec internet'}</span>) },
        { label: 'Actions', act: true, cell: (t) => !t.disabled && <span className="acts">
          {needsClasses(t) ? <button className="btn sm dark" type="button" onClick={() => (subjectsOf(t).length ? setClasses(t) : setModal({ ...t, subject_uids: [] }))}>Générer le code</button>
            : <>{t.role === 'teacher' && t.uid !== 'owner' && subjectsOf(t).length > 0 && <button className="btn sm out" type="button" onClick={() => setClasses(t)}>Classes</button>}
              {t.invite_code && <button className="btn sm dark" type="button" onClick={() => share(t)}>Partager le code</button>}</>}
          {t.uid !== 'owner' && t.joined && <button className="btn sm out" type="button" onClick={() => setRenew(t)}>Couper l'accès</button>}</span> }]} />
    <p className="hint">Le même code sert à chaque connexion. « Couper l'accès » le change.</p>
    {modal && <FormSheet title={modal.uid ? 'Modifier' : 'Ajouter une personne'} initial={modal} fields={fields} onClose={() => setModal(null)} onSubmit={submit}
      deleteLabel="Retirer de l'école" onDelete={modal.uid && modal.uid !== 'owner' && (async () => { await store.save('courses', s.data.courses.filter((c) => c.staff_uid === modal.uid).map((c) => ({ ...c, staff_uid: null }))); await store.remove('staff', modal.uid) })} />}
    {classes && <FormSheet title={'Classes de ' + classes.name} initial={classValues(classes)} fields={classFields(classes)} text="Une classe déjà prise passera à cet enseignant. Les notes restent." submit={classes.joined ? 'Enregistrer' : 'Générer le code'} onClose={() => setClasses(null)}
      onSubmit={async (v) => { await saveClasses(classes, v); if (!classes.joined) setCode(classes.uid) }} />}
    {shown && <Sheet title={'Code de ' + shown.name} onClose={() => setCode(null)}>
      {teaching(shown).map((x) => <p key={x} style={{ margin: 0 }}>{x}</p>)}
      <div className="found" style={{ textAlign: 'center', fontSize: 24 }}>{shown.invite_code ? <span className="code" style={{ fontSize: 26 }}>{shown.invite_code}</span> : s.sync.online && !s.sync.error ? 'Préparation du code…' : <small>Le code arrivera dès que vous aurez internet.</small>}</div>
      <div className="btns"><button type="button" className="btn out" onClick={() => setCode(null)}>Fermer</button><button type="button" className="btn dark" disabled={!shown.invite_code} onClick={() => share(shown)}>Partager le code</button></div>
    </Sheet>}
    {renew && <Confirm title={'Couper l\'accès de ' + renew.name + ' ?'} danger submit="Couper l'accès" text="Son téléphone ne verra plus l'école. Un nouveau code sera créé si vous voulez lui rendre l'accès." onClose={() => setRenew(null)} onSubmit={() => store.renewCodes('staff', renew.uid)} />}
  </>
}
