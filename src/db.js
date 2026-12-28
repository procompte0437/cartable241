// Stockage local du téléphone (IndexedDB). L'application lit et écrit toujours ici
// d'abord : elle marche donc sans réseau. store.js recopie ensuite vers le serveur
// les lignes marquées « dirty ».
//
// Une ligne = une donnée d'une école : k (clé), s (école), t (table), uid, puis ses champs.

const DB_NAME = 'cartable241'
const STORES = ['meta', 'rows', 'photos']

let dbPromise = null

function open() {
  dbPromise ||= new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, 1)
    req.onupgradeneeded = () => {
      const db = req.result
      db.createObjectStore('meta')
      db.createObjectStore('rows', { keyPath: 'k' }).createIndex('s', 's')
      db.createObjectStore('photos')
    }
    req.onsuccess = () => resolve(req.result)
    req.onerror = () => { dbPromise = null; reject(req.error) }
  })
  return dbPromise
}

const done = (tx) => new Promise((resolve, reject) => {
  tx.oncomplete = () => resolve()
  tx.onerror = tx.onabort = () => reject(tx.error)
})
const result = (req) => new Promise((resolve, reject) => {
  req.onsuccess = () => resolve(req.result)
  req.onerror = () => reject(req.error)
})

export const rowKey = (s, t, uid) => s + '|' + t + '|' + uid

export async function rowsOf(s) {
  const db = await open()
  return result(db.transaction('rows').objectStore('rows').index('s').getAll(s))
}

export async function allRows() {
  const db = await open()
  return result(db.transaction('rows').objectStore('rows').getAll())
}

export async function putRows(rows) {
  if (!rows.length) return
  const db = await open()
  const tx = db.transaction('rows', 'readwrite')
  for (const r of rows) tx.objectStore('rows').put(r)
  return done(tx)
}

/**
 * Applique la réponse du serveur en une seule transaction. Une ligne encore
 * modifiée pendant l'envoi (plus récente que « sent ») n'est jamais écrasée.
 */
export async function applySync(s, incoming, sent, full) {
  const db = await open()
  const tx = db.transaction('rows', 'readwrite')
  const os = tx.objectStore('rows')
  const req = os.index('s').getAll(s)
  req.onsuccess = () => {
    const local = new Map(req.result.map((r) => [r.k, r]))
    const busy = (r) => r?.dirty && r.updatedAt !== sent.get(r.k)
    if (full) for (const r of local.values()) if (!busy(r)) os.delete(r.k)
    for (const r of incoming) {
      if (busy(local.get(r.k))) continue
      if (r.deleted) os.delete(r.k)
      else os.put(r)
    }
  }
  return done(tx)
}

export async function dropSchool(s) {
  const db = await open()
  const tx = db.transaction('rows', 'readwrite')
  const req = tx.objectStore('rows').index('s').getAllKeys(s)
  req.onsuccess = () => { for (const k of req.result) tx.objectStore('rows').delete(k) }
  return done(tx)
}

export async function get(store, key) {
  const db = await open()
  return result(db.transaction(store).objectStore(store).get(key))
}

export async function put(store, value, key) {
  const db = await open()
  const tx = db.transaction(store, 'readwrite')
  tx.objectStore(store).put(value, key)
  return done(tx)
}

/** Tout sauf les inscriptions d'élèves en attente : elles n'appartiennent à aucun compte. */
export async function clearAll() {
  const db = await open()
  const tx = db.transaction(STORES, 'readwrite')
  const req = tx.objectStore('meta').get('signups')
  req.onsuccess = () => {
    for (const s of STORES) tx.objectStore(s).clear()
    if (req.result?.length) tx.objectStore('meta').put(req.result, 'signups')
  }
  return done(tx)
}

export const meta = { get: (key) => get('meta', key), set: (key, value) => put('meta', value, key) }

// Demande au navigateur de ne pas effacer ces données pour faire de la place.
export function persist() {
  try { navigator.storage?.persist?.() } catch { /* sans importance */ }
}
