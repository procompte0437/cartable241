// Petits composants partagés, repris d'Ardoise241 (fenêtres, code secret, menu latéral…).
import { useEffect, useRef, useState, useSyncExternalStore } from 'react'
import * as store from './store'
import { Icon } from './icons.jsx'

const p2 = (n) => String(n).padStart(2, '0')
export const isoDay = (d = new Date()) => d.getFullYear() + '-' + p2(d.getMonth() + 1) + '-' + p2(d.getDate())
export const frDate = (iso) => (iso ? iso.split('-').reverse().join('/') : '')
export function dayLabel(iso) {
  if (iso === isoDay()) return 'Aujourd\'hui'
  if (iso === isoDay(new Date(Date.now() - 86400000))) return 'Hier'
  const s = new Date(iso + 'T12:00').toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' })
  return s.charAt(0).toUpperCase() + s.slice(1)
}
export const mark = (n) => (n === null || n === undefined ? '—' : Number(n).toLocaleString('fr-FR', { maximumFractionDigits: 2 }))
export const avg20 = (n) => (n === null || n === undefined ? '—' : Number(n).toLocaleString('fr-FR', { minimumFractionDigits: 2, maximumFractionDigits: 2 }))
export const plural = (n, one, many = one + 's') => n + ' ' + (n > 1 ? many : one)
export const termName = (t, terms) => (t === 1 ? '1er' : t + 'e') + (terms === 2 ? ' semestre' : ' trimestre')
export const SLOTS = [['M', 'Matin'], ['A', 'Après-midi'], ...Array.from({ length: 11 }, (_, i) => [p2(i + 7), (i + 7) + ' h'])]
export const slotName = (s) => Object.fromEntries(SLOTS)[s] || s

// ------------------------------------------------------------------ bouton retour Android

const openSheets = []
export function handleBack() {
  document.activeElement?.blur?.() // enregistre la note en cours de saisie
  if (openSheets.length) { openSheets[openSheets.length - 1].current(); return true }
  const back = document.querySelector('button.back')
  if (back) { back.click(); return true }
  return false
}
export function useBackClose(onClose) {
  const ref = useRef(onClose)
  useEffect(() => { ref.current = onClose })
  useEffect(() => {
    openSheets.push(ref)
    return () => { const i = openSheets.indexOf(ref); if (i >= 0) openSheets.splice(i, 1) }
  }, [])
}

// ------------------------------------------------------------------ fenêtres et formulaires

export function Sheet({ title, large, onClose, children }) {
  useBackClose(onClose)
  // On ne ferme que si le toucher commence ET finit sur le fond : à l'ouverture du
  // clavier, la fenêtre bouge et le clic peut tomber à côté.
  const down = useRef(false)
  useEffect(() => {
    const esc = (e) => { if (e.key === 'Escape') { e.stopImmediatePropagation(); openSheets[openSheets.length - 1]?.current() } }
    window.addEventListener('keydown', esc)
    return () => window.removeEventListener('keydown', esc)
  }, [])
  return (
    <div className="ov"
      onPointerDown={(e) => {
        const typing = /^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement?.tagName || '') && e.currentTarget.contains(document.activeElement)
        down.current = !typing && e.target === e.currentTarget
      }}
      onClick={(e) => { if (down.current && e.target === e.currentTarget) onClose(); down.current = false }}>
      <div className={large ? 'sheet large' : 'sheet'} role="dialog" aria-modal="true" aria-label={title}><h3>{title}</h3>{children}</div>
    </div>
  )
}

/** Code facile à deviner : on prévient, sans l'interdire. */
function isWeak(code) {
  if (code.length < 6) return false
  const steps = new Set([...code].slice(1).map((d, i) => d - code[i]))
  return (steps.size === 1 && Math.abs([...steps][0]) <= 1) || /^(\d{1,3})\1+$/.test(code)
}

/** choose : la personne choisit un nouveau code, on lui signale s'il est faible. */
export function Secret({ choose, ...props }) {
  const [show, setShow] = useState(false)
  return <>
    <div className="secret">
      <input className="field" type={show ? 'text' : 'password'} inputMode="numeric" maxLength={6} autoComplete="off" placeholder="••••••" {...props}
        onChange={(e) => props.onChange(e.target.value.replace(/\D/g, ''))} />
      <button type="button" className="eye" onClick={() => setShow((v) => !v)} aria-label={show ? 'Masquer le code' : 'Afficher le code'}>{show ? '🙈' : '👁️'}</button>
    </div>
    {choose && <div role="status">{isWeak(props.value) && <p className="weak"><b>Code faible.</b> Il est facile à deviner. Vous pouvez quand même le garder.</p>}</div>}
  </>
}

/** Liste des provinces et de leurs villes, relue à chaque ouverture d'un formulaire. */
export function usePlaces() {
  const [places, setPlaces] = useState(store.savedPlaces)
  useEffect(() => {
    let on = true
    store.loadPlaces().then((p) => { if (on) setPlaces(p) }).catch(() => { /* on garde la liste enregistrée */ })
    return () => { on = false }
  }, [])
  return places
}

/** Province puis ville. Sans liste (serveur pas encore configuré), on laisse écrire la ville. */
export function placeFields(places, required = true) {
  if (!places.length) return [{ k: 'city', label: 'Ville', max: 60 }]
  const cities = (v) => places.find((p) => String(p.id) === String(v.province_id))?.cities || []
  return [
    { k: 'province_id', label: 'Province', required, empty: 'Choisir une province', options: places.map((p) => [p.id, p.name]), resets: 'city_id' },
    { k: 'city_id', label: 'Ville', required, empty: (v) => (v.province_id ? 'Choisir une ville' : 'Choisissez d\'abord la province'), options: (v) => cities(v).map((c) => [c.id, c.name]), disabled: (v) => !v.province_id },
  ]
}

const NEW = 'new'
/**
 * Établissement choisi dans la liste : sa province et sa ville se remplissent toutes seules.
 * Choisir d'abord la province ou la ville raccourcit la liste ; une fois l'école choisie, elle redevient complète pour pouvoir changer. On n'écrit le nom que s'il n'y est pas.
 */
export function schoolFields(places) {
  const typed = { k: 'school', label: 'Nom de l\'établissement', required: true, max: 80 }
  if (!places.length) return [typed, ...placeFields(places)]
  const [province, city] = placeFields(places)
  const list = store.schools()
  const cities = places.flatMap((p) => p.cities.map((c) => ({ ...c, province: p.id })))
  const same = (a, b) => String(a) === String(b)
  const unpick = (v) => (v.school_id === NEW ? {} : { school_id: '' })
  const groups = (v) => cities.filter((c) => (v.school_id && v.school_id !== NEW) || (v.city_id ? same(c.id, v.city_id) : !v.province_id || same(c.province, v.province_id)))
    .sort((a, b) => a.name.localeCompare(b.name))
    .map((c) => [c.name, (list || []).filter((x) => x.cityId === c.id).map((x) => [x.id, x.name + (x.taken ? ' (déjà inscrit)' : ''), x.taken])])
    .filter(([, l]) => l.length)
  return [
    { k: 'school_id', label: 'Nom de l\'établissement', required: true, disabled: !list, groups,
      empty: list === null ? 'Liste indisponible, vérifiez internet' : list ? 'Choisir l\'établissement' : 'Chargement…',
      options: [[NEW, '+ Mon école n\'est pas dans la liste']],
      fill: (id) => { if (!id) return { province_id: '', city_id: '' }; const c = cities.find((y) => y.id === list.find((x) => same(x.id, id))?.cityId); return c ? { province_id: c.province, city_id: c.id } : {} } },
    { ...typed, label: 'Écrivez le nom de votre école', show: (v) => v.school_id === NEW },
    { ...province, fill: (_, v) => ({ city_id: '', ...unpick(v) }) }, { ...city, fill: (_, v) => unpick(v) },
  ]
}
/** Ce que le serveur attend : la fiche choisie, ou le nom d'une nouvelle école. */
export function schoolValues(v) {
  const id = v.school_id && v.school_id !== NEW ? Number(v.school_id) : null
  return id ? { id } : { name: v.school, city: v.city, city_id: v.city_id || null }
}

/** Un champ et son libellé, avec ses listes calculées à partir des autres valeurs. */
export function FieldRow({ f, v, set }) {
  const calc = (x) => (typeof x === 'function' ? x(v) : x)
  return (
    <div className={['area', 'images'].includes(f.type) ? 'full' : undefined}>
      <label className="lbl" htmlFor={'f-' + f.k}>{f.label}</label>
      <Field f={{ ...f, options: calc(f.options), groups: calc(f.groups), empty: calc(f.empty), disabled: calc(f.disabled) }} value={v[f.k]}
        onChange={(x) => set((o) => ({ ...o, [f.k]: x, ...(f.resets && { [f.resets]: '' }), ...f.fill?.(x, o) }))} />
      {f.note?.(v) && <small className="mut" role="status">{f.note(v)}</small>}
    </div>
  )
}

const option = ([v, l, off]) => <option key={v} value={v} disabled={off}>{l}</option>

function Field({ f, value, onChange }) {
  const common = { className: 'field', id: 'f-' + f.k, value: value ?? '', onChange: (e) => onChange(e.target.value) }
  if (f.type === 'secret') return <Secret id={common.id} choose={f.choose} value={value ?? ''} onChange={onChange} />
  if (f.type === 'images') return <ImagesField id={common.id} value={value || []} onChange={onChange} />
  if (f.type === 'area') return <textarea {...common} maxLength={f.max} placeholder={f.placeholder} />
  if (f.options) {
    return <select {...common} disabled={f.disabled}>{f.empty !== undefined && <option value="">{f.empty}</option>}{f.groups?.map(([name, l]) => <optgroup key={name} label={name}>{l.map(option)}</optgroup>)}{f.options.map(option)}</select>
  }
  return <input {...common} type={f.type || 'text'} inputMode={f.inputMode} maxLength={f.max} placeholder={f.placeholder} />
}

/** Photos d'un devoir : prises avec le téléphone ou choisies, réduites tout de suite. */
function ImagesField({ id, value, onChange }) {
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')
  async function add(e) {
    const files = [...e.target.files]
    e.target.value = ''
    if (!files.length) return
    setErr('')
    setBusy(true)
    const list = [...value]
    try {
      for (const file of files) {
        if (list.length >= store.MAX_IMAGES) throw new Error(store.MAX_IMAGES + ' photos au maximum.')
        const hash = await store.prepareImage(file)
        if (!list.includes(hash)) list.push(hash)
      }
    } catch (x) { setErr(x.message) }
    onChange(list)
    setBusy(false)
  }
  const pick = (label, icon, props) => <label className={'btn sm out' + (busy ? ' off' : '')}><Icon name={icon} />{label}<input type="file" accept="image/*" className="sr" disabled={busy} onChange={add} {...props} /></label>
  return <>
    {value.length > 0 && <div className="shots">{value.map((h, i) => <span key={h}><Shot hash={h} path={store.imagePath(h)} /><button type="button" aria-label={'Retirer la photo ' + (i + 1)} onClick={() => onChange(value.filter((x) => x !== h))}>×</button></span>)}</div>}
    {value.length < store.MAX_IMAGES && <div className="actions" style={{ margin: 0 }}>{pick('Prendre une photo', 'camera', { capture: 'environment' })}{pick('Choisir des images', 'image', { id, multiple: true })}</div>}
    {busy && <p className="hint">Préparation de la photo…</p>}<div className="err" role="alert">{err}</div>
  </>
}
/** Photo jointe ; tant qu'elle n'est pas arrivée, on le dit. */
export function Shot({ hash, path }) {
  const url = store.photo(hash, path)
  return url ? <img src={url} alt="" /> : <span className="wait">Photo en attente d'internet</span>
}

/** Photo d'un enfant, prise avec le téléphone ou choisie. */
export function PhotoPick({ onPick, busy, again }) {
  const [open, setOpen] = useState(!again)
  const pick = (label, icon, props) => <label className={'btn sm out' + (busy ? ' off' : '')}><Icon name={icon} />{label}<input type="file" accept="image/*" className="sr" disabled={busy} onChange={(e) => { const file = e.target.files[0]; e.target.value = ''; if (file) { if (again) setOpen(false); onPick(file) } }} {...props} /></label>
  if (!open) return <button type="button" className="linkbtn" onClick={() => setOpen(true)}>Changer la photo</button>
  return <div className="actions" style={{ justifyContent: 'center', margin: '6px 0 0' }}>{pick('Prendre la photo', 'camera', { capture: 'environment' })}{pick('Choisir une image', 'image')}</div>
}

/** Grandes cases de navigation : [{ key, title, sub, icon, badge, onClick }]. */
export const Tiles = ({ items, label, small }) => (
  <div className={small ? 'tiles small' : 'tiles'} role="group" aria-label={label}>{items.map((x) => <button key={x.key || x.title} type="button" onClick={x.onClick}>
    {x.icon && <Icon name={x.icon} />}<b>{x.title}</b>{x.sub && <small>{x.sub}</small>}{x.badge > 0 && <i className="dbadge">{x.badge}</i>}
  </button>)}</div>
)

/** Fenêtre de formulaire : fields = [{ k, label, type, options, required, show }]. */
export function FormSheet({ title, text, fields, initial = {}, submit = 'Enregistrer', danger, onSubmit, onClose, onDelete, deleteLabel = 'Supprimer' }) {
  const [v, setV] = useState(initial)
  const [err, setErr] = useState('')
  const [busy, setBusy] = useState(false)
  const [sure, setSure] = useState(false)
  async function run(fn) {
    setBusy(true)
    setErr('')
    try { await fn(); onClose() } catch (e) { setErr(e.message || 'Erreur'); setBusy(false) }
  }
  function go(e) {
    e.preventDefault()
    const missing = fields.find((f) => f.required && (!f.show || f.show(v)) && !String(v[f.k] ?? '').trim())
    if (missing) return setErr('Remplissez « ' + missing.label + ' ».')
    const clean = Object.fromEntries(Object.entries(v).map(([k, x]) => [k, typeof x === 'string' ? x.trim() || null : x]))
    run(() => onSubmit(clean))
  }
  return (
    <Sheet title={title} large={fields.length > 4} onClose={onClose}>
      <form onSubmit={go}>
        {text && <p>{text}</p>}
        <div className="fields">{fields.filter((f) => !f.show || f.show(v)).map((f) => (
          <FieldRow key={f.k} f={f} v={v} set={setV} />
        ))}</div>
        <div className="err" role="alert">{err}</div>
        <div className="btns">
          <button className="btn out" type="button" onClick={onClose}>Annuler</button>
          <button className={danger ? 'btn danger' : 'btn dark'} disabled={busy}>{busy ? '…' : submit}</button>
        </div>
        {onDelete && <button className="linkbtn red" type="button" disabled={busy} onClick={() => (sure ? run(onDelete) : setSure(true))}>{sure ? 'Toucher encore pour confirmer' : deleteLabel}</button>}
      </form>
    </Sheet>
  )
}

/** Codes ajoutés un par un sur un compte connecté : la fenêtre reste ouverte pour le suivant. */
/** À qui appartient un code : pour un code parent, tous ses enfants avec leur classe. */
export function Invited({ x }) {
  if (!x.children?.length) return <><b>{x.name}</b><br />{x.school}</>
  return <>{x.children.map((c, i) => <div key={i}><b>{c.name}</b>{c.class && ' · ' + c.class}</div>)}{x.school}</>
}

export function JoinSheet({ parent, onClose }) {
  const [code, setCode] = useState('')
  const [added, setAdded] = useState([])
  const [space, setSpace] = useState(null)
  const [err, setErr] = useState('')
  const [busy, setBusy] = useState(false)
  async function add(e) {
    e.preventDefault()
    if (!code.trim()) return setErr('Entrez un code.')
    setErr('')
    setBusy(true)
    try {
      const who = await store.checkInvite(code)
      if (parent && who.type !== 'parent') throw new Error('Ce code n\'est pas un code parent (P…).')
      setSpace(await store.join(code))
      setAdded((l) => [...l, who])
      setCode('')
    } catch (x) { setErr(x.message) }
    setBusy(false)
  }
  const close = () => { if (space) store.setSpace(space); onClose() }
  return (
    <Sheet title={parent ? 'Ajouter un enfant' : 'Ajouter un code'} onClose={close}>
      <form onSubmit={add}>
        <p>{parent ? 'Entrez un code parent. Il commence par P et ouvre tous vos enfants de la même école.' : 'Entrez le code remis par l\'école. Vous pouvez en ajouter plusieurs, l\'un après l\'autre.'}</p>
        {added.map((x, i) => <div className="found" key={i}><Invited x={x} /></div>)}
        <label className="lbl" htmlFor="join">{added.length ? 'Un autre code' : 'Code remis par l\'école'}</label>
        <input id="join" className="field code" autoCapitalize="characters" autoComplete="off" maxLength={14} placeholder="Ex : P7KQ2M9XD" value={code} onChange={(e) => setCode(e.target.value)} />
        <div className="err" role="alert">{err}</div>
        <div className="btns"><button className="btn out" type="button" onClick={close}>{added.length ? 'Terminer' : 'Annuler'}</button><button className="btn dark" disabled={busy}>{busy ? '…' : 'Ajouter'}</button></div>
      </form>
    </Sheet>
  )
}

export function Confirm({ title, text, submit, danger, onSubmit, onClose }) {
  return <FormSheet title={title} text={text} fields={[]} submit={submit} danger={danger} onSubmit={onSubmit} onClose={onClose} />
}

// ------------------------------------------------------------------ navigation

export function SyncDot({ s }) {
  const y = s.sync
  let cls = 'ok'
  let label = 'À jour'
  if (y.running && y.pending) { cls = 'run'; label = 'Envoi…' }
  else if (!y.online) { cls = 'off'; label = y.pending ? 'Hors ligne · ' + y.pending : 'Hors ligne' }
  else if (y.error) { cls = 'off'; label = 'À synchroniser' }
  else if (y.pending) { cls = 'run'; label = y.pending + ' en attente' }
  return <button className={'sync ' + cls} type="button" onClick={() => store.sync()} title={y.error || label}><i />{label}</button>
}

const wide = window.matchMedia('(min-width: 900px)')
const NAV_KEY = 'cartable241.menuMasque'

/**
 * Menu latéral. Grand écran : il reste affiché à côté de la page tant qu'on ne le masque pas,
 * et ce choix est gardé. Téléphone : il couvre la page, donc il se ferme une fois le choix fait.
 */
export function useSideNav() {
  const docked = useSyncExternalStore((fn) => { wide.addEventListener('change', fn); return () => wide.removeEventListener('change', fn) }, () => wide.matches)
  const [hidden, setHidden] = useState(() => { try { return localStorage.getItem(NAV_KEY) === '1' } catch { return false } })
  const [over, setOver] = useState(false)
  function toggle(show) {
    if (!docked) return setOver(show)
    setHidden(!show)
    try { localStorage.setItem(NAV_KEY, show ? '0' : '1') } catch { /* sans importance */ }
  }
  return { docked, open: docked ? !hidden : over, show: () => toggle(true), hide: () => toggle(false) }
}

export function Top({ title, sub, onBack, onMenu, badge, children }) {
  return (
    <header className="top">
      {onBack && <button className="back" type="button" onClick={onBack} aria-label="Retour">‹</button>}
      {onMenu && <button className="menu" type="button" onClick={onMenu} aria-label="Ouvrir le menu"><span /><span /><span />{badge > 0 && <i>{badge}</i>}</button>}
      <div className="grow"><h1>{title}</h1>{sub && <p>{sub}</p>}</div>
      {children}
    </header>
  )
}

/** Sur téléphone, le bouton retour d'Android ferme le menu. */
function BackCloses({ onHide }) { useBackClose(onHide); return null }

export function SideNav({ s, items, current, docked, onPick, onHide }) {
  const picked = docked ? () => {} : onHide
  useEffect(() => {
    if (!docked) return
    document.body.classList.add('docked')
    return () => document.body.classList.remove('docked')
  }, [docked])
  const here = store.current()
  const label = (x) => (x.key === 'family' ? (x.role === 'student' ? 'Mon espace élève' : 'Mes enfants') : x.school.name)
  return (
    <div className={docked ? 'sidenav-dock' : 'sidenav-ov'} onClick={(e) => { if (!docked && e.target === e.currentTarget) onHide() }}>
      {!docked && <BackCloses onHide={onHide} />}
      <nav className="sidenav" aria-label="Menu">
        <div className="dh"><img src="/icon192.png" alt="" /><div><b>Cartable241</b><small>{s.account?.name}</small></div>
          <button type="button" className="navhide" onClick={onHide} aria-label="Masquer le menu" title="Masquer le menu">«</button></div>
        <ul>
          {items.map((it) => (it.sep ? <li key={it.sep} className="dsep">{it.sep}</li> : (
            <li key={it.key}><button type="button" className={current === it.key ? 'on' : ''} aria-current={current === it.key ? 'page' : undefined} onClick={() => { picked(); onPick(it.key) }}>
              <span className="di"><Icon name={it.icon} /></span><span className="dl">{it.label}</span>{it.badge > 0 && <span className="dbadge">{it.badge}</span>}
            </button></li>
          )))}
          {s.account.spaces.length > 1 && <li className="dsep">Changer d'espace</li>}
          {s.account.spaces.length > 1 && s.account.spaces.map((x) => (
            <li key={x.key}><button type="button" className={here?.key === x.key ? 'on' : ''} onClick={() => { picked(); store.setSpace(x.key) }}>
              <span className="di"><Icon name={x.key === 'family' ? 'staff' : 'classes'} /></span><span className="dl">{label(x)}</span>
            </button></li>
          ))}
        </ul>
      </nav>
    </div>
  )
}

export function Seg({ options, value, onChange, label }) {
  return <div className="seg" role="group" aria-label={label}>{options.map(([k, l]) => <button key={k} type="button" className={value === k ? 'on' : ''} aria-pressed={value === k} onClick={() => onChange(k)}>{l}</button>)}</div>
}
export function Terms({ terms, value, onChange }) {
  return <Seg label="Période" value={value} onChange={onChange} options={Array.from({ length: terms }, (_, i) => [i + 1, (terms === 2 ? 'Sem. ' : 'Trim. ') + (i + 1)])} />
}

export function Photo({ hash, path, name, big }) {
  const url = store.photo(hash, path)
  const initials = String(name || '?').trim().split(/\s+/).slice(0, 2).map((w) => w[0]).join('').toUpperCase()
  return <span className={big ? 'avatar big' : 'avatar'}>{url ? <img src={url} alt="" /> : initials}</span>
}

export function PdfButton({ run, toast, children = 'PDF', className = 'btn out' }) {
  const [busy, setBusy] = useState(false)
  return <button className={className} type="button" disabled={busy} onClick={async () => {
    setBusy(true)
    try { await run(); if (!store.isNative()) toast('PDF téléchargé.') } catch (e) { toast('PDF impossible : ' + (e?.message || e)) } finally { setBusy(false) }
  }}>{busy ? 'Préparation…' : <>📄 {children}</>}</button>
}

export const Empty = ({ children }) => <div className="empty">{children}</div>

/** Partage un texte (WhatsApp, SMS…) ou le copie sur ordinateur. */
export async function shareText(text, toast) {
  try {
    if (store.isNative()) { const { Share } = await import('@capacitor/share'); await Share.share({ text }) } else { await navigator.clipboard.writeText(text); toast('Texte copié.') }
  } catch (e) {
    if (!/cancel/i.test(String(e?.message || e))) toast('Partage impossible.')
  }
}
