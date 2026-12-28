// La flèche retour du téléphone. Tout ce qui s'ouvre (page, étape, menu, fenêtre) s'inscrit ici ;
// le retour ferme toujours le dernier ouvert. Dans un navigateur, l'historique suit le même compte.
import { useEffect, useRef } from 'react'
import { isNative } from './store'

export const PAGE = 0
export const STEP = 1
const OVER = 2 // menu ou fenêtre, toujours au-dessus

const layers = []
let timer = null
let ignore = 0 // retours demandés par nous, pas par la personne

export function closeTop() {
  if (!layers.length) return false
  layers[layers.length - 1].ref.current()
  return true
}
/** Faux quand il n'y a plus rien à fermer : on est à l'accueil. */
export function handleBack() {
  document.activeElement?.blur?.() // enregistre la note en cours de saisie
  return closeTop()
}

export function useBackClose(onBack, active = true, level = OVER) {
  const ref = useRef(onBack)
  useEffect(() => { ref.current = onBack })
  useEffect(() => {
    if (!active) return
    const layer = { ref, level }
    const above = layers.findIndex((x) => x.level > level)
    layers.splice(above < 0 ? layers.length : above, 0, layer)
    follow()
    return () => { layers.splice(layers.indexOf(layer), 1); follow() }
  }, [active, level])
}
export function BackCloses({ onBack, level }) { useBackClose(onBack, true, level); return null }

const depth = () => history.state?.depth || 0
function follow() {
  if (isNative()) return
  clearTimeout(timer)
  timer = setTimeout(() => { // une fenêtre qui se ferme pour ouvrir une page ne compte qu'une fois
    if (ignore) return
    const more = layers.length - depth()
    if (more < 0) { ignore++; history.go(more) }
    for (let i = 0; i < more; i++) history.pushState({ depth: depth() + 1 }, '')
  }, 0)
}
/** Site ouvert dans un navigateur : le retour ferme, au lieu de quitter le site. */
export function watchBrowserBack() {
  const onPop = () => {
    if (ignore) ignore--
    else if (depth() < layers.length) handleBack()
    setTimeout(follow, 50)
  }
  history.scrollRestoration = 'manual' // l'application s'en charge
  window.addEventListener('popstate', onPop)
  follow()
  return () => window.removeEventListener('popstate', onPop)
}
