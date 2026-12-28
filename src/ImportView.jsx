// Inscrire toute une liste d'élèves : un fichier Excel ou une liste collée, un contrôle, puis l'enregistrement.
import { useMemo, useState } from 'react'
import * as store from './store'
import { deliver } from './files'
import { Icon } from './icons.jsx'
import { readFile, templateFile } from './listFile'
import { COLUMNS, planImport, readList, readText } from './studentList'
import { Pick, Table } from './Table.jsx'
import { frDate, plural } from './ui.jsx'
import { STEP, useBackClose } from './back.jsx'

const XLSX = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
const template = () => deliver('Modele_liste_des_eleves.xlsx', templateFile(), XLSX, 'Enregistrer ou envoyer le modèle')

export function ImportView({ s, go, cls, toast }) {
  const [list, setList] = useState(null)
  const [paste, setPaste] = useState(null)
  const [fallback, setFallback] = useState(cls || '')
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')
  const plan = useMemo(() => list && planImport(list.rows, s.data, fallback || null, store.newUid), [list, s.data, fallback])

  useBackClose(() => setPaste(null), paste !== null, STEP)
  useBackClose(() => { setList(null); setErr('') }, !!list, STEP)

  async function run(fn) {
    setErr('')
    setBusy(true)
    try { await fn() } catch (e) { setErr(e.message || 'Ce fichier n\'a pas pu être lu.') }
    setBusy(false)
  }
  const pick = (e) => {
    const file = e.target.files[0]
    e.target.value = ''
    if (file) run(async () => setList(readList(await readFile(file))))
  }
  const confirm = () => run(async () => {
    const top = Math.max(0, ...s.data.classes.map((c) => c.position))
    if (plan.created.length) await store.save('classes', plan.created.map((c, i) => ({ ...c, level: null, position: top + 1 + i })))
    await store.save('students', [...plan.added, ...plan.completed])
    toast([plan.added.length && plural(plan.added.length, 'élève inscrit', 'élèves inscrits'), plan.completed.length && plural(plan.completed.length, 'élève complété', 'élèves complétés')].filter(Boolean).join(', ') + '.')
    go('students')
  })

  if (!list) return <div className="import">
    <ol>
      <li><b>Téléchargez le modèle</b><p className="hint">Seul le nom est obligatoire. Vous pouvez aussi utiliser votre propre fichier Excel, avec un titre en haut de chaque colonne.</p>
        <button type="button" className="btn out" disabled={busy} onClick={() => run(template)}>Télécharger le modèle Excel</button></li>
      <li><b>Remplissez-le</b><p className="hint">{COLUMNS.map(([, title]) => title).join(', ')}. Le même téléphone de parent relie les frères et sœurs.</p></li>
      <li><b>Envoyez votre liste</b><p className="hint">Rien n'est enregistré avant votre accord.</p>
        <label className="btn dark">{busy ? 'Lecture…' : 'Choisir le fichier'}<input type="file" className="sr" disabled={busy} accept={'.xlsx,.csv,.txt,text/csv,text/plain,' + XLSX} onChange={pick} /></label></li>
    </ol>
    <div className="err" role="alert">{err}</div>
    {paste === null ? <button type="button" className="linkbtn" onClick={() => setPaste('')}>Coller la liste</button> : <form onSubmit={(e) => { e.preventDefault(); run(() => setList(readList([readText(paste)]))) }}>
      <label className="lbl" htmlFor="paste">Copiez les lignes dans Excel, avec les titres, puis collez-les ici</label>
      <textarea id="paste" className="field" rows={6} value={paste} onChange={(e) => setPaste(e.target.value)} />
      <button className="btn dark" style={{ marginTop: 10 }} disabled={!paste.trim() || busy}>Lire la liste</button>
    </form>}
  </div>

  const { created, added, completed, same, noClass } = plan
  const names = new Map([...s.data.classes, ...created].map((c) => [c.uid, c.name]))
  const total = added.length + completed.length
  const cell = (k) => ({ cell: (x) => x[k] || '—', sort: (x) => x[k] })
  return <>
    <div className="count big"><span className="grow"><small>Rien n'est encore enregistré</small><b>{plural(added.length, 'élève à inscrire', 'élèves à inscrire')}{completed.length > 0 && ' · ' + completed.length + ' à compléter'}</b></span></div>
    {created.length > 0 && <div className="found"><b>{plural(created.length, 'classe sera créée', 'classes seront créées')} :</b> {created.map((c) => c.name).join(', ')}.</div>}
    {(noClass.length > 0 || (fallback && !cls)) && <div className="found"><b>{noClass.length ? plural(noClass.length, 'élève n\'a pas de classe', 'élèves n\'ont pas de classe') + ' dans la liste.' : 'Classe des élèves sans classe dans la liste :'}</b> <Pick label="Classe de ces élèves" value={fallback} onChange={setFallback} options={[['', 'Ne pas les inscrire'], ...s.data.classes.map((c) => [c.uid, c.name])]} /></div>}
    {same > 0 && <p className="hint">{plural(same, 'ligne déjà connue, laissée telle quelle', 'lignes déjà connues, laissées telles quelles')}.</p>}
    {list.ignored.length > 0 && <p className="hint">Colonnes non utilisées : {list.ignored.join(', ')}.</p>}
    {list.warnings.length > 0 && <details className="found"><summary><b>{plural(list.warnings.length, 'information à vérifier', 'informations à vérifier')}</b></summary><ul>{list.warnings.slice(0, 100).map((w) => <li key={w}>{w}</li>)}</ul>{list.warnings.length > 100 && <p>Et {list.warnings.length - 100} autres.</p>}</details>}
    <div className="err" role="alert">{err}</div>
    <div className="actions" style={{ margin: '0 0 16px' }}>
      <button type="button" className="btn dark" disabled={busy || !total} onClick={confirm}><Icon name="check" />{busy ? 'Enregistrement…' : total ? 'Enregistrer ' + plural(total, 'élève') : 'Rien à enregistrer'}</button>
      <button type="button" className="btn out" disabled={busy} onClick={() => { setList(null); setErr('') }}>Choisir une autre liste</button>
    </div>
    {total > 0 && <Table label="Élèves de la liste" rows={[...added, ...completed]} unit={['élève']} placeholder="Nom ou classe" search={(x) => [store.studentName(x), names.get(x.class_uid), x.matricule].join(' ')}
      cols={[{ label: 'Élève', cell: store.studentName, sort: store.studentName }, { label: 'Classe', cell: (x) => names.get(x.class_uid) || '—', sort: (x) => names.get(x.class_uid) }, { label: 'Sexe', opt: true, ...cell('sex') }, { label: 'Naissance', opt: true, cell: (x) => (x.birth_date ? frDate(x.birth_date) : '—'), sort: (x) => x.birth_date }, { label: 'Lieu', opt: true, ...cell('birth_place') }, { label: 'Matricule', opt: true, ...cell('matricule') }, { label: 'Parent', opt: true, ...cell('parent_name') }, { label: 'Téléphone', ...cell('parent_phone') }]} />}
  </>
}
