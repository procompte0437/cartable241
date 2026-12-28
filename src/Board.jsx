// Damier des classes : une couleur par niveau, de la 6e à la Terminale.
import { byLevel, levelLook, levelOf } from './levels'
import { plural } from './ui.jsx'

/** Tous les niveaux. Sur ordinateur, les classes sont déjà sous leur niveau ; sur téléphone, on touche d'abord le niveau. */
export const Board = ({ classes, sub, onLevel, onClass }) => (
  <div className="board" role="group" aria-label="Classes">{byLevel(classes).map(([level, list]) => {
    const { color, long } = levelLook(level)
    return <section key={level} style={{ '--c': color }}>
      <button type="button" className="lv" onClick={() => onLevel(level)}><b>{level}</b><small>{long || plural(list.length, 'classe')}</small></button>
      {list.map((c) => <button type="button" className="cl" key={c.uid} onClick={() => onClass(c)}><b>{c.name}</b><small>{sub ? sub(c) : 'Classe'}</small></button>)}
    </section>
  })}</div>
)

/** Les classes d'un seul niveau. */
export function LevelBoard({ classes, level, sub, onClass }) {
  const { color, long } = levelLook(level)
  return <div className="board one"><section style={{ '--c': color }}>
    <div className="lv"><b>{level}</b>{long && <small>{long}</small>}</div>
    <div className="cls">{classes.filter((c) => levelOf(c) === level).map((c) => <button type="button" className="cl" key={c.uid} onClick={() => onClass(c)}><b>{c.name}</b><small>{sub ? sub(c) : 'Classe'}</small></button>)}</div>
  </section></div>
}
