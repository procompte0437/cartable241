// La politique de confidentialité s'ouvre par-dessus la page en cours : le retour la referme, sans quitter la connexion ni perdre la saisie.
import { useState } from 'react'
import { createPortal } from 'react-dom'
import { useBackClose } from './back.jsx'
import { Top } from './ui.jsx'

function Policy({ onClose }) {
  useBackClose(onClose)
  return createPortal(<div className="policy" role="dialog" aria-modal="true" aria-label="Politique de confidentialité"><Top title="Confidentialité" onBack={onClose} /><iframe src="/confidentialite.html" title="Politique de confidentialité" /></div>, document.body)
}

export function PrivacyLink({ children }) {
  const [open, setOpen] = useState(false)
  return <><button type="button" className="textlink" onClick={() => setOpen(true)}>{children}</button>{open && <Policy onClose={() => setOpen(false)} />}</>
}
