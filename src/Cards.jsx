// Aperçu des cartes scolaires, avec impression directe et téléchargement en PDF.
import { useEffect, useState } from 'react'
import { createPortal } from 'react-dom'
import * as store from './store'
import * as pdf from './pdf'
import { PdfButton, Sheet, frDate } from './ui.jsx'

/** Même dessin que le PDF (pdf.js, cardsPdf) : toutes les tailles suivent la largeur de la carte. */
function CardFace({ p }) {
  return <div className="pvc"><div>
    <header><b>{p.school.name}</b><span>CARTE SCOLAIRE {p.school.year}</span></header>
    {p.photo ? <img className="ph" src={p.photo} alt="" /> : <span className="ph">Photo</span>}
    <strong>{p.name}</strong>
    <ul><li>Classe : {p.class || '-'}</li><li>Matricule : {p.matricule || '-'}</li><li>Né(e) le {frDate(p.birth_date) || '-'}</li></ul>
    <img className="qr" src={p.qr} alt="QR code" />
    <footer>{[p.school.city, p.school.phone].filter(Boolean).join(' - ')}</footer>
  </div></div>
}

export function CardPreview({ people, name, toast, onClose }) {
  const [cards, setCards] = useState(null)
  const [err, setErr] = useState('')
  const [first] = useState(people) // une synchronisation pendant l'aperçu ne le recharge pas
  useEffect(() => {
    let on = true
    Promise.all(first.map(async (p) => ({ ...p, ...await pdf.cardImages(p) }))).then((l) => { if (on) setCards(l) }).catch((e) => { if (on) setErr(e.message || 'Aperçu impossible.') })
    return () => { on = false }
  }, [first])
  const pages = cards ? Array.from({ length: Math.ceil(cards.length / 10) }, (_, i) => cards.slice(i * 10, i * 10 + 10)) : []
  const native = store.isNative()
  return <Sheet title={first.length > 1 ? 'Cartes scolaires (' + first.length + ')' : 'Carte scolaire'} large={first.length > 1} onClose={onClose}>
    {err ? <div className="err" role="alert">{err}</div> : !cards ? <p className="hint">Préparation de l'aperçu…</p>
      : <div className={first.length > 1 ? 'pvs many' : 'pvs'}>{cards.map((p, i) => <CardFace key={i} p={p} />)}</div>}
    <div className="btns pvb">
      <button type="button" className="btn out" onClick={onClose}>Fermer</button>
      <PdfButton toast={toast} className={native ? 'btn dark' : 'btn out'} run={() => pdf.cards(first, name)}>{native ? 'Imprimer ou enregistrer' : 'Télécharger en PDF'}</PdfButton>
      {!native && <button type="button" className="btn dark" disabled={!cards} onClick={() => window.print()}>Imprimer</button>}
    </div>
    {!native && cards && createPortal(<div className="printonly">{pages.map((l, i) => <div className="pvpage" key={i}>{l.map((p, j) => <CardFace key={j} p={p} />)}</div>)}</div>, document.body)}
  </Sheet>
}
