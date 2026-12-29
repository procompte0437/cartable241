// Parcours de l'élève : ses classes et ses résultats, année par année. Rien n'est effacé au passage d'année.
import * as pdf from './pdf'
import { Empty, PdfButton, avg20, plural, termName } from './ui.jsx'

/** `history` : [{ year, class }] dans l'ordre ; `reports` : bulletins publiés, toutes années confondues. */
export function Path({ history, reports, toast }) {
  const years = [...new Set([...history, ...reports].map((x) => x.year))].sort().reverse()
  if (!years.length) return <Empty>Le parcours commence dès que l'élève a une classe.</Empty>
  return years.map((year) => {
    const list = reports.filter((r) => r.year === year).sort((a, b) => a.term - b.term)
    const names = history.filter((x) => x.year === year).map((x) => x.class || 'Sans classe')
    const classes = names.length ? names : [...new Set(list.map((r) => r.class))]
    const annual = list.find((r) => r.annual !== null && r.annual !== undefined)
    return <section className="card" key={year}>
      <div className="kv"><b>{year}</b><b>{classes.join(' → ')}</b></div>
      {list.length === 0 && <p className="mut">Pas encore de bulletin publié.</p>}
      {list.map((r) => <div className="kv" key={r.term}>
        <span>{termName(r.term, r.terms)}<br /><small className="mut">{r.rank ? 'Rang ' + r.rank + ' sur ' + r.ranked + ' · ' : ''}{plural(r.absences.total, 'absence')}</small></span>
        <b className={r.avg !== null && r.avg < 10 ? 'red' : ''}>{avg20(r.avg)}</b>
      </div>)}
      {annual && <div className="kv"><span>Moyenne annuelle</span><b>{avg20(annual.annual)}</b></div>}
      {list.length > 0 && <div className="actions" style={{ marginBottom: 0 }}><PdfButton toast={toast} className="btn sm out" run={() => pdf.reports(list)}>{list.length > 1 ? 'Ouvrir les bulletins' : 'Ouvrir le bulletin'}</PdfButton></div>}
    </section>
  })
}
