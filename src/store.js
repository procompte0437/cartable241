// Données de Cartable241 : lecture/écriture locale + synchronisation en arrière-plan.
//
// Un compte peut avoir plusieurs « espaces » : une ou plusieurs écoles (direction,
// enseignant) et la famille (parent, élève). Le personnel travaille hors ligne :
// chaque modification est enregistrée tout de suite avec dirty = true, puis envoyée
// dès que le réseau est là. La famille reçoit une copie en lecture, gardée hors ligne.

import * as db from './db'
import { startAlerts, stopAlerts } from './alerts'

const BASE = (import.meta.env.VITE_API_URL || '').replace(/\/+$/, '')
// Dans l'ordre des dépendances (comme SyncService) : une évaluation part avant ses notes.
const TABLES = ['classes', 'subjects', 'staff', 'courses', 'lessons', 'programs', 'students', 'evaluations', 'grades', 'absences', 'remarks', 'notices', 'reports', 'fees', 'payments']
const BATCH = 1000

const emptyData = () => Object.fromEntries(TABLES.map((t) => [t, []]))

const state = {
  ready: false,
  token: null,
  account: null,
  needsLogin: false,
  clockOffset: 0,
  space: null, // 's12' (école 12) ou 'family'
  data: emptyData(),
  family: [],
  seenAt: 0, // dernière lecture des messages
  photos: {},
  notice: null,
  signups: [], // inscriptions d'élèves qui attendent internet, sans leur photo
  newCodes: [], // codes reçus après une inscription, gardés jusqu'à « C'est noté »
  alertsOff: false, // notifications coupées sur ce téléphone
  notes: null, // notifications reçues ; null tant qu'elles n'ont jamais été chargées
  notesSeen: 0, // dernière notification lue
  sync: { running: false, pending: 0, error: '', online: navigator.onLine },
}

const listeners = new Set()
let version = 0
export function subscribe(fn) { listeners.add(fn); return () => listeners.delete(fn) }
export function snapshot() { return version }
export function getState() { return state }
function emit() {
  version++
  for (const fn of listeners) fn()
}

// ---------------------------------------------------------------- réseau

export class ApiError extends Error {
  constructor(message, status, data) {
    super(message)
    this.status = status
    this.data = data
  }
}

async function http(path, { method = 'GET', json, body, raw } = {}) {
  const headers = { Accept: 'application/json' }
  if (state.token) headers.Authorization = 'Bearer ' + state.token
  if (json !== undefined) {
    headers['Content-Type'] = 'application/json'
    body = JSON.stringify(json)
  }
  let res
  try {
    res = await fetch(BASE + '/api/app' + path, { method, headers, body })
  } catch {
    throw new ApiError('Pas de connexion internet.', 0)
  }
  if (raw && res.ok) return res
  const data = await res.json().catch(() => null)
  if (!res.ok) {
    if (res.status === 401 && state.token) { state.needsLogin = true; emit() }
    if (data?.account) await saveAccount(data.account) // droits retirés, école expirée…
    const msg = (data?.errors && Object.values(data.errors)[0]?.[0]) || (res.status === 429 ? 'Trop d\'essais. Attendez une minute.' : data?.message)
    throw new ApiError(msg || 'Une erreur est survenue.', res.status, data)
  }
  if (!data) throw new ApiError('Le serveur ne répond pas correctement.', res.status)
  return data
}
const post = (path, json = {}) => http(path, { method: 'POST', json })

function deviceName() {
  const ua = navigator.userAgent
  const os = /Android/i.test(ua) ? 'Android' : /iPhone|iPad/i.test(ua) ? 'iPhone' : /Windows/i.test(ua) ? 'Windows' : /Mac/i.test(ua) ? 'Mac' : 'Appareil'
  return os + ' · ' + (isNative() ? 'application' : 'navigateur')
}
/** Back-office de gestion, sur le serveur. En développement, il n'est pas sur le même port que l'application. */
export const adminUrl = (BASE || (import.meta.env.DEV ? 'http://localhost:8000' : '')) + '/gestion/connexion'
export const isNative = () => !!window.Capacitor?.isNativePlatform?.()

// ---------------------------------------------------------------- démarrage, compte

let booted = false
export async function boot() {
  if (booted) return
  booted = true
  db.persist()
  const [token, account, clock, space, family, seen, notes, notesSeen] = await Promise.all(['token', 'account', 'clockOffset', 'space', 'family', 'seenAt', 'notes', 'notesSeen'].map(db.meta.get))
  Object.assign(state, { token: token || null, account: account || null, clockOffset: clock || 0, family: family || [], seenAt: seen || 0, notes: notes || null, notesSeen: notesSeen || 0 })
  pickSpace(space)
  if (state.token) await reload()
  await readSignups()
  await readNewCodes()
  state.ready = true
  emit()
  if (state.token) startBackgroundSync()
  // Sans compte aussi, une inscription en attente part dès que possible.
  window.addEventListener('online', sendSignups)
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') sendSignups() })
  setInterval(sendSignups, 60000)
  sendSignups()
}

/** Garde l'espace demandé s'il existe encore, sinon le premier disponible. */
function pickSpace(key) {
  const spaces = state.account?.spaces || []
  state.space = (spaces.find((x) => x.key === key) || spaces[0])?.key || null
}

export const current = () => state.account?.spaces?.find((x) => x.key === state.space) || null
export const schoolId = () => current()?.school?.id || null
export const isDirection = () => current()?.role === 'direction'
/** Le censeur voit toutes les classes et distribue leurs codes. */
export const isCenseur = () => current()?.role === 'censeur'

export async function setSpace(key) {
  pickSpace(key)
  gradeCodes.clear()
  await db.meta.set('space', state.space)
  await reload()
  emit()
  sync()
}

async function saveAccount(account) {
  const before = state.account?.spaces || []
  state.account = account
  state.clockOffset = account.serverTime ? account.serverTime - Date.now() : state.clockOffset
  // École quittée : ses données ne restent pas sur ce téléphone.
  for (const old of before) {
    if (old.school && !account.spaces.some((x) => x.key === old.key)) {
      await db.dropSchool(old.school.id)
      await db.meta.set('cursor' + old.school.id, null)
    }
  }
  await db.meta.set('account', account)
  await db.meta.set('clockOffset', state.clockOffset)
  if (!current()) { pickSpace(null); await reload() }
}

async function startSession(data) {
  try { localStorage.removeItem('cartable241_phone') } catch { /* reste d'une ancienne version */ }
  await db.clearAll()
  Object.assign(state, { token: data.token, account: null, needsLogin: false, space: null, data: emptyData(), family: [], seenAt: 0, notes: null, notesSeen: 0 })
  await db.meta.set('token', data.token)
  await saveAccount(data.account)
  emit()
  startBackgroundSync()
}

/** Provinces et villes des listes déroulantes. La dernière liste reçue sert hors ligne. */
const PLACES_KEY = 'cartable241.places'
export function savedPlaces() { try { return JSON.parse(localStorage.getItem(PLACES_KEY)) || [] } catch { return [] } }
export async function loadPlaces() {
  const { provinces } = await http('/places')
  try { localStorage.setItem(PLACES_KEY, JSON.stringify(provinces)) } catch { /* sans importance */ }
  return provinces
}

/** Établissements du pays : undefined le temps de les charger, null si le chargement a échoué. */
let schoolList
let schoolsAsked = false
export function schools() {
  if (!schoolsAsked) {
    schoolsAsked = true
    http('/places/schools').then((r) => { schoolList = r.schools }, (e) => {
      schoolList = e.status === 404 ? [] : null
      if (e.status !== 404) setTimeout(() => { forgetSchools(); emit() }, 5000) // nouvel essai
    }).finally(emit)
  }
  return schoolList
}
/** Une école vient d'être prise ou créée : la liste sera relue. */
function forgetSchools() { schoolsAsked = false }

// ---------------------------------------------------------------- inscription d'un élève par lui-même

const readList = (key) => { try { return JSON.parse(localStorage.getItem(key)) } catch { return null } }
const keepList = (key, list) => { try { localStorage.setItem(key, JSON.stringify(list)) } catch { /* sans importance */ } return list }
const OPEN_KEY = 'cartable241.ouvertes'
const CLASSES_KEY = 'cartable241.classes.'
export const savedOpenSchools = () => readList(OPEN_KEY)
/** Tous les établissements, avec leur ville : d'abord ceux qui utilisent déjà Cartable241 (open). */
export async function loadOpenSchools() {
  const [{ schools: all }, places] = await Promise.all([http('/places/schools'), loadPlaces()])
  const cities = new Map(places.flatMap((p) => p.cities.map((c) => [c.id, c.name])))
  return keepList(OPEN_KEY, all.map((x) => ({ id: x.id, name: x.name, city: cities.get(x.cityId) || '', open: x.taken })).sort((a, b) => b.open - a.open))
}
export const savedClasses = (school) => readList(CLASSES_KEY + school)
export const loadClasses = async (school) => keepList(CLASSES_KEY + school, (await http('/places/schools/' + school + '/classes')).classes)

async function readSignups() {
  state.signups = ((await db.meta.get('signups')) || []).map(({ photo: _p, ...x }) => x) // eslint-disable-line no-unused-vars
}
async function readNewCodes() {
  state.newCodes = (await db.meta.get('newCodes')) || []
}
export async function dropNewCode(uid) {
  await db.meta.set('newCodes', ((await db.meta.get('newCodes')) || []).filter((x) => x.uid !== uid))
  await readNewCodes()
  emit()
}
async function dropSignup(uid) {
  await db.meta.set('signups', ((await db.meta.get('signups')) || []).filter((x) => x.uid !== uid))
  await readSignups()
  emit()
}
/** Gardée d'abord sur le téléphone, puis envoyée. « code » manque si l'école avait déjà la fiche de l'élève : elle le remet elle-même. */
export async function signup(row) {
  const uid = newUid('e')
  await signupRun // un envoi déjà commencé ne connaît pas encore celle-ci
  await db.meta.set('signups', [...((await db.meta.get('signups')) || []), { ...row, uid }])
  await readSignups()
  emit()
  const refused = await sendSignups(uid)
  if (refused) throw new Error(refused)
  return { uid, sent: !state.signups.some((x) => x.uid === uid), code: state.newCodes.find((x) => x.uid === uid)?.code || null }
}
let signupRun = null
/** Envoie tout ce qui attend. Renvoie le motif si l'inscription « mine » est refusée. */
function sendSignups(mine) {
  signupRun ||= (async () => {
    let refused = null
    let sent = false
    for (const x of (await db.meta.get('signups')) || []) {
      const body = new FormData()
      for (const k of ['uid', 'class', 'last_name', 'first_name']) body.append(k, x[k])
      body.append('photo', x.photo, 'photo.jpg')
      try {
        const { code } = await http('/places/schools/' + x.school + '/students', { method: 'POST', body })
        sent = true
        if (code) {
          await db.meta.set('newCodes', [...((await db.meta.get('newCodes')) || []).filter((c) => c.uid !== x.uid), { uid: x.uid, name: studentName(x), school: x.school, class: x.class, code }])
          await readNewCodes()
        }
      } catch (e) {
        if (e.status === 0) break
        if (e.status !== 422) continue // serveur occupé : on garde et on réessaiera
        if (x.uid === mine) refused = e.message
        else state.notice = 'Inscription de ' + studentName(x) + ' refusée : ' + e.message
      }
      await dropSignup(x.uid)
    }
    if (sent) sync() // l'enseignant connecté sur ce téléphone voit l'élève arriver
    return refused
  })().finally(() => { signupRun = null })
  return signupRun
}

export const checkInvite = (invite) => post('/invite', { invite })
/** Le code suffit : le serveur sait à qui il appartient et renvoie son espace. */
export async function enter(code) {
  await startSession(await post('/enter', { code, device: deviceName() }))
}
/** Jeton révoqué : on se reconnecte sans effacer ce qui attend d'être envoyé. */
export async function relogin(code) {
  const mine = current()
  const data = /^\d{6}$/.test(code.trim()) && state.account?.phone // ancien compte : numéro et code à 6 chiffres
    ? await post('/login', { phone: state.account.phone, code: code.trim(), device: deviceName() })
    : await post('/enter', { code, device: deviceName() })
  // Le code de quelqu'un d'autre enverrait à son nom ce qui attend sur ce téléphone.
  const same = !mine || data.account.spaces.some((x) => x.key === mine.key && x.staff === mine.staff && x.role === mine.role)
  state.token = data.token
  if (!same) {
    try { await post('/logout') } catch { /* le jeton ne sert plus */ }
    state.token = (await db.meta.get('token')) || null
    throw new Error('Ce code est celui d\'une autre personne.')
  }
  state.needsLogin = false
  await db.meta.set('token', data.token)
  await saveAccount(data.account)
  emit()
  sync()
}

async function forgetAll() {
  stopBackgroundSync()
  if (isNative()) await stopAlerts().catch(() => {})
  alertsFor = null
  gradeCodes.clear()
  await db.clearAll()
  for (const url of Object.values(state.photos)) if (url) URL.revokeObjectURL(url)
  Object.assign(state, { token: null, account: null, needsLogin: false, space: null, data: emptyData(), family: [], photos: {}, notice: null, alertsOff: false, notes: null, notesSeen: 0 })
  state.sync.pending = 0
  emit()
}
export async function logout() {
  try { await post('/logout') } catch { /* hors ligne : on oublie quand même le jeton */ }
  await forgetAll()
}
export async function deleteAccount(code, withSchools) {
  await post('/account/delete', { code, with_schools: withSchools })
  await forgetAll()
}

async function accountCall(path, json) {
  const data = await post(path, json)
  await saveAccount(data.account)
  if (data.space) await setSpace(data.space)
  emit()
}
/** Ajoute un code sans quitter la page ; renvoie l'espace à ouvrir ensuite. */
export async function join(invite) {
  const data = await post('/join', { invite })
  await saveAccount(data.account)
  emit()
  return data.space
}
export const saveProfile = (name) => accountCall('/profile', { name })
export const saveSchool = (values) => accountCall('/schools/' + schoolId(), values)
export async function refreshAccount() {
  await saveAccount((await http('/me')).account)
  emit()
}

export function now() { return Date.now() + (state.clockOffset || 0) }

/** Accès à l'espace ouvert. La famille n'a pas d'abonnement. */
export function access() {
  if (state.account?.blocked) return { ok: false, reason: 'account' }
  const school = current()?.school
  if (!school) return { ok: true }
  if (school.blocked) return { ok: false, reason: 'blocked' }
  if (now() >= school.endsAt) return { ok: false, reason: 'expired' }
  return { ok: true, daysLeft: Math.ceil((school.endsAt - now()) / 86400000) }
}

// ---------------------------------------------------------------- données de l'école

const byName = (a, b) => studentName(a).localeCompare(studentName(b), 'fr')
const ORDER = {
  classes: (a, b) => a.position - b.position || a.name.localeCompare(b.name, 'fr', { numeric: true }),
  subjects: (a, b) => a.position - b.position || a.name.localeCompare(b.name, 'fr'),
  staff: (a, b) => a.name.localeCompare(b.name, 'fr'),
  students: byName,
  evaluations: (a, b) => (a.held_on < b.held_on ? 1 : a.held_on > b.held_on ? -1 : a.uid < b.uid ? 1 : -1),
  absences: (a, b) => (a.day + a.slot < b.day + b.slot ? 1 : -1),
  notices: (a, b) => b.sent_at - a.sent_at,
  fees: (a, b) => (a.due_on || '').localeCompare(b.due_on || '') || a.name.localeCompare(b.name, 'fr'),
  payments: (a, b) => b.paid_on.localeCompare(a.paid_on) || b.updatedAt - a.updatedAt,
}
export function studentName(s) { return s ? (s.last_name + ' ' + (s.first_name || '')).trim() : '—' }

async function reload() {
  const id = schoolId()
  const data = emptyData()
  // Tout ce qui attend, dans toutes les écoles du compte : c'est ce qu'une déconnexion perdrait.
  const pending = (await db.allRows()).filter((r) => r.dirty).length + Object.keys((await db.meta.get('reasons')) || {}).length + ((await db.meta.get('uploads')) || []).length + Object.keys((await db.meta.get('childPhotos')) || {}).length
  if (id) {
    for (const r of await db.rowsOf(id)) {
      if (!r.deleted) data[r.t]?.push(r)
    }
    // Les écrans travaillent sur l'année en cours ; les évaluations et absences passées restent sur le téléphone.
    const year = current().school.year
    data.evaluations = data.evaluations.filter((e) => (e.year || year) === year)
    data.absences = data.absences.filter((a) => a.day >= yearStart(year))
    for (const [t, fn] of Object.entries(ORDER)) data[t].sort(fn)
  }
  if (id !== schoolId()) return // l'espace a changé pendant la lecture
  state.data = data
  state.sync.pending = pending
}

/** Premier jour pris en compte pour une année scolaire (comme School::yearStart). */
export const yearStart = (year) => year.slice(0, 4) + '-08-01'

export const find = (table, uid) => state.data[table].find((r) => r.uid === uid) || null
export const subjectOf = (course) => find('subjects', course?.subject_uid)?.name || 'Matière'
export const className = (uid) => find('classes', uid)?.name || 'Sans classe'
export const studentsOf = (classUid) => state.data.students.filter((x) => x.class_uid === classUid)

export function newUid(prefix) {
  const r = crypto.getRandomValues(new Uint32Array(2))
  return prefix + Date.now().toString(36) + r[0].toString(36) + r[1].toString(36)
}

/** Enregistre une ou plusieurs lignes sur le téléphone, puis programme l'envoi. */
export async function save(table, rows) {
  const id = schoolId()
  const known = new Map(state.data[table].map((r) => [r.uid, r]))
  await db.putRows([].concat(rows).map((row) => {
    const old = known.get(row.uid)
    // Toujours après la version connue, même si l'horloge du téléphone retarde.
    const updatedAt = Math.max(now(), (old?.updatedAt || 0) + 1)
    return { ...old, deleted: false, ...row, k: db.rowKey(id, table, row.uid), s: id, t: table, updatedAt, dirty: true }
  }))
  await reload()
  emit()
  clearTimeout(timer)
  timer = setTimeout(sync, 1200)
}
export const remove = (table, uid) => save(table, { ...find(table, uid), uid, deleted: true })

// Identifiants calculés : deux téléphones qui notent le même élève écrivent la même ligne.
export const gradeUid = (evalUid, studentUid) => evalUid + '.' + studentUid
export const absenceUid = (day, slot, studentUid) => day + '.' + slot + '.' + studentUid
export const programUid = (courseUid, year) => courseUid + '.' + year
export const remarkUid = (term, courseUid, studentUid) => term + '.' + (courseUid || '_') + '.' + studentUid

// ---------------------------------------------------------------- code des notes

const GRADE_FREE = 3600000 // une heure pour corriger librement, comme GradeLockService
const gradeCodes = new Map() // classe → code entré, oublié à la fermeture
/** Note enregistrée depuis plus d'une heure : un enseignant a besoin du code de la classe. */
export const gradeLocked = (g) => !isDirection() && !!g && (g.absent || g.value !== null) && now() - g.updatedAt > GRADE_FREE
export const gradeCode = (classUid) => gradeCodes.get(classUid)
/** Vérifié tout de suite avec internet ; sinon le serveur le vérifiera en recevant les notes. */
export async function unlockGrades(classUid, code) {
  let checked = true
  try { await post('/schools/' + schoolId() + '/classes/' + classUid + '/check', { code }) } catch (e) {
    if (e.status !== 0) throw e
    checked = false
  }
  gradeCodes.set(classUid, code)
  emit()
  return checked
}

// ---------------------------------------------------------------- appels en ligne de la direction

/** Les bulletins sont calculés par le serveur : on lui envoie d'abord tout ce qui attend. */
export async function reports(action, classUid, term) {
  await sync()
  if (state.sync.error || !state.sync.online) throw new Error(state.sync.error || 'Il faut internet pour calculer les bulletins.')
  if (state.sync.pending) throw new Error('Des données attendent encore d\'être envoyées. Réessayez.')
  const res = await post('/schools/' + schoolId() + '/reports', { class: classUid, term, action })
  if (action !== 'preview') await sync()
  return res
}
/** Passage d'année : tout doit être envoyé avant, le serveur applique les décisions d'un coup. */
export async function nextYear(from, moves) {
  await sync()
  if (state.sync.error || !state.sync.online) throw new Error(state.sync.error || 'Il faut internet pour passer à l\'année suivante.')
  if (state.sync.pending) throw new Error('Des données attendent encore d\'être envoyées. Réessayez.')
  await accountCall('/schools/' + schoolId() + '/year', { from, moves, copy_fees: true })
  await sync()
}
export async function renewCodes(type, uid) {
  await post('/schools/' + schoolId() + '/' + type + '/' + uid + '/codes')
  await sync()
}

async function readImage(file) {
  const bitmap = await createImageBitmap(file).catch(() => null)
  if (!bitmap) throw new Error('Image illisible.')
  return bitmap
}
/** Photo carrée d'un élève, assez grande pour rester nette sur le téléphone de l'enseignant. */
export async function shrink(file) {
  const bitmap = await readImage(file)
  const side = Math.min(bitmap.width, bitmap.height)
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 480
  canvas.getContext('2d').drawImage(bitmap, (bitmap.width - side) / 2, (bitmap.height - side) / 2, side, side, 0, 0, 480, 480)
  return new Promise((resolve) => canvas.toBlob(resolve, 'image/jpeg', 0.85))
}
export async function uploadPhoto(studentUid, file) {
  const body = new FormData()
  body.append('photo', await shrink(file), 'photo.jpg')
  await sync() // l'élève doit exister sur le serveur
  await http('/schools/' + schoolId() + '/students/' + studentUid + '/photo', { method: 'POST', body })
  await sync()
}

const loading = new Set()
/** Adresse locale d'une photo (gardée sur le téléphone), ou null le temps de la charger. */
export function photo(hash, path) {
  if (!hash) return null
  if (hash in state.photos) return state.photos[hash]
  if (!loading.has(hash)) {
    loading.add(hash)
    photoBlob(hash, path).then((blob) => { state.photos[hash] = blob ? URL.createObjectURL(blob) : null; emit() })
      .catch(() => {}).finally(() => loading.delete(hash))
  }
  return null
}
export async function photoBlob(hash, path) {
  if (!hash) return null
  let blob = await db.get('photos', hash)
  if (!blob) {
    blob = await (await http(path, { raw: true })).blob()
    await db.put('photos', blob, hash)
  }
  return blob
}

// ---------------------------------------------------------------- photos des devoirs et messages

export const MAX_IMAGES = 5
const IMAGE_BYTES = 1400000 // un peu moins que la limite du serveur
export const imagePath = (hash) => '/schools/' + schoolId() + '/images/' + hash

/** Réduit une photo en gardant l'écriture lisible, la garde sur le téléphone et renvoie son empreinte. */
export async function prepareImage(file) {
  const bitmap = await readImage(file)
  for (const [side, quality] of [[1600, 0.8], [1600, 0.6], [1200, 0.6], [900, 0.5]]) {
    const ratio = Math.min(1, side / Math.max(bitmap.width, bitmap.height))
    const canvas = document.createElement('canvas')
    canvas.width = Math.max(1, Math.round(bitmap.width * ratio))
    canvas.height = Math.max(1, Math.round(bitmap.height * ratio))
    const ctx = canvas.getContext('2d')
    ctx.fillStyle = '#fff' // une image transparente ne devient pas noire
    ctx.fillRect(0, 0, canvas.width, canvas.height)
    ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height)
    const blob = await new Promise((resolve) => canvas.toBlob(resolve, 'image/jpeg', quality))
    if (!blob || blob.size > IMAGE_BYTES) continue
    const hash = [...new Uint8Array(await crypto.subtle.digest('SHA-1', await blob.arrayBuffer()))].map((b) => b.toString(16).padStart(2, '0')).join('')
    await db.put('photos', blob, hash)
    return hash
  }
  throw new Error('Cette image est trop lourde.')
}

/** Enregistre le message, puis ses nouvelles photos partent derrière lui, dès qu'il y a internet. */
export async function saveNotice(row) {
  const old = find('notices', row.uid)?.images || []
  const queue = (await db.meta.get('uploads')) || []
  const fresh = (row.images || []).filter((h) => !old.includes(h) && !queue.some((u) => u.hash === h && u.s === schoolId()))
  if (fresh.length) await db.meta.set('uploads', [...queue, ...fresh.map((hash) => ({ s: schoolId(), hash }))])
  await save('notices', row)
}
async function sendImages(id, token) {
  for (const { s: school, hash } of (await db.meta.get('uploads')) || []) {
    if (school !== id) continue
    const blob = await db.get('photos', hash)
    if (blob) {
      const body = new FormData()
      body.append('image', blob, 'image.jpg')
      try {
        await http('/schools/' + id + '/images/' + hash, { method: 'POST', body })
      } catch (e) {
        if (![404, 422].includes(e.status)) throw e // réseau ou serveur : on garde et on réessaiera
        // Message écrit pendant cet envoi : il partira au prochain tour, sa photo ensuite.
        if (e.status === 404 && (await db.rowsOf(id)).some((r) => r.t === 'notices' && r.dirty && !r.deleted && r.images?.includes(hash))) continue
        if (e.status === 422) state.notice = 'Une photo n\'a pas pu être envoyée : ' + e.message
      }
    }
    if (state.token !== token) return
    await db.meta.set('uploads', ((await db.meta.get('uploads')) || []).filter((u) => u.s !== id || u.hash !== hash))
  }
}
/** Photos des devoirs récents, chargées d'avance pour être lisibles sans internet. */
async function prefetchImages(children) {
  const since = now() - 14 * 86400000
  for (const c of children) {
    for (const n of c.notices.filter((x) => x.sent_at > since)) {
      for (const h of n.images || []) await photoBlob(h, '/family/' + c.id + '/images/' + h)
    }
  }
}

export const studentPhotoPath = (uid) => '/schools/' + schoolId() + '/students/' + uid + '/photo'

// ---------------------------------------------------------------- famille

export async function explainAbsence(childId, absenceId, reason) {
  const queue = (await db.meta.get('reasons')) || {}
  await db.meta.set('reasons', { ...queue, [absenceId]: { child: childId, reason } })
  state.family = await withReasons(state.family)
  await db.meta.set('family', state.family)
  await reload()
  emit()
  sync()
}
/** Motifs et photos ajoutés sans connexion : montrés tout de suite, envoyés dès que possible. */
async function withReasons(children) {
  const queue = (await db.meta.get('reasons')) || {}
  const photos = (await db.meta.get('childPhotos')) || {}
  return children.map((c) => ({ ...c, photo_hash: photos[c.id] || c.photo_hash, absences: c.absences.map((a) => (queue[a.id] ? { ...a, parent_reason: queue[a.id].reason } : a)) }))
}
async function sendReasons(token) {
  for (const [id, { child, reason }] of Object.entries((await db.meta.get('reasons')) || {})) {
    try {
      await post('/family/' + child + '/absences/' + id, { reason })
    } catch (e) {
      if (![403, 404, 422].includes(e.status)) throw e // réseau ou serveur : on garde et on réessaiera
      state.notice = 'Un motif d\'absence n\'a pas pu être envoyé : ' + e.message
    }
    if (state.token !== token) return
    const queue = (await db.meta.get('reasons')) || {}
    if (queue[id]?.reason === reason) { delete queue[id]; await db.meta.set('reasons', queue) } // sauf s'il a été modifié entre-temps
  }
}
/** Photo prise par un parent : visible tout de suite ici, puis chez les enseignants dès qu'il y a internet. */
export async function saveChildPhoto(childId, file) {
  const blob = await shrink(file)
  const hash = newUid('photo')
  await db.put('photos', blob, hash)
  await db.meta.set('childPhotos', { ...(await db.meta.get('childPhotos')), [childId]: hash })
  state.family = await withReasons(state.family)
  await db.meta.set('family', state.family)
  await reload()
  emit()
  sync()
}
async function sendChildPhotos(token) {
  for (const [id, hash] of Object.entries((await db.meta.get('childPhotos')) || {})) {
    const blob = await db.get('photos', hash)
    if (blob) {
      const body = new FormData()
      body.append('photo', blob, 'photo.jpg')
      try {
        await http('/family/' + id + '/photo', { method: 'POST', body })
      } catch (e) {
        if (![403, 404, 422].includes(e.status)) throw e // réseau ou serveur : on garde et on réessaiera
        state.notice = 'La photo n\'a pas pu être envoyée : ' + e.message
      }
    }
    if (state.token !== token) return
    const queue = (await db.meta.get('childPhotos')) || {}
    if (queue[id] === hash) { delete queue[id]; await db.meta.set('childPhotos', queue) } // sauf si une autre photo a été prise
  }
}
export async function unlinkChild(childId) {
  await gotFamily(await http('/family/' + childId, { method: 'DELETE' }))
}
export async function markRead() {
  state.seenAt = now()
  await db.meta.set('seenAt', state.seenAt)
  emit()
}

let alertsFor = null // jeton pour lequel le relevé en arrière-plan est en place
/** fresh : des nouveautés viennent d'arriver, le téléphone les relève tout de suite. */
async function watchAlerts(fresh) {
  if (!isNative()) return
  if (alertsFor === state.token && !fresh && !state.alertsOff) return
  const token = state.token
  const ok = await startAlerts(BASE, token)
  if (state.token !== token) return
  alertsFor = token
  state.alertsOff = !ok
}

/** Nouveautés qui concernent ce compte, tous ses espaces ensemble. */
async function loadNotes(token) {
  const { notifications: notes } = await http('/notifications')
  if (state.token !== token) return
  const last = Math.max(0, ...notes.map((n) => n.id))
  const first = state.notes === null
  const known = Math.max(state.notesSeen, ...(state.notes || []).map((n) => n.id))
  const news = first ? [] : notes.filter((n) => n.id > known)
  state.notes = notes
  await db.meta.set('notes', notes)
  if (first) await notesRead(last) // nouveau téléphone : le passé n'est pas une nouveauté
  if (news.length) {
    state.notice ||= news.length > 3 ? news.length + ' nouvelles notifications' : news.map((n) => n.title).join('\n')
    showInBrowser(news)
  }
  watchAlerts(news.length > 0).then(emit).catch(() => {}) // sans attendre la réponse de la personne
}
export const unreadNotes = () => (state.notes || []).filter((n) => n.id > state.notesSeen).length
export async function notesRead(last = Math.max(state.notesSeen, ...(state.notes || []).map((n) => n.id))) {
  if (last === state.notesSeen) return
  state.notesSeen = last
  await db.meta.set('notesSeen', last)
  emit()
}

// Dans un navigateur, les notifications s'affichent tant que l'onglet reste ouvert, même caché.
export const browserAlerts = () => (isNative() || !('Notification' in window) || !navigator.serviceWorker ? null : Notification.permission)
export async function askBrowserAlerts() { await Notification.requestPermission(); emit() }
async function showInBrowser(news) {
  if (browserAlerts() !== 'granted' || document.visibilityState === 'visible') return
  const worker = await navigator.serviceWorker.getRegistration()
  for (const n of news.slice(0, 5)) worker?.showNotification(n.title, { body: n.body, icon: '/icon192.png', tag: 'n' + n.id })
}

async function gotFamily({ children, account }) {
  state.family = await withReasons(children)
  await db.meta.set('family', state.family)
  await saveAccount(account)
  prefetchImages(children).catch(() => {}) // réessayé à la prochaine synchronisation
  emit()
}
export function clearNotice() { state.notice = null }

// ---------------------------------------------------------------- synchronisation

let timer = null
let interval = null
let running = null
let again = false

function onNetwork() {
  state.sync.online = navigator.onLine
  emit()
  if (navigator.onLine) sync()
}
function onVisible() { if (document.visibilityState === 'visible') sync() }
function startBackgroundSync() {
  stopBackgroundSync()
  window.addEventListener('online', onNetwork)
  window.addEventListener('offline', onNetwork)
  document.addEventListener('visibilitychange', onVisible)
  interval = setInterval(sync, 60000)
  sync()
}
function stopBackgroundSync() {
  window.removeEventListener('online', onNetwork)
  window.removeEventListener('offline', onNetwork)
  document.removeEventListener('visibilitychange', onVisible)
  clearInterval(interval)
  clearTimeout(timer)
}

/** Une seule synchro à la fois ; un appel pendant qu'elle tourne attend un tour de plus. */
export function sync() {
  if (!state.token || state.needsLogin) return Promise.resolve()
  if (running) { again = true; return running }
  running = (async () => {
    do { again = false; await syncOnce() } while (again && state.token && !state.sync.error)
  })().finally(() => { running = null })
  return running
}

async function syncOnce() {
  const token = state.token
  state.sync.running = true
  emit()
  let error = ''
  let offline = false
  const attempt = async (fn) => {
    try { await fn() } catch (e) {
      if (e.status === 0) offline = true
      error ||= e.message
    }
  }
  // Toutes les écoles qui ont quelque chose à envoyer, plus celle qui est ouverte.
  const dirty = new Set([...(await db.allRows()).filter((r) => r.dirty), ...((await db.meta.get('uploads')) || [])].map((r) => r.s))
  for (const sp of state.account?.spaces || []) {
    if (state.token !== token || offline) break
    if (sp.key === 'family') await attempt(async () => { await sendReasons(token); await sendChildPhotos(token); const d = await http('/family'); if (state.token === token) await gotFamily(d) })
    else if (sp.key === state.space || dirty.has(sp.school.id)) await attempt(async () => { await syncSchool(sp.school.id, token); if (state.token === token) await sendImages(sp.school.id, token) })
  }
  if (!state.account?.spaces?.length) await attempt(refreshAccount)
  // Ancien serveur ou coupure : la dernière liste reçue reste affichée.
  if (state.token === token && !offline) await loadNotes(token).catch(() => {})
  if (state.token === token) await reload()
  Object.assign(state.sync, { running: false, error, online: !offline && navigator.onLine })
  emit()
}

async function syncSchool(id, token) {
  for (;;) {
    const local = (await db.rowsOf(id)).filter((r) => r.dirty)
    const changes = {}
    const sent = new Map()
    let more = false
    for (const t of TABLES) {
      const rows = local.filter((r) => r.t === t)
      if (!rows.length) continue
      changes[t] = rows.slice(0, BATCH).map(({ k, s, t: _t, dirty, ...row }) => { sent.set(k, row.updatedAt); return row }) // eslint-disable-line no-unused-vars
      if (rows.length > BATCH) { more = true; break } // la suite dépend de cette table : au prochain tour
    }
    const mark = (await db.meta.get('cursor' + id)) || { since: 0, scope: null }
    const res = await post('/schools/' + id + '/sync', { ...mark, changes, device: deviceName() })
    if (state.token !== token) return // déconnecté pendant l'envoi

    const incoming = []
    for (const [t, rows] of Object.entries(res.rows)) {
      for (const r of rows) incoming.push({ ...r, k: db.rowKey(id, t, r.uid), s: id, t, dirty: false })
    }
    for (const r of res.rejected) incoming.push({ k: db.rowKey(id, r.table, r.uid), deleted: true })
    await db.applySync(id, incoming, sent, mark.since === 0 || res.reset)
    // Ligne refusée : on relit tout pour retrouver la version du serveur.
    const refused = res.rejected.length > 0
    await db.meta.set('cursor' + id, refused ? null : { since: res.cursor, scope: res.scope })
    await saveAccount(res.account)
    if (refused) {
      const locked = res.rejected.every((r) => ['grades', 'evaluations'].includes(r.table))
      if (locked) gradeCodes.clear()
      state.notice = locked ? 'Notes non modifiées : le code de la classe manque ou n\'est pas le bon.' : res.rejected.length + ' modification(s) refusée(s) par l\'école et annulée(s).'
    }
    if (!more && !refused) return
  }
}
