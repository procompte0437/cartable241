// Toutes les classes d'un coup, une colonne par année d'études (6e, 5e…) ou par série (2nde S, 1ère A1…), une couleur par année.
// Le titre de colonne n'est qu'un repère : on ne touche que les classes.
import { columns, levelColor } from './levels'

export const Board = ({ classes, sub, onClass }) => (
  <div className="board">{columns(classes).map(({ title, level, list }) => { const c = levelColor(level); return (
    <section key={title} style={{ '--c': c, '--soft': c + '14', '--head': c + '33', '--edge': c + '73' }}>
      <h2>{title}</h2>
      <div>{list.map((x) => <button type="button" key={x.uid} onClick={() => onClass(x)}><b>{x.name}</b>{sub && <small>{sub(x)}</small>}</button>)}</div>
    </section>
  ) })}</div>
)
