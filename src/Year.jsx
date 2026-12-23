// Passage à l'année suivante : la direction décide pour chaque élève, le serveur applique tout d'un coup.
import { useState } from 'react'
import * as store from './store'
import { Pick, Table } from './Table.jsx'
import { Confirm, Empty, Seg, avg20, plural, termName } from './ui.jsx'

const { studentName, studentsOf } = store
const OUT = 'out'
const NEXT = [['6e', '5e'], ['5e', '4e'], ['4e', '3e'], ['3e', '2nde'], ['2nde', '1re'], ['1re', 'Tle']]

/** Classe du niveau suivant, avec la même lettre si elle existe : 6e A → 5e A. */
function guess(classes, c) {
  const step = NEXT.find(([a]) => c.name.toLowerCase().startsWith(a.toLowerCase()))
  if (!step) return ''
  const up = classes.filter((x) => x.name.toLowerCase().startsWith(step[1].toLowerCase()))
  const letter = c.name.trim().slice(-1).toLowerCase()
  return (up.find((x) => x.name.trim().slice(-1).toLowerCase() === letter) || up[0])?.uid || ''
}

export function YearView({ s, school, toast, go }) {
  const KEY = 'cartable241.passage.' + school.id + '.' + school.year
  const [moves, setMoves] = useState(() => { try { return JSON.parse(localStorage.getItem(KEY)) || {} } catch { return {} } })
  const [cls, setCls] = useState(s.data.classes[0]?.uid || '')
  const [targets, setTargets] = useState({})
  const [modal, setModal] = useState(null)
  const next = school.year.split('-').map((y) => Number(y) + 1).join('-')
  const all = s.data.students.filter((x) => store.find('classes', x.class_uid))
  const valid = (x) => (moves[x.uid] === OUT || store.find('classes', moves[x.uid]) ? moves[x.uid] : '')
  const waiting = all.filter((x) => !valid(x)).length
  const last = new Map(s.data.reports.filter((r) => r.data?.year === school.year && r.term === school.terms).map((r) => [r.student_uid, r.data]))
  const missing = s.data.classes.filter((c) => studentsOf(c.uid).length && !studentsOf(c.uid).some((x) => last.has(x.uid)))
  const list = studentsOf(cls)
  const klass = store.find('classes', cls)
  function put(values) {
    const merged = { ...moves, ...values }
    setMoves(merged)
    try { localStorage.setItem(KEY, JSON.stringify(merged)) } catch { /* gardé seulement à l'écran */ }
  }
  if (!klass) return <Empty>Créez d'abord les classes de l'école.</Empty>
  const target = targets[cls] ?? guess(s.data.classes, klass)
  const annual = (x) => last.get(x.uid)?.annual ?? null
  return <>
    <p className="hint" style={{ marginTop: 0 }}>Faites-le une seule fois, en fin d'année. Choisissez la classe de chaque élève pour {next}, puis validez en bas de page.</p>
    {missing.length > 0 && <div className="found"><b>L'année n'est pas terminée.</b> Bulletins du {termName(school.terms, school.terms)} non publiés pour : {missing.map((c) => c.name).join(', ')}. <button type="button" className="rowlink" style={{ textDecoration: 'underline' }} onClick={() => go('reports')}>Ouvrir les bulletins</button></div>}
    <Seg label="Classe actuelle" value={cls} onChange={setCls} options={s.data.classes.map((c) => { const n = studentsOf(c.uid).filter((x) => !valid(x)).length; return [c.uid, c.name + (n ? ' (' + n + ')' : ' ✓')] })} />
    <div className="bar"><span>Les admis de {klass.name} vont en</span><Pick label="Classe des admis" value={target} onChange={(v) => setTargets({ ...targets, [cls]: v })} options={[['', 'Choisir…'], ...s.data.classes.map((c) => [c.uid, c.name]), [OUT, 'Quittent l\'école']]} />
      <div className="baract"><button type="button" className="btn dark" disabled={!target || !list.length} onClick={() => put(Object.fromEntries(list.map((x) => [x.uid, annual(x) !== null && annual(x) < 10 ? cls : target])))}>Proposer pour toute la classe</button></div></div>
    <p className="hint">La proposition fait redoubler les élèves sous 10 de moyenne annuelle. Vous pouvez changer chaque ligne.</p>
    <Table label="Décisions" rows={list} unit={['élève']} empty="Aucun élève dans cette classe." cols={[{ label: 'Élève', cell: (x) => <b>{studentName(x)}</b>, sort: studentName }, { label: 'Moyenne annuelle', num: true, cell: (x) => <span className={annual(x) !== null && annual(x) < 10 ? 'red' : ''}>{avg20(annual(x))}</span>, sort: annual },
      { label: 'Année ' + next, cell: (x) => <Pick label={'Décision pour ' + studentName(x)} value={valid(x)} onChange={(v) => put({ [x.uid]: v })} options={[['', 'À décider'], ...s.data.classes.map((c) => [c.uid, c.uid === cls ? 'Redouble (' + c.name + ')' : 'Passe en ' + c.name]), [OUT, 'Quitte l\'école']]} /> }]} />
    <div className="actions"><button type="button" className="btn dark" disabled={waiting > 0 || !all.length} onClick={() => setModal('go')}>Passer à l'année {next}</button></div>
    {waiting > 0 && <p className="hint">Encore {plural(waiting, 'élève')} à décider, toutes classes confondues.</p>}
    {modal && <Confirm title={'Passer à ' + next + ' ?'} danger submit="Passer à l'année suivante" onClose={() => setModal(null)}
      text={(missing.length ? 'Attention, des bulletins de fin d\'année manquent. ' : '') + plural(all.filter((x) => valid(x) === x.class_uid).length, 'élève redouble', 'élèves redoublent') + ', ' + plural(all.filter((x) => valid(x) === OUT).length, 'part', 'partent') + '. Les notes repartent à zéro, les anciens bulletins restent sur la fiche des élèves, les restes à payer sont reportés et les frais sont repris pour ' + next + '. Vous ne pourrez pas revenir en arrière.'}
      onSubmit={async () => {
        await store.nextYear(school.year, Object.fromEntries(all.map((x) => [x.uid, valid(x)])))
        try { localStorage.removeItem(KEY) } catch { /* sans importance */ }
        toast('Bienvenue dans l\'année ' + next + '. Vérifiez les frais et l\'emploi du temps.')
        go('home')
      }} />}
  </>
}
