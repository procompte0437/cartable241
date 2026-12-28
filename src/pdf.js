// Documents PDF : bulletins, cartes scolaires, codes des familles, listes, relevés.
// Tout est fabriqué sur le téléphone. Sur Android le PDF est proposé au partage
// (WhatsApp, Drive, impression…), dans un navigateur il est téléchargé.
import * as store from './store'
import { METHODS, money } from './money'
import { avg20, frDate, isoDay, mark, termName } from './ui.jsx'
import { honorOf } from './honor'

const DARK = [14, 42, 77]
const GOLD = [255, 210, 63]
const SOFT = [234, 241, 250]
const MUTED = [74, 93, 120]

// Les polices intégrées du PDF n'ont ni espaces fines, ni apostrophes courbes, ni emojis.
const clean = (t) => String(t ?? '').replace(/[\u00A0\u202F\u2009]/g, ' ').replace(/[‘’]/g, "'").replace(/[“”]/g, '"').replace(/[–—]/g, '-').replace(/[^\n\x20-\x7E\u00A1-\u00FFŒœ€]/g, '').trim()
const slug = (t) => clean(t).normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^A-Za-z0-9]+/g, '_').replace(/^_|_$/g, '').slice(0, 60) || 'document'

async function open(orientation = 'portrait') {
  const [{ jsPDF }, { autoTable }] = await Promise.all([import('jspdf'), import('jspdf-autotable')])
  return { doc: new jsPDF({ unit: 'mm', format: 'a4', orientation, compress: true }), autoTable }
}

async function finish(doc, name) {
  const file = slug(name) + '.pdf'
  if (!store.isNative()) return doc.save(file)
  const [{ Filesystem, Directory }, { Share }] = await Promise.all([import('@capacitor/filesystem'), import('@capacitor/share')])
  const saved = await Filesystem.writeFile({ path: file, data: doc.output('datauristring').split(',')[1], directory: Directory.Cache })
  try {
    await Share.share({ title: file, files: [saved.uri], dialogTitle: 'Enregistrer ou envoyer le PDF' })
  } catch (e) {
    if (!/cancel/i.test(String(e?.message || e))) throw e
  }
}

function font(doc, size, { bold, color = DARK } = {}) {
  doc.setFont('helvetica', bold ? 'bold' : 'normal')
  doc.setFontSize(size)
  doc.setTextColor(...color)
}
/** Texte sur une ligne, réduit s'il dépasse la largeur. */
function fit(doc, text, x, y, width, size, opts = {}) {
  font(doc, size, opts)
  const t = clean(text)
  const w = doc.getTextWidth(t)
  if (w > width) doc.setFontSize(Math.max(5, (size * width) / w))
  doc.text(t, x, y, opts.align ? { align: opts.align } : undefined)
}

function banner(doc, school, right) {
  const W = doc.internal.pageSize.getWidth()
  doc.setFillColor(...DARK)
  doc.rect(0, 0, W, 26, 'F')
  fit(doc, school.name, 14, 12, W - 84, 16, { bold: true, color: GOLD })
  fit(doc, [school.city, school.phone].filter(Boolean).join(' - '), 14, 19, W - 84, 9.5, { color: [255, 255, 255] })
  fit(doc, right, W - 14, 12, 60, 10, { bold: true, color: [255, 255, 255], align: 'right' })
}
const styles = { font: 'helvetica', fontSize: 9, cellPadding: 2, textColor: DARK, lineColor: [205, 217, 232], lineWidth: 0.2, valign: 'middle' }
const heads = { fillColor: DARK, textColor: [255, 255, 255], fontStyle: 'bold' }

// ------------------------------------------------------------------ bulletins

export async function reports(list) {
  if (!list.length) throw new Error('aucun bulletin à imprimer')
  const { doc, autoTable } = await open()
  list.forEach((r, i) => { if (i) doc.addPage(); reportPage(doc, autoTable, r) })
  const r = list[0]
  await finish(doc, 'Bulletin T' + r.term + ' ' + (list.length === 1 ? r.name : r.class) + ' ' + r.year)
}

function reportPage(doc, autoTable, r) {
  const W = doc.internal.pageSize.getWidth()
  banner(doc, r.school, 'Année scolaire ' + r.year)
  fit(doc, 'BULLETIN DE NOTES - ' + termName(r.term, r.terms).toUpperCase(), W / 2, 36, W - 28, 14, { bold: true, align: 'center' })

  doc.setFillColor(...SOFT)
  doc.roundedRect(14, 41, W - 28, 21, 2, 2, 'F')
  fit(doc, r.name, 18, 48.5, 105, 13, { bold: true })
  fit(doc, 'Matricule : ' + (r.matricule || '-'), 18, 54, 105, 9.5, { color: MUTED })
  fit(doc, 'Naissance : ' + (frDate(r.birth_date) || '-') + (r.birth_place ? ' à ' + r.birth_place : ''), 18, 59, 105, 9.5, { color: MUTED })
  fit(doc, 'Classe : ' + r.class, W - 18, 48.5, 60, 11, { bold: true, align: 'right' })
  fit(doc, 'Effectif : ' + r.size, W - 18, 54, 60, 9.5, { color: MUTED, align: 'right' })

  autoTable(doc, {
    startY: 66,
    margin: { left: 14, right: 14, bottom: 14 },
    head: [['Matière', 'Coef.', 'Moy./20', 'Points', 'Rang', 'Classe', 'Min', 'Max', 'Appréciation']],
    body: r.lines.map((l) => [clean(l.subject) + (l.teacher ? '\n' + clean(l.teacher) : ''), mark(l.coef), avg20(l.avg), avg20(l.points), l.rank || '-', avg20(l.classAvg), avg20(l.min), avg20(l.max), clean(l.remark)].map((x) => clean(String(x)) || (x === '' ? '' : '-'))),
    foot: [['Total', mark(r.coefs), avg20(r.avg), avg20(r.total), r.rank || '-', avg20(r.classAvg), avg20(r.min), avg20(r.max), ''].map((x) => clean(String(x)))],
    styles: { ...styles, fontSize: 8.5 }, headStyles: heads, footStyles: { fillColor: SOFT, textColor: DARK, fontStyle: 'bold' }, showFoot: 'lastPage',
    didParseCell: ({ section, column, cell }) => { if (section !== 'body' && column.index > 0 && column.index < 8) cell.styles.halign = 'right' },
    columnStyles: { 0: { cellWidth: 44 }, 1: { halign: 'right' }, 2: { halign: 'right', fontStyle: 'bold' }, 3: { halign: 'right' }, 4: { halign: 'right' }, 5: { halign: 'right' }, 6: { halign: 'right' }, 7: { halign: 'right' }, 8: { cellWidth: 40 } },
  })

  let y = doc.lastAutoTable.finalY + 6
  if (y > 218) { doc.addPage(); y = 20 }
  doc.setFillColor(...DARK)
  doc.roundedRect(14, y, 62, 30, 2, 2, 'F')
  fit(doc, 'Moyenne générale', 18, y + 7, 54, 9.5, { color: [255, 255, 255] })
  fit(doc, avg20(r.avg) + ' / 20', 18, y + 17, 54, 20, { bold: true, color: GOLD })
  fit(doc, 'Rang : ' + (r.rank || '-') + ' sur ' + r.ranked, 18, y + 25, 54, 10, { bold: true, color: [255, 255, 255] })

  // Absences et retards à droite de la moyenne : la période, puis le cumul depuis la rentrée.
  const a = r.absences
  const line = (label, v) => [label, v.total, v.total - v.unjustified, v.unjustified, v.late]
  autoTable(doc, {
    startY: y, margin: { left: 82, right: 14 }, pageBreak: 'avoid', styles: { ...styles, fontSize: 8.5, cellPadding: 1.2, halign: 'right' }, headStyles: heads, columnStyles: { 0: { halign: 'left', fontStyle: 'bold' } },
    head: [['Absences et retards', 'Absences', 'Justifiées', 'Non justif.', 'Retards']],
    body: a.year ? [line(termName(r.term, r.terms), a), line('Depuis la rentrée', a.year)] : [line('Année', a)],
    didParseCell: ({ section, column, cell }) => { if (section === 'head' && column.index === 0) cell.styles.halign = 'left' },
  })
  const x = 82
  const info = [['Mention', r.mention || '-']]
  if (r.annual !== null && r.annual !== undefined) info.push(['Moyenne annuelle', avg20(r.annual) + ' (rang ' + r.annualRank + ')'])
  info.forEach(([k, v], i) => { fit(doc, k + ' :', x, y + 24 + i * 5.5, 38, 10, { color: MUTED }); fit(doc, v, x + 40, y + 24 + i * 5.5, W - 14 - x - 40, 10, { bold: true }) })

  y += 36
  doc.setDrawColor(...DARK)
  doc.roundedRect(14, y, 104, 34, 2, 2)
  doc.roundedRect(122, y, W - 136, 34, 2, 2)
  fit(doc, 'Avis du conseil de classe', 18, y + 6, 96, 9, { color: MUTED })
  font(doc, 10)
  doc.text(doc.splitTextToSize(clean(r.remark), 96).slice(0, 5), 18, y + 12)
  fit(doc, 'Signature et cachet', 126, y + 6, W - 144, 9, { color: MUTED })
  fit(doc, r.school.head, 126, y + 30, W - 144, 9.5, { bold: true })
  fit(doc, (r.publishedAt ? 'Publié le ' + new Date(r.publishedAt).toLocaleDateString('fr-FR') : 'Aperçu, non publié') + ' - Cartable241', W / 2, 291, W, 8, { color: MUTED, align: 'center' })
}

// ------------------------------------------------------------------ cartes scolaires

const dataUrl = (blob) => new Promise((resolve, reject) => { const r = new FileReader(); r.onload = () => resolve(r.result); r.onerror = reject; r.readAsDataURL(blob) })

/** Photo et QR code d'une carte, pour l'aperçu et pour le PDF. Hors ligne, une photo jamais vue manque. */
export async function cardImages(p) {
  const { default: QRCode } = await import('qrcode')
  const [photo, qr] = await Promise.all([
    store.photoBlob(p.photo_hash, p.path).then((b) => b && dataUrl(b)).catch(() => null),
    // Le QR ne contient que ce qui est déjà écrit sur la carte.
    QRCode.toDataURL(['CARTABLE241', p.school.name, p.school.year, p.matricule || '-', p.name].join('|'), { margin: 0, width: 300 }),
  ])
  return { photo, qr }
}

/** Le même dessin existe à l'écran : Cards.jsx, à changer en même temps. */
export async function cards(people, name) {
  const { doc } = await open()
  const w = 85.6 // format carte bancaire
  const h = 54
  for (let i = 0; i < people.length; i++) {
    const p = people[i]
    const at = i % 10
    if (i && at === 0) doc.addPage()
    const x = 15 + (at % 2) * (w + 8)
    const y = 9 + Math.floor(at / 2) * (h + 2.5)
    doc.setFillColor(255, 255, 255)
    doc.setDrawColor(...DARK)
    doc.setLineWidth(0.3)
    doc.roundedRect(x, y, w, h, 3, 3, 'FD')
    doc.setFillColor(...DARK)
    doc.roundedRect(x, y, w, 8, 3, 3, 'F')
    doc.rect(x, y + 4, w, 10, 'F')
    fit(doc, p.school.name, x + 4, y + 8, w - 8, 10, { bold: true, color: GOLD })
    fit(doc, 'CARTE SCOLAIRE ' + p.school.year, x + 4, y + 12, w - 8, 7, { color: [255, 255, 255] })
    const { photo, qr } = await cardImages(p)
    if (photo) doc.addImage(photo, 'JPEG', x + 4, y + 17, 23, 23)
    else { doc.setFillColor(...SOFT); doc.rect(x + 4, y + 17, 23, 23, 'F'); fit(doc, 'Photo', x + 15.5, y + 29.5, 20, 8, { color: MUTED, align: 'center' }) }
    fit(doc, p.name, x + 30, y + 21, w - 34, 11, { bold: true })
    fit(doc, 'Classe : ' + (p.class || '-'), x + 30, y + 27, 32, 8.5)
    fit(doc, 'Matricule : ' + (p.matricule || '-'), x + 30, y + 32, 32, 8.5)
    fit(doc, 'Né(e) le ' + (frDate(p.birth_date) || '-'), x + 30, y + 37, 32, 8.5)
    doc.addImage(qr, 'PNG', x + w - 23, y + 25, 19, 19)
    fit(doc, [p.school.city, p.school.phone].filter(Boolean).join(' - '), x + 4, y + 50, w - 30, 7, { color: MUTED })
  }
  await finish(doc, name)
}
export const cardOf = (school, x, cls) => ({ ...x, name: store.studentName(x), class: cls, school, path: store.studentPhotoPath(x.uid) })

// ------------------------------------------------------------------ codes des familles

export async function codes(school, students, cls) {
  const ready = students.filter((x) => x.parent_code)
  if (!ready.length) throw new Error('les codes ne sont pas encore arrivés, connectez-vous à internet')
  const { doc } = await open()
  const h = 45
  ready.forEach((x, i) => {
    const at = i % 6
    if (i && at === 0) doc.addPage()
    const y = 10 + at * (h + 1.5)
    doc.setDrawColor(...MUTED)
    doc.setLineDashPattern([2, 2], 0)
    doc.rect(12, y, 186, h)
    doc.setLineDashPattern([], 0)
    fit(doc, school.name + ' - ' + cls, 17, y + 7, 176, 9.5, { color: MUTED })
    fit(doc, store.studentName(x), 17, y + 14, 176, 14, { bold: true })
    ;[['Code parent', x.parent_code, 17], ['Code élève', x.student_code, 108]].forEach(([label, code, cx]) => {
      doc.setFillColor(...SOFT)
      doc.roundedRect(cx, y + 18, 85, 14, 2, 2, 'F')
      fit(doc, label, cx + 4, y + 26.5, 24, 9, { color: MUTED })
      doc.setFont('courier', 'bold')
      doc.setFontSize(17)
      doc.setTextColor(...DARK)
      doc.text(code, cx + 30, y + 27)
    })
    fit(doc, 'Installez Cartable241, créez votre compte et entrez votre code. Gardez-le pour vous : il donne accès aux notes de l\'enfant.', 17, y + 39, 176, 8.5, { color: MUTED })
  })
  await finish(doc, 'Codes ' + cls)
}

// ------------------------------------------------------------------ paiements

/** Deux exemplaires sur la même feuille : un pour la famille, un pour l'école. */
export async function receipt({ school, payment: p, name, class: cls, matricule, left }) {
  const { doc } = await open()
  const today = new Date().toLocaleDateString('fr-FR')
  ;['Exemplaire famille', 'Exemplaire école'].forEach((copy, i) => {
    const y = i * 148
    doc.setFillColor(...DARK)
    doc.rect(0, y, 210, 24, 'F')
    fit(doc, school.name, 14, y + 11, 120, 15, { bold: true, color: GOLD })
    fit(doc, [school.city, school.phone].filter(Boolean).join(' - '), 14, y + 18, 120, 9.5, { color: [255, 255, 255] })
    fit(doc, copy, 196, y + 11, 55, 10, { color: [255, 255, 255], align: 'right' })
    fit(doc, 'REÇU DE PAIEMENT', 14, y + 36, 100, 15, { bold: true })
    fit(doc, 'N° ' + p.number, 196, y + 36, 80, 12, { bold: true, align: 'right' })
    const info = [['Élève', name], ['Classe', cls], ['Matricule', matricule], ['Année scolaire', p.year], ['Date du paiement', frDate(p.paid_on)], ['Moyen de paiement', METHODS[p.method] + (p.reference ? ' (' + p.reference + ')' : '')], ['Reçu par', p.author_name]]
    info.forEach(([k, v], n) => { fit(doc, k, 14, y + 47 + n * 7.5, 45, 10, { color: MUTED }); fit(doc, v || '-', 60, y + 47 + n * 7.5, 136, 11, { bold: true }) })
    doc.setFillColor(...SOFT)
    doc.roundedRect(14, y + 101, 100, 24, 2, 2, 'F')
    fit(doc, 'Montant reçu', 18, y + 108, 90, 9.5, { color: MUTED })
    fit(doc, money(p.amount), 18, y + 119, 92, 20, { bold: true })
    if (left !== null && left !== undefined) fit(doc, 'Reste à payer au ' + today + ' : ' + money(Math.max(0, left)), 14, y + 132, 110, 10, { bold: true })
    doc.setDrawColor(...DARK)
    doc.roundedRect(122, y + 101, 74, 33, 2, 2)
    fit(doc, 'Signature et cachet', 126, y + 107, 66, 9, { color: MUTED })
  })
  doc.setDrawColor(...MUTED)
  doc.setLineDashPattern([2, 2], 0)
  doc.line(8, 143, 202, 143)
  await finish(doc, 'Recu ' + p.number + ' ' + name)
}

/** Tableau avec une ligne de totaux (foot, même nombre de cases) : journal des paiements, impayés. */
export async function table(school, title, head, body, foot) {
  const { doc, autoTable } = await open('landscape')
  banner(doc, school, 'Année scolaire ' + school.year)
  fit(doc, title, 14, 36, 180, 14, { bold: true })
  fit(doc, 'Le ' + new Date().toLocaleDateString('fr-FR'), 283, 36, 60, 10, { color: MUTED, align: 'right' })
  const right = Object.fromEntries(head.map((h, i) => [i, { halign: /^(Montant|À payer|Payé|Reste|En retard)$/.test(h) ? 'right' : 'left' }]))
  autoTable(doc, {
    startY: 41, margin: 14, styles, headStyles: heads, columnStyles: right, showFoot: 'lastPage', footStyles: { fillColor: SOFT, textColor: DARK, fontStyle: 'bold' },
    head: [head.map(clean)], body: body.map((r) => r.map((x) => clean(x) || '-')),
    foot: [foot.map(clean)],
    didParseCell: ({ section, column, cell }) => { if (section !== 'body') cell.styles.halign = right[column.index].halign },
  })
  await finish(doc, title)
}

// ------------------------------------------------------------------ emploi du temps

export async function timetable(school, title, lessons) {
  const { doc, autoTable } = await open('landscape')
  banner(doc, school, 'Année scolaire ' + school.year)
  fit(doc, title, 14, 36, 260, 14, { bold: true })
  const days = ['Lundi', 'Mardi', 'Mercredi', 'Jeudi', 'Vendredi', 'Samedi'].slice(0, lessons.some((l) => l.weekday === 6) ? 6 : 5)
  const hours = [...new Set(lessons.map((l) => l.starts_at + ' - ' + l.ends_at))].sort()
  autoTable(doc, {
    startY: 41, margin: 14, styles: { ...styles, halign: 'center' }, headStyles: heads, columnStyles: { 0: { cellWidth: 27, fontStyle: 'bold' } },
    head: [['Heure', ...days]],
    body: hours.map((h) => [h, ...days.map((_, d) => lessons.filter((l) => l.weekday === d + 1 && l.starts_at + ' - ' + l.ends_at === h).map((l) => [l.title, l.sub, l.room].filter(Boolean).map(clean).join('\n')).join('\n'))]),
  })
  await finish(doc, title)
}

// ------------------------------------------------------------------ listes et relevés

export async function classList(school, students, cls) {
  const { doc, autoTable } = await open()
  banner(doc, school, school.year)
  fit(doc, 'Liste de la classe ' + cls + ' (' + students.length + ')', 14, 36, 180, 14, { bold: true })
  autoTable(doc, {
    startY: 41, margin: 14, styles, headStyles: heads, head: [['N°', 'Matricule', 'Nom et prénom', 'Sexe', 'Naissance', 'Lieu']],
    body: students.map((x, i) => [i + 1, clean(x.matricule), clean(store.studentName(x)), x.sex || '', frDate(x.birth_date), clean(x.birth_place)]),
  })
  await finish(doc, 'Liste ' + cls)
}

/** Liste des présences : une page par mois. P du lundi au vendredi sauf absence ou retard signalé ; le samedi, seulement s'il y a cours (saturday) ou si quelque chose a été signalé ce jour-là. */
export async function attendance(school, cls, students, absences, from, to, saturday) {
  const { doc, autoTable } = await open('landscape')
  const by = new Map()
  for (const a of absences) by.set(a.student_uid + a.day, [...(by.get(a.student_uid + a.day) || []), a.kind])
  const signaled = new Set(absences.map((a) => a.day))
  const months = new Map()
  for (const d = new Date(from + 'T12:00'); isoDay(d) <= to; d.setDate(d.getDate() + 1)) {
    if (d.getDay() === 0) continue
    const key = isoDay(d).slice(0, 7)
    months.set(key, [...(months.get(key) || []), { day: isoDay(d), open: d.getDay() < 6 || saturday || signaled.has(isoDay(d)), label: 'DLMMJVS'[d.getDay()] + '\n' + d.getDate() }])
  }
  if (!months.size) throw new Error('Aucun jour de classe entre ces dates.')
  let first = true
  for (const [key, days] of months) {
    if (!first) doc.addPage()
    first = false
    banner(doc, school, 'Année scolaire ' + school.year)
    fit(doc, 'Liste des présences - ' + cls + ' - ' + new Date(key + '-15T12:00').toLocaleDateString('fr-FR', { month: 'long', year: 'numeric' }), 14, 36, 180, 14, { bold: true })
    fit(doc, 'P : présent   A : absent   R : en retard', 283, 36, 90, 9, { color: MUTED, align: 'right' })
    const kinds = (x, d) => by.get(x.uid + d.day) || []
    autoTable(doc, {
      startY: 41, margin: { top: 14, left: 14, right: 14, bottom: 10 }, styles: { ...styles, fontSize: 8, cellPadding: 1.1, halign: 'center' }, headStyles: { ...heads, cellPadding: 0.8 },
      columnStyles: { 0: { halign: 'left', cellWidth: 52 } },
      head: [['Élève', ...days.map((d) => d.label), 'Abs.', 'Ret.']],
      body: students.map((x) => {
        const all = days.map((d) => kinds(x, d))
        const n = (kind) => all.flat().filter((k) => k === kind).length
        return [clean(store.studentName(x)), ...all.map((k, i) => (k.includes('absence') ? 'A' : k.length ? 'R' : days[i].open ? 'P' : '')), n('absence') || '', n('retard') || '']
      }),
      didParseCell: ({ section, cell, column }) => {
        if (section !== 'body' || column.index === 0) return
        if (cell.raw === 'A') Object.assign(cell.styles, { fillColor: [251, 225, 222], textColor: [179, 38, 30], fontStyle: 'bold' })
        if (cell.raw === 'R') Object.assign(cell.styles, { fillColor: [255, 244, 204], fontStyle: 'bold' })
      },
    })
  }
  await finish(doc, 'Presences ' + cls + ' ' + from + ' ' + to)
}

export async function gradeSheet(school, course, term, evals, rows, grades) {
  const { doc, autoTable } = await open(evals.length > 5 ? 'landscape' : 'portrait')
  const title = store.subjectOf(course) + ' - ' + store.className(course.class_uid)
  const list = [...evals].reverse()
  banner(doc, school, termName(term, school.terms) + ' ' + school.year)
  fit(doc, 'Relevé de notes : ' + title, 14, 36, 180, 14, { bold: true })
  autoTable(doc, {
    startY: 41, margin: 14, styles, headStyles: heads,
    head: [['Élève', ...list.map((e) => clean(e.title) + '\n/' + mark(e.max) + (e.weight !== 1 ? ' x' + mark(e.weight) : '')), 'Moy./20', 'Appréciation']],
    body: rows.map(({ x, avg, remark }) => [clean(store.studentName(x)), ...list.map((e) => { const g = grades.get(store.gradeUid(e.uid, x.uid)); return !g ? '' : g.absent ? 'Abs' : g.value === null ? '' : mark(g.value) }), avg === null ? '-' : avg20(avg), clean(remark?.text)]),
  })
  await finish(doc, 'Releve ' + title + ' T' + term)
}

/** Programme annuel d'une matière, avec les chapitres déjà faits. */
export async function program(school, title, chapters) {
  const { doc, autoTable } = await open()
  banner(doc, school, 'Année scolaire ' + school.year)
  fit(doc, 'Programme : ' + title, 14, 36, 180, 14, { bold: true })
  const terms = [...new Set(chapters.map((c) => c.term))].sort()
  autoTable(doc, {
    startY: 41, margin: 14, styles: { ...styles, fontSize: 10 }, headStyles: heads, columnStyles: { 1: { cellWidth: 24, halign: 'center' } }, head: [['Chapitre', 'Fait']],
    body: terms.flatMap((t) => [[{ content: termName(t, school.terms), colSpan: 2, styles: { fillColor: SOFT, fontStyle: 'bold' } }], ...chapters.filter((c) => c.term === t).map((c) => [clean(c.title), c.done ? 'Oui' : ''])]),
  })
  await finish(doc, 'Programme ' + title)
}

// ------------------------------------------------------------------ tableau d'honneur

/** Double cadre commun au tableau et aux diplômes. */
function frame(doc) {
  const W = doc.internal.pageSize.getWidth()
  const H = doc.internal.pageSize.getHeight()
  doc.setDrawColor(...DARK)
  doc.setLineWidth(1.2)
  doc.rect(7, 7, W - 14, H - 14)
  doc.setDrawColor(...GOLD)
  doc.setLineWidth(0.8)
  doc.rect(9.5, 9.5, W - 19, H - 19)
  return [W, H]
}

export async function honorBoard(school, title, term, min, rows) {
  const { doc, autoTable } = await open()
  autoTable(doc, {
    startY: 62, margin: { left: 18, right: 18, top: 20, bottom: 40 }, styles: { ...styles, fontSize: 11, cellPadding: 2.6 }, headStyles: heads, alternateRowStyles: { fillColor: SOFT },
    columnStyles: { 0: { cellWidth: 16, halign: 'center' }, 3: { halign: 'right', fontStyle: 'bold' } },
    head: [['Place', 'Élève', 'Classe', 'Moyenne', 'Distinction']], body: rows.map((r) => [r.place, clean(r.name), clean(r.class), clean(avg20(r.avg)), honorOf(r.avg)]),
    didParseCell: ({ section, column, cell }) => { if (section === 'head' && column.index === 3) cell.styles.halign = 'right' },
    willDrawPage: ({ pageNumber }) => {
      const [W] = frame(doc)
      if (pageNumber > 1) return
      fit(doc, school.name, W / 2, 21, W - 36, 14, { bold: true, align: 'center' })
      fit(doc, [school.city, 'Année scolaire ' + school.year].filter(Boolean).join(' - '), W / 2, 27, W - 36, 10, { color: MUTED, align: 'center' })
      fit(doc, 'TABLEAU D\'HONNEUR', W / 2, 42, W - 36, 26, { bold: true, align: 'center' })
      fit(doc, title + ' - ' + termName(term, school.terms) + ' - moyenne de ' + min + ' et plus', W / 2, 51, W - 36, 11, { color: MUTED, align: 'center' })
    },
  })
  const [W, H] = [doc.internal.pageSize.getWidth(), doc.internal.pageSize.getHeight()]
  fit(doc, 'Le chef d\'établissement', W - 24, H - 34, 80, 10, { color: MUTED, align: 'right' })
  fit(doc, school.head, W - 24, H - 16, 80, 11, { bold: true, align: 'right' })
  await finish(doc, 'Tableau d honneur T' + term + ' ' + title + ' ' + school.year)
}

export async function honorDiplomas(rows, title) {
  const { doc } = await open('landscape')
  rows.forEach((r, i) => {
    if (i) doc.addPage()
    const [W, H] = frame(doc)
    const mid = (text, y, size, opts) => fit(doc, text, W / 2, y, W - 50, size, { align: 'center', ...opts })
    mid(r.school.name, 27, 17, { bold: true })
    mid([r.school.city, 'Année scolaire ' + r.year].filter(Boolean).join(' - '), 35, 11, { color: MUTED })
    mid(honorOf(r.avg).toUpperCase(), 62, 34, { bold: true })
    mid('décerné à', 80, 13, { color: MUTED })
    mid(r.name, 98, 30, { bold: true })
    doc.setDrawColor(...GOLD)
    doc.setLineWidth(1)
    doc.line(W / 2 - 60, 104, W / 2 + 60, 104)
    mid('Classe : ' + r.class, 117, 14)
    mid('pour sa moyenne de ' + avg20(r.avg) + ' sur 20 au ' + termName(r.term, r.terms), 127, 14)
    mid('Rang : ' + r.rank + ' sur ' + r.ranked, 137, 12, { color: MUTED })
    fit(doc, 'Le chef d\'établissement', W - 30, H - 45, 80, 11, { color: MUTED, align: 'right' })
    fit(doc, r.school.head, W - 30, H - 20, 80, 12, { bold: true, align: 'right' })
  })
  await finish(doc, 'Diplomes ' + title)
}
