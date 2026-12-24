import { useState } from 'react'
import { Sheet, Shot, frDate } from './ui.jsx'

/** Message ou devoir, vu par l'école comme par la famille. path(empreinte) donne l'adresse d'une photo jointe. */
export function NoticeCard({ n, to, isNew, onEdit, path }) {
  const [open, setOpen] = useState(null)
  const devoir = n.kind === 'devoir'
  const images = n.images || []
  return (
    <article className={'card msg' + (isNew ? ' new' : '')}>
      <b>{n.title}</b>
      {n.body && <p>{n.body}</p>}
      {images.length > 0 && <div className="shots">{images.map((h, i) => <button type="button" key={h} aria-label={'Agrandir la photo ' + (i + 1)} onClick={() => setOpen(h)}><Shot hash={h} path={path(h)} /></button>)}</div>}
      <div className="meta">
        <span className={'pill' + (devoir ? ' wait' : '')}>{devoir ? 'Devoir' : 'Information'}{devoir && n.due_on ? ' pour le ' + frDate(n.due_on) : ''}</span>
        <span>{[to, n.author || n.author_name, new Date(n.sent_at).toLocaleDateString('fr-FR')].filter(Boolean).join(' · ')}</span>
        {onEdit && <button type="button" className="btn sm out" onClick={onEdit}>Modifier</button>}
      </div>
      {open && <Sheet title={n.title} large onClose={() => setOpen(null)}><div className="shotbig"><Shot hash={open} path={path(open)} /></div><div className="btns"><button type="button" className="btn out" onClick={() => setOpen(null)}>Fermer</button></div></Sheet>}
    </article>
  )
}
