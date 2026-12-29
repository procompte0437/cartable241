// Un élève s'inscrit lui-même : établissement, classe, photo, nom. Sans compte ni code ; il reçoit le sien à la fin.
// Sans internet, l'inscription attend sur le téléphone et part toute seule.
import { useEffect, useState } from 'react'
import * as store from './store'
import { Board } from './Board.jsx'
import { Icon } from './icons.jsx'
import { PrivacyLink } from './Privacy.jsx'
import { Empty, Top, shareText } from './ui.jsx'
import { STEP, useBackClose } from './back.jsx'

const norm = (t) => String(t || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()

const PAGE = 20

export function Signup({ onExit }) {
  const [look, setLook] = useState({ q: '', page: 0 }) // gardé quand on revient d'un établissement
  const [school, setSchool] = useState(null)
  const [cls, setCls] = useState(null)
  const back = () => (cls ? setCls(null) : school ? setSchool(null) : onExit())
  useBackClose(() => setSchool(null), !!school, STEP)
  useBackClose(() => setCls(null), !!cls, STEP)
  const title = cls ? 'Je m\'inscris' : school ? (school.open === false ? 'Établissement fermé' : 'Je choisis ma classe') : 'Je choisis mon établissement'
  useEffect(() => { window.scrollTo(0, 0) }, [school, cls])
  return <>
    <Top title={title} sub={cls ? cls.name + ' · ' + school.name : school?.name} onBack={back} />
    <main className="pad">
      {!school ? <Schools look={look} setLook={setLook} onPick={setSchool} /> : school.open === false ? <Empty>Cet établissement n'est pas ouvert sur Cartable241.<br />Demande à la direction de l'ouvrir.</Empty> : !cls ? <Classes school={school} onClass={setCls} /> : <SignupForm school={school.id} cls={cls} onExit={onExit} alone />}
    </main>
  </>
}

/** Relit une liste ; hors ligne, garde la dernière reçue. */
function useList(saved, load) {
  const [list, setList] = useState(saved)
  const [err, setErr] = useState('')
  const [turn, setTurn] = useState(0)
  useEffect(() => {
    let on = true
    load().then((l) => { if (on) { setList(l); setErr('') } }, (e) => { if (on) setErr(e.status ? e.message : 'Il faut internet la première fois.') })
    return () => { on = false }
  }, [turn]) // eslint-disable-line react/exhaustive-deps
  return [list, err, () => { setErr(''); setTurn((n) => n + 1) }]
}
const Wait = ({ err, retry }) => (err ? <Empty>{err}<br /><button type="button" className="btn dark" style={{ marginTop: 12 }} onClick={retry}>Réessayer</button></Empty> : <Empty>Chargement…</Empty>)

function Schools({ look: { q, page }, setLook, onPick }) {
  const [list, err, retry] = useList(store.savedOpenSchools, store.loadOpenSchools)
  if (!list) return <Wait err={err} retry={retry} />
  if (!list.length) return <Empty>Aucun établissement pour l'instant.</Empty>
  const shown = list.filter((x) => norm(x.name + ' ' + x.city).includes(norm(q.trim())))
  const pages = Math.max(1, Math.ceil(shown.length / PAGE))
  const at = Math.min(page, pages - 1)
  const turn = (to) => { setLook({ q, page: to }); window.scrollTo(0, 0) }
  return <>
    {list.length > 6 && <div className="bar stick"><div className="search"><Icon name="search" /><input className="field" type="search" aria-label="Chercher mon établissement" placeholder="Nom ou ville" value={q} onChange={(e) => { setLook({ q: e.target.value, page: 0 }); window.scrollTo(0, 0) }} /></div></div>}
    <div className="picks">{shown.slice(at * PAGE, (at + 1) * PAGE).map((x) => <button type="button" key={x.id} className={x.open === false ? 'off' : undefined} onClick={() => onPick(x)}><Icon name="classes" /><span className="grow"><b>{x.name}</b><small>{[x.city, x.open === false && 'pas ouvert'].filter(Boolean).join(' · ')}</small></span><span className="chev">›</span></button>)}</div>
    {pages > 1 && <nav className="pager" aria-label="Pages">
      <button type="button" className="btn" disabled={at === 0} onClick={() => turn(at - 1)}>‹ Précédent</button>
      <span role="status">{at + 1} / {pages}</span>
      <button type="button" className="btn" disabled={at === pages - 1} onClick={() => turn(at + 1)}>Suivant ›</button>
    </nav>}
    {!shown.length && <Empty>Aucun établissement trouvé.</Empty>}
  </>
}

function Classes({ school, onClass }) {
  const [list, err, retry] = useList(() => store.savedClasses(school.id), () => store.loadClasses(school.id))
  if (!list) return <Wait err={err} retry={retry} />
  if (!list.length) return <Empty>Cet établissement n'a pas encore de classe.</Empty>
  return <Board classes={list} onClass={onClass} />
}

/** Le code d'un élève qui vient de s'inscrire. */
function CodeBox({ name, code }) {
  const [msg, setMsg] = useState('')
  return <div className="newcode"><small>Ton code</small><span className="code">{code}</span>
    <p>{msg || 'Note-le bien : il ouvre tes notes et tes informations.'}</p>
    <button type="button" className="linkbtn" onClick={() => shareText('Cartable241 – code de ' + name + ' : ' + code, setMsg)}>{store.isNative() ? 'Partager' : 'Copier'}</button>
  </div>
}

/** Codes arrivés plus tard, quand l'inscription est partie sans internet : ils restent jusqu'à « C'est noté ». */
export const NewCodes = ({ list }) => list.map((x) => <section className="found late" key={x.uid}><b>{x.name}, inscription reçue</b><CodeBox name={x.name} code={x.code} /><button type="button" className="btn sm dark" onClick={() => store.dropNewCode(x.uid)}>C'est noté</button></section>)

/** Photo, nom, envoyer. L'enseignant l'ouvre aussi depuis sa classe, pour un élève sans téléphone. */
export function SignupForm({ school, cls, onExit, alone }) {
  const [v, setV] = useState({ last_name: '', first_name: '' })
  const [photo, setPhoto] = useState(null) // { blob, url }
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')
  const [done, setDone] = useState(null) // { name, uid, sent, code }
  useEffect(() => () => { if (photo) URL.revokeObjectURL(photo.url) }, [photo])
  const set = (k) => (e) => setV((o) => ({ ...o, [k]: e.target.value }))
  async function pick(e) {
    const file = e.target.files[0]
    e.target.value = ''
    if (!file) return
    setErr('')
    try { const blob = await store.shrink(file); setPhoto({ blob, url: URL.createObjectURL(blob) }) } catch (x) { setErr(x.message) }
  }
  async function submit(e) {
    e.preventDefault()
    const last_name = v.last_name.trim()
    const first_name = v.first_name.trim()
    if (!photo) return setErr('Prends d\'abord ta photo.')
    if (!/\p{L}/u.test(last_name) || !/\p{L}/u.test(first_name)) return setErr('Écris ton nom et ton prénom.')
    setBusy(true)
    setErr('')
    try {
      const result = await store.signup({ school, class: cls.uid, last_name, first_name, photo: photo.blob })
      setDone({ name: last_name + ' ' + first_name, ...result })
    } catch (x) { setErr(x.message) }
    setBusy(false)
  }
  // Code vu : il ne reste pas affiché sur le téléphone d'un enseignant.
  const leave = (next) => { if (done.code && !alone) store.dropNewCode(done.uid); next() }
  async function open() {
    setBusy(true)
    setErr('')
    try { await store.enter(done.code); await store.dropNewCode(done.uid) } catch (x) { setErr(x.message); setBusy(false) }
  }
  if (done) return <div className="selfie" role="status">
    <span className="shotbox"><img src={photo.url} alt="" /></span>
    <h2>{done.name}</h2>
    <p>{done.sent ? <>Inscription envoyée en <b>{cls.name}</b>. Ton enseignant te voit dans sa liste.{!done.code && ' Ton établissement te remettra ton code.'}</> : <>Pas d'internet pour le moment. Ton inscription en <b>{cls.name}</b> est gardée sur ce téléphone et partira toute seule. Rouvre l'application quand tu as internet : ton code s'affichera.</>}</p>
    {done.code && <CodeBox name={done.name} code={done.code} />}
    <div className="err" role="alert">{err}</div>
    {done.code && alone && <button type="button" className="btn yellow" disabled={busy} onClick={open}>Voir mes notes</button>}
    <button type="button" className="btn dark" onClick={() => leave(() => { setDone(null); setPhoto(null); setErr(''); setV({ last_name: '', first_name: '' }) })}>Inscrire un autre élève</button>
    <button type="button" className="btn out" onClick={() => leave(onExit)}>Terminer</button>
  </div>
  const input = (props) => <input type="file" accept="image/*" className="sr" onChange={pick} {...props} />
  return <form className="selfie" onSubmit={submit}>
    <label className="shotbox">{photo ? <img src={photo.url} alt="Ta photo" /> : <><Icon name="camera" /><b>Prendre ma photo</b></>}{input({ capture: 'user', 'aria-label': 'Prendre ma photo' })}</label>
    <label className="linkbtn">{photo ? 'Choisir une autre image' : 'Choisir une image'}{input({})}</label>
    <label className="lbl" htmlFor="last">Nom</label><input id="last" className="field" maxLength={60} autoComplete="off" autoCapitalize="words" value={v.last_name} onChange={set('last_name')} />
    <label className="lbl" htmlFor="first">Prénom</label><input id="first" className="field" maxLength={60} autoComplete="off" autoCapitalize="words" value={v.first_name} onChange={set('first_name')} />
    <div className="err" role="alert">{err}</div>
    <button className="btn dark" disabled={busy}>{busy ? 'Envoi…' : 'Envoyer'}</button>
    <p className="hint">Ta photo et ton nom sont vus par tes enseignants et la direction de l'école. <PrivacyLink>En savoir plus</PrivacyLink></p>
  </form>
}
