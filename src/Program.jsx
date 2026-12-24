// Programme annuel de chaque matière : les chapitres par période, cochés au fur et à mesure.
import { useState } from 'react'
import * as store from './store'
import * as pdf from './pdf'
import { levelOf } from './levels'
import { Icon } from './icons.jsx'
import { Empty, FormSheet, PdfButton, Tiles, plural, termName } from './ui.jsx'

const { find, subjectOf, className } = store
const MAX = 100 // comme SyncService::MAX_CHAPTERS
const chaptersOf = (course, year) => find('programs', store.programUid(course.uid, year))?.chapters || []
const progress = (list) => (list.length ? list.filter((c) => c.done).length + ' / ' + plural(list.length, 'chapitre') : 'À remplir')

/** Chapitres d'une matière ; onToggle(i) seulement pour ceux qui peuvent les cocher. */
export function Chapters({ list, terms, onToggle }) {
  if (!list.length) return <Empty>Le programme n'est pas encore rempli.</Empty>
  const rows = list.map((c, i) => ({ ...c, i }))
  return Array.from({ length: terms }, (_, t) => rows.filter((c) => c.term === t + 1)).map((l, t) => l.length > 0 && <section key={t}>
    <h2>{termName(t + 1, terms)}</h2>
    <div className="list">{l.map((c) => {
      const body = <><span className={'tick' + (c.done ? ' on' : '')}>{c.done && <Icon name="check" />}</span><span className="grow">{c.title}</span></>
      return onToggle ? <button type="button" className="item" role="checkbox" aria-checked={c.done} key={c.i} onClick={() => onToggle(c.i)}>{body}</button> : <div className="item" key={c.i}>{body}{c.done && <span className="sr">fait</span>}</div>
    })}</div>
  </section>)
}

/** Les matières d'une classe, avec l'avancement de chaque programme. */
export function Programs({ s, go, school, cls }) {
  const list = s.data.courses.filter((c) => c.class_uid === cls)
  if (!list.length) return <Empty>Aucune matière dans cette classe.</Empty>
  return <Tiles label="Matières" items={list.map((c) => ({ key: c.uid, title: subjectOf(c), sub: progress(chaptersOf(c, school.year)), onClick: () => go('program', { course: c.uid }) }))} />
}

export function ProgramView({ s, school, course, toast }) {
  const [edit, setEdit] = useState(false)
  const list = chaptersOf(course, school.year)
  const write = (c, chapters) => ({ uid: store.programUid(c.uid, school.year), course_uid: c.uid, year: school.year, chapters })
  const level = levelOf(find('classes', course.class_uid))
  const twins = s.data.courses.filter((c) => c.uid !== course.uid && c.subject_uid === course.subject_uid && levelOf(find('classes', c.class_uid)) === level)
  // Rien cette année : on propose celui de l'an dernier, à relire.
  const last = [...s.data.programs].filter((p) => p.course_uid === course.uid && p.year < school.year && p.chapters.length).sort((a, b) => b.year.localeCompare(a.year))[0]
  const base = list.length ? list : (last?.chapters || [])
  const terms = Array.from({ length: school.terms }, (_, i) => i + 1)
  return <>
    <div className="actions" style={{ marginTop: 0 }}>
      <button type="button" className="btn dark" onClick={() => setEdit(true)}>{list.length ? 'Modifier le programme' : 'Remplir le programme'}</button>
      {list.length > 0 && <PdfButton toast={toast} run={() => pdf.program(school, subjectOf(course) + ' - ' + className(course.class_uid), list)}>Imprimer</PdfButton>}
    </div>
    {list.length > 0 && <p className="hint">{progress(list)}. Touchez un chapitre quand il est terminé.</p>}
    <Chapters list={list} terms={school.terms} onToggle={(i) => store.save('programs', write(course, list.map((c, n) => (n === i ? { ...c, done: !c.done } : c))))} />
    {edit && <FormSheet title={'Programme : ' + subjectOf(course)} text={'Un chapitre par ligne.' + (!list.length && last ? ' Le programme ' + last.year + ' est repris, corrigez-le si besoin.' : '')} onClose={() => setEdit(false)}
      initial={{ copy: twins.length ? 'no' : undefined, ...Object.fromEntries(terms.map((t) => ['t' + t, base.filter((c) => c.term === t).map((c) => c.title).join('\n')])) }}
      fields={[...terms.map((t) => ({ k: 't' + t, label: termName(t, school.terms), type: 'area', max: 6000 })),
        ...(twins.length ? [{ k: 'copy', label: 'Aussi pour ' + twins.map((c) => className(c.class_uid)).join(', ') + ' ?', options: [['no', 'Non, seulement ' + className(course.class_uid)], ['yes', 'Oui, remplacer leur programme']] }] : [])]}
      onSubmit={(v) => {
        const typed = terms.flatMap((t) => (v['t' + t] || '').split('\n').map((x) => x.trim().slice(0, 160)).filter(Boolean).map((title) => ({ title, term: t })))
        if (typed.length > MAX) throw new Error(MAX + ' chapitres au maximum.')
        const keep = (c) => { const done = new Set(chaptersOf(c, school.year).filter((x) => x.done).map((x) => x.title)); return write(c, typed.map((x) => ({ ...x, done: done.has(x.title) }))) }
        return store.save('programs', [course, ...(v.copy === 'yes' ? twins : [])].map(keep))
      }} />}
  </>
}
