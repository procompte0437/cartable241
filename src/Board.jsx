// Les classes, dans l'ordre des études : la couleur change avec l'année (6e, 5e…), sans étape de niveau.
import { byLevel, levelColor } from './levels'

export const Board = ({ classes, sub, onClass }) => (
  <div className="board">{byLevel(classes).flatMap(([level, list]) => list.map((c) => (
    <button type="button" key={c.uid} style={{ '--c': levelColor(level) }} onClick={() => onClass(c)}><b>{c.name}</b>{sub && <small>{sub(c)}</small>}</button>
  )))}</div>
)
