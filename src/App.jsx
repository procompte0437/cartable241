import { useEffect, useState, useSyncExternalStore } from 'react'
import { App as NativeApp } from '@capacitor/app'
import * as store from './store'
import { FormSheet, Invited, JoinSheet, Secret, SideNav, SyncDot, Top, spaceLabel, useSideNav } from './ui.jsx'
import { Bell } from './Notifications.jsx'
import SchoolSpace from './School.jsx'
import FamilySpace from './Family.jsx'
import { PrivacyLink } from './Privacy.jsx'
import { NewCodes, Signup } from './Signup.jsx'
import { BackCloses, PAGE, STEP, handleBack, useBackClose, watchBrowserBack } from './back.jsx'

function useStore() {
  useSyncExternalStore(store.subscribe, store.snapshot)
  return store.getState()
}

const Logo = () => <img className="logo" src="/icon192.png" alt="" />

// ------------------------------------------------------------------ connexion

const ROLE = { direction: 'Direction', censeur: 'Censeur', teacher: 'Enseignant' }

/** Ce que contient le code, avant d'entrer : la personne, son école, ses classes ou ses enfants. */
function Owner({ x }) {
  if (x.type === 'parent') return <div className="found"><small>Parent de</small><Invited x={x} /></div>
  return <div className="found"><small>{x.type === 'student' ? 'Élève' : ROLE[x.role]}</small><br /><b>{x.name}</b>{x.class && ' · ' + x.class}
    {(x.teaches || []).map((t) => <div key={t.subject}>{t.subject} : {t.classes.join(', ')}</div>)}
    <div>{x.school}</div></div>
}

function Welcome() {
  const [mode, setMode] = useState(location.hash === '#connexion' ? 'login' : 'home') // home | signup | login
  const [code, setCode] = useState('')
  const [who, setWho] = useState(null) // à qui appartient le code vérifié
  const [err, setErr] = useState('')
  const [busy, setBusy] = useState(false)
  const go = (m) => { setMode(m); setErr(''); setWho(null); setCode('') }

  useEffect(() => { if (location.hash === '#connexion') history.replaceState(history.state, '', '/') }, [])
  useBackClose(() => go('home'), mode !== 'home', STEP)
  useBackClose(() => setWho(null), mode === 'login' && !!who, STEP)

  async function submit(e) {
    e.preventDefault()
    if (!code.trim()) return setErr('Entrez votre code.')
    setErr('')
    setBusy(true)
    try {
      if (who) await store.enter(code)
      else setWho(await store.checkInvite(code))
    } catch (x) { setErr(x.message) }
    setBusy(false)
  }

  if (mode === 'signup') return <Signup onExit={() => go('home')} />

  if (mode === 'home') {
    return (
      <main className="lock start">
        <Logo /><h1>Cartable241</h1>
        <NewCodes list={store.getState().newCodes} />
        <button className="btn yellow" type="button" onClick={() => go('signup')}>Je suis élève et je m'inscris</button>
        <button className="btn dark" type="button" onClick={() => go('login')}>Se connecter</button>
        {!store.isNative() && <a className="linkbtn" href={store.adminUrl}>Administration</a>}
      </main>
    )
  }

  return (
    <main className="lock">
      <button className="back" type="button" aria-label="Retour" onClick={() => (who ? setWho(null) : go('home'))}>‹</button>
      <Logo /><h1>Se connecter</h1>
      <form onSubmit={submit}>
        {who ? <Owner x={who} /> : <><label className="lbl" htmlFor="code">Votre code</label><Secret id="code" letters value={code} onChange={setCode} />
          <p className="hint">Direction, enseignant, parent ou élève : c'est le code remis par l'établissement.</p></>}
        <div className="err" role="alert">{err}</div>
        <button className="btn dark" disabled={busy}>{busy ? 'Un instant…' : who ? 'Entrer' : 'Continuer'}</button>
      </form>
      <p className="hint">En vous connectant, vous acceptez la <PrivacyLink>politique de confidentialité</PrivacyLink>.</p>
    </main>
  )
}

function Relogin({ s }) {
  const [code, setCode] = useState('')
  const [err, setErr] = useState('')
  const [busy, setBusy] = useState(false)
  async function submit(e) {
    e.preventDefault()
    setErr('')
    setBusy(true)
    try { await store.relogin(code) } catch (x) { setErr(x.message); setBusy(false) }
  }
  return (
    <main className="lock">
      <Logo /><h1>Reconnectez-vous</h1><p>Entrez le code de {s.account?.name}. Rien n'est effacé de ce téléphone.</p>
      <form onSubmit={submit}>
        <label className="lbl" htmlFor="code">Votre code</label><Secret id="code" letters value={code} onChange={setCode} /><div className="err" role="alert">{err}</div>
        <button className="btn dark" disabled={busy}>Se reconnecter</button>
      </form>
      <button className="linkbtn" type="button" onClick={() => store.logout()}>Utiliser un autre code</button>
    </main>
  )
}

function Blocked() {
  const [msg, setMsg] = useState('')
  const { reason } = store.access()
  const others = store.getState().account.spaces.filter((x) => x.key !== store.getState().space)
  return (
    <main className="lock">
      <Logo />
      <h1>{reason === 'expired' ? 'Abonnement terminé' : 'Accès suspendu'}</h1>
      <p>{reason === 'expired' ? 'L\'abonnement de l\'école est terminé. Renouvelez-le auprès de Cartable241 : toutes les données sont gardées.' : 'Contactez Cartable241 pour rétablir l\'accès.'}</p>
      <button className="btn dark" type="button" onClick={async () => { try { await store.refreshAccount(); if (!store.access().ok) setMsg('Rien n\'a changé pour le moment.') } catch (e) { setMsg(e.message) } }}>Vérifier de nouveau</button>
      {reason !== 'account' && others.map((x) => <button key={x.key} className="btn out" type="button" onClick={() => store.setSpace(x.key)}>Ouvrir {x.school?.name || 'l\'espace famille'}</button>)}
      <div className="err">{msg}</div>
      <button className="linkbtn" type="button" onClick={() => store.logout()}>Se déconnecter</button>
    </main>
  )
}

// ------------------------------------------------------------------ mon compte (tous les profils)

/** simple : profil sans menu latéral (parent, élève, enseignant) ; l'aide et les autres espaces s'ouvrent d'ici. */
export function AccountView({ s, simple, onHelp }) {
  const [modal, setModal] = useState(null)
  const close = () => setModal(null)
  const others = s.account.spaces.filter((x) => x.key !== s.space)
  const owned = s.account.spaces.filter((x) => x.owner).map((x) => x.school.name)
  return (
    <div className="pad narrow">
      <div className="card">
        <div className="kv"><span>Nom</span><b>{s.account.name}</b></div>
        {s.account.phone && <div className="kv"><span>Téléphone</span><b>{s.account.phone}</b></div>}
      </div>
      {simple && others.map((x) => <button key={x.key} className="btn wide out" type="button" onClick={() => store.setSpace(x.key)}>Ouvrir « {spaceLabel(x)} »</button>)}
      <button className="btn wide dark" type="button" onClick={() => setModal('join')}>Ajouter un code de l'école</button>
      <p className="hint">Un ou plusieurs enfants, une autre école où vous enseignez : entrez les codes, tout s'ouvre sur ce téléphone.</p>
      <button className="btn wide out" type="button" onClick={() => setModal('name')}>Modifier mon nom</button>
      {simple && <button className="btn wide out" type="button" onClick={onHelp}>Aide</button>}
      <button className="btn wide out" type="button" onClick={() => setModal('logout')}>Se déconnecter</button>
      <button className="linkbtn red" type="button" onClick={() => setModal('delete')}>Supprimer mon compte</button>
      <p className="hint"><PrivacyLink>Politique de confidentialité</PrivacyLink></p>

      {modal === 'join' && <JoinSheet onClose={close} />}
      {modal === 'name' && <FormSheet title="Mon nom" initial={{ name: s.account.name }} fields={[{ k: 'name', label: 'Nom', required: true, max: 60 }]} onClose={close} onSubmit={(v) => store.saveProfile(v.name)} />}
      {modal === 'logout' && <FormSheet title="Se déconnecter ?" fields={[]} danger={s.sync.pending > 0} submit="Se déconnecter" onClose={close} onSubmit={store.logout}
        text={s.sync.pending ? 'Attention : ' + s.sync.pending + ' modification(s) ne sont pas encore envoyées et seront perdues.' : 'Il faudra internet et votre code pour revenir.'} />}
      {modal === 'delete' && <FormSheet title="Supprimer mon compte" danger submit="Supprimer définitivement" onClose={close} fields={[{ k: 'code', label: 'Votre code', type: 'secret', letters: true, required: true }]}
        text={owned.length ? 'Vous dirigez « ' + owned.join(' », « ') + ' ». L\'école, ses élèves, ses notes et ses bulletins seront effacés pour tout le monde. C\'est définitif.' : 'Votre compte sera effacé tout de suite. C\'est définitif.'}
        onSubmit={(v) => store.deleteAccount(v.code, owned.length > 0)} />}
    </div>
  )
}

function NoSpace({ s }) {
  return <><Top title="Cartable241" sub="Aucune école pour le moment"><SyncDot s={s} /></Top><AccountView s={s} /></>
}

// ------------------------------------------------------------------ application

export default function App() {
  const s = useStore()
  const [toastMsg, toast] = useState('')
  useEffect(() => { store.boot() }, [])
  useEffect(() => {
    if (!store.isNative()) return watchBrowserBack()
    const sub = NativeApp.addListener('backButton', () => { if (!handleBack()) NativeApp.minimizeApp() })
    return () => { sub.then((h) => h.remove()) }
  }, [])
  useEffect(() => { if (s.notice) { toast(s.notice); store.clearNotice() } }, [s.notice])
  useEffect(() => {
    if (!toastMsg) return
    const t = setTimeout(() => toast(''), 3500)
    return () => clearTimeout(t)
  }, [toastMsg])

  let page
  if (!s.ready) page = <main className="lock"><Logo /></main>
  else if (!s.token) page = <Welcome />
  else if (s.needsLogin) page = <Relogin s={s} />
  else if (!store.access().ok) page = <Blocked />
  else if (!s.space) page = <NoSpace s={s} />
  else page = <Space key={s.space} s={s} toast={toast} />
  return <>{page}{toastMsg && <div id="toast" role="status">{toastMsg}</div>}</>
}

/** Navigation d'un espace : une pile de pages, et un menu latéral pour la direction et le censeur seulement. */
function Space({ s, toast }) {
  const [stack, setStack] = useState([{ view: 'home' }])
  const nav = useSideNav()
  const simple = !store.isDirection() && !store.isCenseur()
  const page = stack[stack.length - 1]
  useEffect(() => { window.scrollTo(0, page.y || 0) }, [stack]) // eslint-disable-line react/exhaustive-deps
  const back = () => setStack((x) => (x.length > 1 ? x.slice(0, -1) : x))
  const bell = stack.length === 1 || nav.docked ? <Bell onClick={() => page.view !== 'alerts' && go('alerts')} /> : null
  const Body = s.space === 'family' ? FamilySpace : SchoolSpace
  const go = (view, params) => {
    const y = window.scrollY // au retour, on retrouve la liste où on l'avait laissée
    setStack((x) => [...x.slice(0, -1), { ...x[x.length - 1], y }, { view, ...params }])
  }
  return <>
    {stack.slice(1).map((_, i) => <BackCloses key={i} onBack={back} level={PAGE} />)}
    <Body s={s} toast={toast} page={page} back={back} go={go}
      header={({ title, sub, items, badge }) => {
        if (simple) return <Top title={title} sub={sub} onBack={stack.length > 1 ? back : null} onAccount={stack.length > 1 ? null : () => go('account')}><SyncDot s={s} />{bell}</Top>
        const main = (x) => ['account', 'help'].includes(x.view) || items.some((it) => it.key === x.view)
        const deep = nav.docked ? !main(page) : stack.length > 1 // sur ordinateur, le menu suffit pour les pages principales
        return <>
        <Top title={title} sub={sub} badge={badge} onMenu={nav.docked ? (nav.open ? null : nav.show) : (deep ? null : nav.show)} onBack={deep ? back : null}><SyncDot s={s} />{bell}</Top>
        {nav.open && <SideNav s={s} docked={nav.docked} items={[...items, { sep: 'Compte' }, { key: 'account', icon: 'account', label: 'Mon compte' }, { key: 'help', icon: 'help', label: 'Aide' }]} current={[...stack].reverse().find(main).view} onHide={nav.hide}
          onPick={(k) => setStack(k === 'home' ? [{ view: 'home' }] : [{ view: 'home' }, { view: k }])} />}
        </>
      }}
      account={<AccountView s={s} simple={simple} onHelp={() => go('help')} />} />
  </>
}
