// Parents d'une classe ou de toute l'école : qui sont les parents, combien d'enfants ils ont, et leur code.
import { useState } from 'react'
import * as store from './store'
import { FormSheet, Sheet, plural, shareText } from './ui.jsx'
import { Table } from './Table.jsx'
import { parentFields, parentsOf, saveStudent } from './parents'

const { className, studentName } = store
const Access = ({ n }) => <span className={'pill ' + (n ? 'ok' : '')}>{n ? plural(n, 'parent connecté', 'parents connectés') : 'Pas connectée'}</span>

export function ParentsTab({ uid, go, school, toast, tools, action }) {
  const [open, setOpen] = useState(null)
  const [edit, setEdit] = useState(null)
  const rows = parentsOf(uid)
  const missing = rows.filter((p) => !p.name && !p.phone).length
  const p = open && rows.find((r) => r.children.some((c) => c.uid === open))
  return <>
    {missing > 0 && <div className="found" style={{ marginTop: 0 }}>{plural(missing, 'élève', 'élèves')} sans parent. Touchez la ligne pour ajouter son téléphone.</div>}
    <Table label="Parents" rows={rows} tools={tools} action={action} unit={['famille']} onOpen={(r) => setOpen(r.student.uid)} empty={uid ? 'Aucun élève dans cette classe.' : 'Aucun élève dans l\'établissement.'}
      search={(r) => [r.name, r.phone, ...r.children.map(studentName)].join(' ')} placeholder="Parent, téléphone ou enfant"
      cols={[
        { label: 'Parent', cell: (r) => r.name || (r.phone ? 'Sans nom' : 'À renseigner'), sort: (r) => r.name },
        { label: 'Téléphone', cell: (r) => r.phone || '—', sort: (r) => r.phone }, { label: 'Code', cell: (r) => <span className="code">{r.code || '—'}</span> },
        { label: 'Enfants', num: true, cell: (r) => r.children.length, sort: (r) => r.children.length },
        { label: 'Noms', cell: (r) => r.children.map((c) => studentName(c) + (c.class_uid === uid ? '' : ' (' + (className(c.class_uid) || 'sans classe') + ')')).join(', '), sort: (r) => studentName(r.student) },
        { label: 'Famille', cell: (r) => <Access n={r.connected} />, sort: (r) => r.connected },
      ]} />
    {p && !edit && <Sheet title={p.name || 'Parent à renseigner'} onClose={() => setOpen(null)}>
      <div className="kv"><span>Téléphone</span><b>{p.phone ? <a href={'tel:' + p.phone.replace(/[^\d+]/g, '')}>{p.phone}</a> : '—'}</b></div>
      {p.email && <div className="kv"><span>E-mail</span><b style={{ overflowWrap: 'anywhere' }}>{p.email}</b></div>}
      <div className="kv"><span>Accès</span><Access n={p.connected} /></div>
      <h4>{plural(p.children.length, 'enfant')}</h4>
      {p.children.map((c) => <div className="kv" key={c.uid}><button type="button" className="rowlink" onClick={() => go('studentcfg', { student: c.uid })}>{studentName(c)}</button><b style={{ flex: 'none' }}>{className(c.class_uid) || 'Sans classe'}</b></div>)}
      <div className="kv"><span>Code parent</span><b className="code">{p.code || 'Arrive avec internet'}</b></div>
      {p.children.length > 1 && <p className="hint">Ce code ouvre tous ses enfants.</p>}
      <div className="btns"><button type="button" className="btn out" onClick={() => setEdit(p.student)}>{p.phone ? 'Modifier' : 'Ajouter le parent'}</button>
        <button type="button" className="btn dark" disabled={!p.code} onClick={() => shareText('Cartable241 – ' + school.name + '\nSuivez la scolarité de ' + p.children.map(studentName).join(', ') + ' : installez Cartable241, touchez « Se connecter » et entrez le code ' + p.code, toast)}>Partager le code</button></div>
      <button type="button" className="linkbtn" onClick={() => setOpen(null)}>Fermer</button>
    </Sheet>}
    {edit && <FormSheet title={edit.parent_phone ? 'Modifier le parent' : 'Parent de ' + studentName(edit)} initial={{ parent_phone: edit.parent_phone, parent_name: edit.parent_name, parent_email: edit.parent_email }} onClose={() => setEdit(null)}
      text={p?.children.length > 1 ? 'Le changement vaut pour tous ses enfants.' : null} fields={parentFields(edit).filter((f) => f.k !== 'parent_for')}
      onSubmit={(v) => saveStudent({ ...edit, ...v, parent_for: 'all' }, edit)} />}
  </>
}
