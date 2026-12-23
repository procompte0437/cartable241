// Tableau de gestion : recherche sans accents, tri par colonne, lignes en fiches sur téléphone.
import { useState } from 'react'
import { Icon } from './icons.jsx'
import { Empty, plural } from './ui.jsx'

const norm = (t) => String(t ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
function compare(a, b) {
  const none = (x) => x === null || x === undefined || x === ''
  if (none(a) || none(b)) return none(a) - none(b)
  return typeof a === 'number' && typeof b === 'number' ? a - b : String(a).localeCompare(String(b), 'fr', { numeric: true })
}
const PAGE = 50

/**
 * cols = [{ label, cell, sort, num, opt, act }] : opt disparaît sur téléphone, act contient des boutons.
 * tools = filtres affichés à côté de la recherche ; action = bouton principal.
 */
export function Table({ label, cols, rows, onOpen, search, placeholder = 'Rechercher', tools, action, empty = 'Rien à afficher.', unit }) {
  const [q, setQ] = useState('')
  const [sort, setSort] = useState(null)
  const [limit, setLimit] = useState(PAGE)
  const words = norm(q).split(/\s+/).filter(Boolean)
  let shown = words.length && search ? rows.filter((r) => { const t = norm(search(r)); return words.every((w) => t.includes(w)) }) : rows
  const by = sort && cols.find((c) => c.label === sort.label)?.sort
  if (by) shown = [...shown].sort((a, b) => sort.dir * compare(by(a), by(b)))
  const order = (c) => setSort((o) => (o?.label === c.label ? { label: c.label, dir: -o.dir } : { label: c.label, dir: 1 }))
  return <>
    {(search || tools || action) && <div className="bar">
      {search && <div className="search"><Icon name="search" /><input className="field" type="search" aria-label={placeholder} placeholder={placeholder} value={q} onChange={(e) => { setQ(e.target.value); setLimit(PAGE) }} /></div>}
      {tools}
      {action && <div className="baract">{action}</div>}
    </div>}
    {shown.length === 0 ? <Empty>{q ? 'Aucun résultat pour « ' + q + ' ».' : empty}</Empty> : <>
      <div className="tablewrap"><table className="stack" aria-label={label}>
        <thead><tr>{cols.map((c) => <th key={c.label} className={(c.num ? 'n ' : '') + (c.opt ? 'opt' : '')} aria-sort={sort?.label === c.label ? (sort.dir > 0 ? 'ascending' : 'descending') : undefined}>
          {c.act ? <span className="sr">{c.label}</span> : c.sort ? <button type="button" onClick={() => order(c)}>{c.label}<i>{sort?.label === c.label ? (sort.dir > 0 ? '▲' : '▼') : ''}</i></button> : c.label}</th>)}</tr></thead>
        <tbody>{shown.slice(0, limit).map((r) => (
          <tr key={r.uid} className={onOpen ? 'open' : ''} onClick={onOpen && ((e) => { if (!e.target.closest('button,a,input,select')) onOpen(r) })}>
            {cols.map((c, i) => <td key={c.label} data-l={c.act ? '' : c.label} className={(c.num ? 'n ' : '') + (c.opt ? 'opt ' : '') + (c.act ? 'act' : '')}>{i === 0 && onOpen ? <button type="button" className="rowlink" onClick={() => onOpen(r)}>{c.cell(r)}</button> : c.cell(r)}</td>)}
          </tr>))}</tbody>
      </table></div>
      <p className="count">{unit ? plural(shown.length, ...unit) : ''}{shown.length > limit && <button type="button" className="btn sm out" onClick={() => setLimit(limit + PAGE)}>Afficher la suite</button>}</p>
    </>}
  </>
}

/** Bloc du tableau de bord ou d'une fiche. */
export const Panel = ({ title, link, onLink, children }) => (
  <section className="panel"><header><h2>{title}</h2>{link && <button type="button" onClick={onLink}>{link}</button>}</header>{children}</section>
)
export const Pick = ({ label, value, onChange, options }) => (
  <select className="field pick" aria-label={label} value={value} onChange={(e) => onChange(e.target.value)}>{options.map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select>
)
