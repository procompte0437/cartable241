// Remet un fichier à l'utilisateur : téléchargement sur ordinateur, partage sur Android.
import * as store from './store'

/** `data` : contenu en base64. */
export async function deliver(file, data, type, dialogTitle) {
  if (!store.isNative()) {
    const a = document.createElement('a')
    a.href = URL.createObjectURL(new Blob([Uint8Array.from(atob(data), (c) => c.charCodeAt(0))], { type }))
    a.download = file
    a.click()
    setTimeout(() => URL.revokeObjectURL(a.href), 30000)
    return
  }
  const [{ Filesystem, Directory }, { Share }] = await Promise.all([import('@capacitor/filesystem'), import('@capacitor/share')])
  const saved = await Filesystem.writeFile({ path: file, data, directory: Directory.Cache })
  try {
    await Share.share({ title: file, files: [saved.uri], dialogTitle })
  } catch (e) {
    if (!/cancel/i.test(String(e?.message || e))) throw e
  }
}
