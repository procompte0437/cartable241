// Tableau d'honneur, tiré des bulletins publiés : la même moyenne que celle vue par les familles.
import { useState } from 'react'
import * as store from './store'
import * as pdf from './pdf'
import { honorOf } from './honor'
import { byLevel, levelOf } from './levels'
import { Pick, Table } from './Table.jsx'
import { Empty, PdfButton, avg20, mark, termName } from './ui.jsx'

export function Honors({ s, go, school, toast, cls = '' }) {
  const reports = s.data.reports.filter((r) => r.data.year === school.year)
  const [who, setWho] = useState(cls ? 'c:' + cls : '')
  const [term, setTerm] = useState(() => reports.reduce((t, r) => Math.max(t, r.term), 1))
  const [min, setMin] = useState('12')
  const [kind, value] = [who.slice(0, 1), who.slice(2)]
  const mine = reports.filter((r) => r.term === term && (!who || (kind === 'c' ? r.class_uid === value : levelOf(store.find('classes', r.class_uid)) === value)))
  const list = mine.map((r) => r.data).filter((r) => r.avg >= Number(min)).sort((a, b) => b.avg - a.avg || a.name.localeCompare(b.name, 'fr'))
  const rows = list.map((r) => ({ ...r, place: list.findIndex((x) => x.avg === r.avg) + 1 })) // à égalité, même place
  const title = kind === 'c' ? 'Classe ' + store.className(value) : kind === 'l' ? 'Niveau ' + value : 'Toute l\'école'
  return <>
    <div className="bar">
      <Pick label="Classe ou niveau" value={who} onChange={setWho} options={[['', 'Toute l\'école'], ...byLevel(s.data.classes).filter(([, l]) => l.length > 1).map(([l]) => ['l:' + l, 'Niveau ' + l]), ...s.data.classes.map((c) => ['c:' + c.uid, c.name])]} />
      <Pick label="Période" value={String(term)} onChange={(v) => setTerm(Number(v))} options={Array.from({ length: school.terms }, (_, i) => [String(i + 1), termName(i + 1, school.terms)])} />
      <Pick label="Moyenne minimale" value={min} onChange={setMin} options={[10, 11, 12, 13, 14, 15, 16].map((n) => [String(n), 'À partir de ' + n + ' / 20'])} />
    </div>
    {mine.length === 0 ? <Empty>Le tableau d'honneur se fait à partir des bulletins publiés. Aucun n'est publié pour ce choix.<br /><button type="button" className="linkbtn" onClick={() => go('reports')}>Faire les bulletins</button></Empty> : <>
      {rows.length > 0 && <div className="actions" style={{ marginTop: 0 }}>
        <PdfButton toast={toast} className="btn dark" run={() => pdf.honorBoard(school, title, term, mark(Number(min)), rows)}>Tableau à afficher</PdfButton>
        <PdfButton toast={toast} run={() => pdf.honorDiplomas(rows, title)}>Un diplôme par élève</PdfButton>
      </div>}
      <Table label="Tableau d'honneur" rows={rows} unit={['élève']} empty={'Aucun élève n\'a ' + min + ' de moyenne ou plus.'} cols={[
        { label: 'Élève', cell: (r) => <b>{r.name}</b>, sort: (r) => r.name }, { label: 'Place', num: true, cell: (r) => r.place, sort: (r) => r.place }, { label: 'Classe', cell: (r) => r.class, sort: (r) => r.class },
        { label: 'Moyenne', num: true, cell: (r) => <b>{avg20(r.avg)}</b>, sort: (r) => r.avg }, { label: 'Distinction', cell: (r) => <span className="pill ok">{honorOf(r.avg)}</span> }]} />
    </>}
  </>
}
