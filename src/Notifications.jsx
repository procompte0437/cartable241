// Notifications : ce qui vient de se passer pour les enfants, les classes ou l'école de cette personne.
import { useEffect, useState } from 'react'
import * as store from './store'
import { openAlertSettings } from './alerts'
import { Empty, frDate, isoDay, spaceLabel } from './ui.jsx'
import { Icon } from './icons.jsx'

const ICONS = { absence: 'absences', retard: 'absences', present: 'roll', appel: 'roll', note: 'grades', bulletin: 'reports', devoir: 'subjects', message: 'notices', paiement: 'payments', inscrit: 'students', motif: 'alert' }

export function Bell({ onClick }) {
  const n = store.unreadNotes()
  return <button className="menu" type="button" onClick={onClick} aria-label={n ? 'Notifications, ' + n + ' à lire' : 'Notifications'} title="Notifications"><Icon name="bell" />{n > 0 && <i>{n > 99 ? '99+' : n}</i>}</button>
}

const when = (at) => {
  const d = new Date(at)
  const day = isoDay(d)
  const time = d.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })
  return day === isoDay(new Date()) ? 'Aujourd\'hui, ' + time : day === isoDay(new Date(Date.now() - 86400000)) ? 'Hier, ' + time : frDate(day)
}

/** onOpen ouvre la page concernée quand elle est dans l'espace affiché ; sinon on change d'espace. */
export function Notifications({ s, onOpen }) {
  const [seen] = useState(s.notesSeen) // ce qui était nouveau en arrivant le reste tant qu'on lit
  useEffect(() => { store.notesRead() }, [s.notes])
  const spaces = s.account.spaces
  const web = store.browserAlerts()
  return <div className="slim">
    {s.alertsOff && <div className="found"><b>Les notifications sont coupées sur ce téléphone.</b> <button type="button" className="rowlink" style={{ textDecoration: 'underline' }} onClick={openAlertSettings}>Les activer</button></div>}
    {web === 'default' && <button type="button" className="btn wide out" onClick={store.askBrowserAlerts}>Activer les notifications</button>}
    {!s.notes?.length ? <Empty>{s.notes ? 'Aucune notification pour le moment.' : s.sync.running ? 'Chargement…' : 'Il faut internet pour recevoir les notifications.'}</Empty>
      : <div className="list notes">{s.notes.map((n) => {
        const space = spaces.find((x) => x.key === n.space)
        return <button key={n.id} type="button" className={'item' + (n.id > seen ? ' new' : '')} onClick={() => (n.space === s.space ? onOpen(n) : space && store.setSpace(n.space))}>
          <span className="ico"><Icon name={ICONS[n.kind] || 'bell'} /></span>
          <span className="grow"><b>{n.title}</b><small>{n.body}</small><small>{when(n.at)}{spaces.length > 1 && space && ' · ' + spaceLabel(space)}</small></span>
        </button>
      })}</div>}
  </div>
}
