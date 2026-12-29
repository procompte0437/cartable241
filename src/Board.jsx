// Toutes les classes d'un coup, une colonne par année d'études (6e, 5e…) et une couleur par colonne.
// Le titre de colonne n'est qu'un repère : on ne touche que les classes.
import { byLevel, levelColor } from './levels'

export const Board = ({ classes, sub, onClass }) => (
  <div className="board">{byLevel(classes).map(([level, list]) => { const c = levelColor(level); return (
    <section key={level} style={{ '--c': c, '--soft': c + '14', '--head': c + '33', '--edge': c + '73' }}>
      <h2>{level === '1re' ? '1ère' : level}</h2>
      <div>{list.map((x) => <button type="button" key={x.uid} onClick={() => onClass(x)}><b>{x.name}</b>{sub && <small>{sub(x)}</small>}</button>)}</div>
    </section>
  ) })}</div>
)
