import { useEffect, useState, useSyncExternalStore } from 'react'
import { App as NativeApp } from '@capacitor/app'
import * as store from './store'
import { FieldRow, FormSheet, Invited, JoinSheet, Secret, SideNav, SyncDot, Top, schoolFields, schoolValues, usePlaces, useSideNav } from './ui.jsx'
import SchoolSpace from './School.jsx'
import FamilySpace from './Family.jsx'
import { Signup } from './Signup.jsx'
import { BackCloses, PAGE, STEP, handleBack, useBackClose, watchBrowserBack } from './back.jsx'

function useStore() {
  useSyncExternalStore(store.subscribe, store.snapshot)
  return store.getState()
}

const Logo = () => <img className="logo" src="/icon192.png" alt="" />

// ------------------------------------------------------------------ connexion, création de compte

const ROLES = [
  ['school', '🏫', 'Je suis proviseur ou directeur', 'Enregistrer mon établissement'],
  ['staff', '👩‍🏫', 'Je suis enseignant ou censeur', 'Avec le code remis par l\'administration (E…)'],
  ['parent', '👨‍👩‍👧', 'Je suis parent', 'Avec le code parent remis par l\'école (P…)'],
  ['student', '🎒', 'Je suis élève et je veux voir mes notes', 'Avec le code élève remis par l\'école (S…)'],
]

function Welcome() {
  const [mode, setMode] = useState('home') // home | signup | login | role | form
  const [role, setRole] = useState(null)
  const [saved, setSaved] = useState(store.knownPhone)
  const [v, setV] = useState({ phone: '', name: '', code: '', confirm: '', invite: '', school: '', school_id: '', city: '', province_id: '', city_id: '' })
  const fields = schoolFields(usePlaces()).filter((f) => !f.show || f.show(v))
  const [found, setFound] = useState([]) // à qui appartiennent les codes vérifiés : un parent peut en donner plusieurs
  const [err, setErr] = useState('')
  const [busy, setBusy] = useState(false)
  const set = (k) => (e) => setV((o) => ({ ...o, [k]: typeof e === 'string' ? e : e.target.value }))
  const go = (m) => { setMode(m); setErr(''); setFound([]); setV((o) => ({ ...o, code: '', confirm: '', invite: '' })) }

  useBackClose(() => go('home'), mode !== 'home', STEP)
  useBackClose(() => go('role'), mode === 'form', STEP)

  async function check() {
    const code = v.invite.replace(/[^A-Za-z0-9]/g, '').toUpperCase()
    if (!code) throw new Error('Entrez le code remis par l\'école.')
    if (found.some((x) => x.code === code)) throw new Error('Ce code est déjà dans la liste.')
    const inv = await store.checkInvite(code)
    if (inv.type !== role) throw new Error('Ce code n\'est pas un code ' + { staff: 'du personnel', parent: 'parent', student: 'élève' }[role] + '.')
    setFound([...found, { ...inv, code }])
    // L'école a déjà écrit le nom et le numéro du parent : il n'a plus qu'à choisir son code.
    const known = role === 'parent' ? (found.length ? null : inv.parent) : { name: inv.name }
    setV((o) => ({ ...o, invite: '', name: (role === 'parent' ? known?.name : o.name || known.name) || o.name, phone: known?.phone || o.phone }))
  }
  async function addChild() {
    setErr('')
    setBusy(true)
    try { await check() } catch (x) { setErr(x.message) }
    setBusy(false)
  }

  async function submit(e) {
    e.preventDefault()
    setErr('')
    setBusy(true)
    try {
      if (mode === 'login') return await store.login(saved || v.phone, v.code)
      if (role !== 'school' && !found.length) return await check()
      if (v.invite.trim()) throw new Error('Touchez « Ajouter » pour le code de cet enfant, ou effacez-le.')
      const missing = role === 'school' && fields.find((f) => f.required && !String(v[f.k]).trim())
      if (missing) throw new Error('Remplissez « ' + missing.label + ' ».')
      if (v.code !== v.confirm) throw new Error('Les deux codes ne sont pas identiques.')
      await store.register({ ...v, invites: found.map((x) => x.code), school: role === 'school' ? schoolValues(v) : null })
    } catch (x) {
      setErr(x.message)
      if (mode === 'login') setV((o) => ({ ...o, code: '' }))
    } finally {
      setBusy(false)
    }
  }

  if (mode === 'signup') return <Signup onExit={() => go('home')} />

  if (mode === 'home') {
    return (
      <main className="lock start">
        <Logo /><h1>Cartable241</h1>
        <button className="btn yellow" type="button" onClick={() => go('signup')}>Je suis élève</button>
        <button className="btn dark" type="button" onClick={() => go('login')}>Se connecter</button>
        <button className="linkbtn" type="button" onClick={() => go('role')}>Créer un compte</button>
      </main>
    )
  }

  if (mode === 'role') {
    return (
      <main className="lock">
        <Logo /><h1>Créer mon compte</h1><p>Qui êtes-vous ?</p>
        <div className="roles">
          {ROLES.map(([k, icon, title, sub]) => <button key={k} type="button" onClick={() => { setRole(k); go('form') }}><span className="ico">{icon}</span><span><b>{title}</b><small>{sub}</small></span></button>)}
        </div>
        <button className="linkbtn" type="button" onClick={() => go('login')}>J'ai déjà un compte</button>
      </main>
    )
  }

  if (mode === 'login') {
    return (
      <main className="lock">
        <Logo /><h1>Se connecter</h1>
        <form onSubmit={submit}>
          {saved ? <div className="kv"><span>Compte <b>{saved}</b></span><button type="button" className="red" onClick={() => setSaved('')}>Autre numéro</button></div>
            : <><label className="lbl" htmlFor="phone">Numéro de téléphone</label><input id="phone" className="field" type="tel" autoComplete="tel" placeholder="Ex : 077 12 34 56" value={v.phone} onChange={set('phone')} /></>}
          <label className="lbl" htmlFor="code">Code d'accès</label>
          <Secret id="code" value={v.code} onChange={set('code')} />
          <div className="err" role="alert">{err}</div>
          <button className="btn dark" disabled={busy}>{busy ? 'Connexion…' : 'Se connecter'}</button>
        </form>
        <button className="btn out" type="button" onClick={() => go('home')}>Retour</button>
      </main>
    )
  }

  const invited = role !== 'school'
  return (
    <main className="lock">
      <h1>{ROLES.find((r) => r[0] === role)[2]}</h1>
      <form onSubmit={submit}>
        {invited && !found.length && <>
          <label className="lbl" htmlFor="invite">Code remis par l'école</label>
          <input id="invite" className="field code" autoCapitalize="characters" autoComplete="off" maxLength={14} placeholder="Ex : P7KQ2M9XD" value={v.invite} onChange={set('invite')} />
          <p className="hint">Vous n'avez pas de code ? Demandez-le au secrétariat de l'école. Si vous avez déjà un compte Cartable241, connectez-vous puis ajoutez ce code dans « Mon compte ».</p>
          {role === 'parent' && <p className="hint">Un seul code suffit pour tous vos enfants de la même école.</p>}
        </>}
        {found.map((x) => <div className="found row" key={x.code}><span className="grow"><Invited x={x} /></span>{found.length > 1 && <button type="button" className="rowlink" aria-label={'Retirer ' + x.name} onClick={() => setFound(found.filter((y) => y !== x))}>Retirer</button>}</div>)}
        {role === 'parent' && found.length > 0 && <>
          <label className="lbl" htmlFor="invite">Un enfant dans une autre école ? Entrez son code</label>
          <div className="addcode"><input id="invite" className="field code" autoCapitalize="characters" autoComplete="off" maxLength={14} placeholder="Facultatif" value={v.invite} onChange={set('invite')} onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); addChild() } }} />
            <button type="button" className="btn out" disabled={busy || !v.invite.trim()} onClick={addChild}>Ajouter</button></div>
        </>}
        {!invited && fields.map((f) => <FieldRow key={f.k} f={f} v={v} set={setV} />)}
        {(!invited || found.length > 0) && <>
          {found[0]?.parent && <p className="hint">Informations données par l'école. Corrigez-les si besoin.</p>}
          <label className="lbl" htmlFor="name">Votre nom</label><input id="name" className="field" maxLength={60} autoComplete="name" value={v.name} onChange={set('name')} />
          <label className="lbl" htmlFor="phone">Votre numéro de téléphone</label><input id="phone" className="field" type="tel" autoComplete="tel" placeholder="Ex : 077 12 34 56" value={v.phone} onChange={set('phone')} />
          <label className="lbl" htmlFor="code">Choisissez un code (6 chiffres)</label><Secret id="code" choose autoComplete="new-password" value={v.code} onChange={set('code')} />
          <label className="lbl" htmlFor="confirm">Confirmez le code</label><Secret id="confirm" autoComplete="new-password" value={v.confirm} onChange={set('confirm')} />
        </>}
        <div className="err" role="alert">{err}</div>
        <button className="btn dark" disabled={busy}>{busy ? 'Un instant…' : invited && !found.length ? 'Vérifier le code' : 'Créer mon compte'}</button>
      </form>
      <button className="btn out" type="button" onClick={() => go('role')}>Retour</button>
      <p className="hint">En créant un compte, vous acceptez la <a href="/confidentialite.html" target="_blank" rel="noreferrer">politique de confidentialité</a>.</p>
    </main>
  )
}

function Relogin({ s }) {
  const [code, setCode] = useState('')
  const [err, setErr] = useState('')
  return (
    <main className="lock">
      <Logo /><h1>Reconnectez-vous</h1><p>Entrez le code du compte {s.account?.phone}. Rien n'est effacé de ce téléphone.</p>
      <form onSubmit={async (e) => { e.preventDefault(); try { await store.relogin(code) } catch (x) { setErr(x.message); setCode('') } }}>
        <Secret aria-label="Code d'accès" value={code} onChange={setCode} /><div className="err" role="alert">{err}</div>
        <button className="btn dark">Se reconnecter</button>
      </form>
      <button className="linkbtn" type="button" onClick={() => store.logout()}>Utiliser un autre compte</button>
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

export function AccountView({ s, toast }) {
  const [modal, setModal] = useState(null)
  const places = usePlaces()
  const close = () => setModal(null)
  const owned = s.account.spaces.filter((x) => x.owner).map((x) => x.school.name)
  return (
    <div className="pad narrow">
      <div className="card">
        <div className="kv"><span>Nom</span><b>{s.account.name}</b></div>
        <div className="kv"><span>Téléphone</span><b>{s.account.phone}</b></div>
      </div>
      <button className="btn wide dark" type="button" onClick={() => setModal('join')}>Ajouter un code de l'école</button>
      <p className="hint">Un ou plusieurs enfants, une autre école où vous enseignez : entrez les codes, tout reste dans le même compte.</p>
      <button className="btn wide out" type="button" onClick={() => setModal('name')}>Modifier mon nom</button>
      <button className="btn wide out" type="button" onClick={() => setModal('code')}>Changer mon code d'accès</button>
      <button className="btn wide out" type="button" onClick={() => setModal('school')}>Créer une école</button>
      <button className="btn wide out" type="button" onClick={() => setModal('logout')}>Se déconnecter</button>
      <button className="linkbtn red" type="button" onClick={() => setModal('delete')}>Supprimer mon compte</button>
      <p className="hint"><a href="/confidentialite.html" target="_blank" rel="noreferrer">Politique de confidentialité</a></p>

      {modal === 'join' && <JoinSheet onClose={close} />}
      {modal === 'name' && <FormSheet title="Mon nom" initial={{ name: s.account.name }} fields={[{ k: 'name', label: 'Nom', required: true, max: 60 }]} onClose={close} onSubmit={(v) => store.saveProfile(v.name)} />}
      {modal === 'code' && <FormSheet title="Changer mon code" text="Vos autres téléphones seront déconnectés." onClose={close}
        fields={[{ k: 'current', label: 'Code actuel', type: 'secret', required: true }, { k: 'code', label: 'Nouveau code (6 chiffres)', type: 'secret', choose: true, required: true }, { k: 'confirm', label: 'Confirmez le nouveau code', type: 'secret', required: true }]}
        onSubmit={async (v) => { await store.changeCode(v.current, v.code, v.confirm); toast('Code modifié.') }} />}
      {modal === 'school' && <FormSheet title="Créer une école" fields={schoolFields(places)} submit="Créer" onClose={close} onSubmit={(x) => store.createSchool(schoolValues(x))} />}
      {modal === 'logout' && <FormSheet title="Se déconnecter ?" fields={[]} danger={s.sync.pending > 0} submit="Se déconnecter" onClose={close} onSubmit={store.logout}
        text={s.sync.pending ? 'Attention : ' + s.sync.pending + ' modification(s) ne sont pas encore envoyées et seront perdues.' : 'Il faudra internet pour vous reconnecter.'} />}
      {modal === 'delete' && <FormSheet title="Supprimer mon compte" danger submit="Supprimer définitivement" onClose={close} fields={[{ k: 'code', label: 'Votre code d\'accès', type: 'secret', required: true }]}
        text={owned.length ? 'Vous avez créé « ' + owned.join(' », « ') + ' ». L\'école, ses élèves, ses notes et ses bulletins seront effacés pour tout le monde. C\'est définitif.' : 'Votre compte sera effacé tout de suite. C\'est définitif.'}
        onSubmit={(v) => store.deleteAccount(v.code, owned.length > 0)} />}
    </div>
  )
}

function NoSpace({ s, toast }) {
  return <><Top title="Cartable241" sub="Aucune école pour le moment" onMenu={() => {}}><SyncDot s={s} /></Top><AccountView s={s} toast={toast} /></>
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
  else if (!s.space) page = <NoSpace s={s} toast={toast} />
  else page = <Space key={s.space} s={s} toast={toast} />
  return <>{page}{toastMsg && <div id="toast" role="status">{toastMsg}</div>}</>
}

/** Navigation d'un espace : une pile de pages, et le menu latéral pour les principales. */
function Space({ s, toast }) {
  const [stack, setStack] = useState([{ view: 'home' }])
  const nav = useSideNav()
  const page = stack[stack.length - 1]
  useEffect(() => { window.scrollTo(0, page.y || 0) }, [stack]) // eslint-disable-line react/exhaustive-deps
  const back = () => setStack((x) => (x.length > 1 ? x.slice(0, -1) : x))
  const Body = s.space === 'family' ? FamilySpace : SchoolSpace
  const go = (view, params) => {
    const y = window.scrollY // au retour, on retrouve la liste où on l'avait laissée
    setStack((x) => [...x.slice(0, -1), { ...x[x.length - 1], y }, { view, ...params }])
  }
  return <>
    {stack.slice(1).map((_, i) => <BackCloses key={i} onBack={back} level={PAGE} />)}
    <Body s={s} toast={toast} page={page} back={back} go={go}
      header={({ title, sub, items, badge }) => {
        const main = (x) => ['account', 'help'].includes(x.view) || items.some((it) => it.key === x.view)
        const deep = nav.docked ? !main(page) : stack.length > 1 // sur ordinateur, le menu suffit pour les pages principales
        return <>
        <Top title={title} sub={sub} badge={badge} onMenu={nav.docked ? (nav.open ? null : nav.show) : (deep ? null : nav.show)} onBack={deep ? back : null}><SyncDot s={s} /></Top>
        {nav.open && <SideNav s={s} docked={nav.docked} items={[...items, { sep: 'Compte' }, { key: 'account', icon: 'account', label: 'Mon compte' }, { key: 'help', icon: 'help', label: 'Aide' }]} current={[...stack].reverse().find(main).view} onHide={nav.hide}
          onPick={(k) => setStack(k === 'home' ? [{ view: 'home' }] : [{ view: 'home' }, { view: k }])} />}
        </>
      }}
      account={<AccountView s={s} toast={toast} />} />
  </>
}
