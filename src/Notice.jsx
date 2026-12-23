import { frDate } from './ui.jsx'

/** Message ou devoir, vu par l'école comme par la famille. */
export function NoticeCard({ n, to, isNew, onEdit }) {
  const devoir = n.kind === 'devoir'
  return (
    <article className={'card msg' + (isNew ? ' new' : '')}>
      <b>{n.title}</b>
      {n.body && <p>{n.body}</p>}
      <div className="meta">
        <span className={'pill' + (devoir ? ' wait' : '')}>{devoir ? 'Devoir' : 'Information'}{devoir && n.due_on ? ' pour le ' + frDate(n.due_on) : ''}</span>
        <span>{[to, n.author || n.author_name, new Date(n.sent_at).toLocaleDateString('fr-FR')].filter(Boolean).join(' · ')}</span>
        {onEdit && <button type="button" className="btn sm out" onClick={onEdit}>Modifier</button>}
      </div>
    </article>
  )
}
