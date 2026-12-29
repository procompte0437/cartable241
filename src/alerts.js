// Notifications de l'application Android (absences, notes, messages…) : le téléphone les relève
// lui-même en arrière-plan (android/…/Alerts.java), même quand l'application est fermée.
import { registerPlugin } from '@capacitor/core'

const Alerts = registerPlugin('Alerts')

/** Démarre le relevé et renvoie false si les notifications sont coupées sur ce téléphone. */
export async function startAlerts(url, token) {
  const { LocalNotifications } = await import('@capacitor/local-notifications')
  await Alerts.start({ url, token })
  let ok = await LocalNotifications.checkPermissions()
  if (ok.display.startsWith('prompt')) ok = await LocalNotifications.requestPermissions()
  return ok.display === 'granted'
}
export const stopAlerts = () => Alerts.stop()
export const openAlertSettings = () => Alerts.settings()
