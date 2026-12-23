// Documents PDF : bulletins, cartes scolaires, codes des familles, listes, relevés.
// Tout est fabriqué sur le téléphone. Sur Android le PDF est proposé au partage
// (WhatsApp, Drive, impression…), dans un navigateur il est téléchargé.
import * as store from './store'
import { avg20, frDate, mark, termName } from './ui.jsx'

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

  const x = 82
  const info = [['Mention', r.mention || '-'], ['Absences', r.absences.total + ' (' + r.absences.unjustified + ' non justifiées)'], ['Retards', String(r.absences.late)]]
  if (r.annual !== null && r.annual !== undefined) info.push(['Moyenne annuelle', avg20(r.annual) + ' (rang ' + r.annualRank + ')'])
  info.forEach(([k, v], i) => { fit(doc, k + ' :', x, y + 6 + i * 7, 38, 10, { color: MUTED }); fit(doc, v, x + 40, y + 6 + i * 7, W - 14 - x - 40, 10, { bold: true }) })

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

async function cardsPdf(people, name) {
  const [{ doc }, { default: QRCode }] = await Promise.all([open(), import('qrcode')])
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
    doc.rect(x + 0.15, y + 3, w - 0.3, 11, 'F')
    fit(doc, p.school.name, x + 4, y + 8, w - 8, 10, { bold: true, color: GOLD })
    fit(doc, 'CARTE SCOLAIRE ' + p.school.year, x + 4, y + 12, w - 8, 7, { color: [255, 255, 255] })
    const photo = await store.photoBlob(p.photo_hash, p.path).catch(() => null) // hors ligne : carte sans photo
    if (photo) doc.addImage(await dataUrl(photo), 'JPEG', x + 4, y + 17, 23, 23)
    else { doc.setFillColor(...SOFT); doc.rect(x + 4, y + 17, 23, 23, 'F'); fit(doc, 'Photo', x + 15.5, y + 29.5, 20, 8, { color: MUTED, align: 'center' }) }
    fit(doc, p.name, x + 30, y + 21, w - 34, 11, { bold: true })
    fit(doc, 'Classe : ' + (p.class || '-'), x + 30, y + 27, 32, 8.5)
    fit(doc, 'Matricule : ' + (p.matricule || '-'), x + 30, y + 32, 32, 8.5)
    fit(doc, 'Né(e) le ' + (frDate(p.birth_date) || '-'), x + 30, y + 37, 32, 8.5)
    // Le QR ne contient que ce qui est déjà écrit sur la carte.
    const qr = await QRCode.toDataURL(['CARTABLE241', p.school.name, p.school.year, p.matricule || '-', p.name].join('|'), { margin: 0, width: 300 })
    doc.addImage(qr, 'PNG', x + w - 23, y + 25, 19, 19)
    fit(doc, [p.school.city, p.school.phone].filter(Boolean).join(' - '), x + 4, y + 50, w - 30, 7, { color: MUTED })
  }
  await finish(doc, name)
}
export const cards = (school, students, cls) => cardsPdf(students.map((x) => ({ ...x, name: store.studentName(x), class: cls, school, path: store.studentPhotoPath(x.uid) })), 'Cartes ' + (students.length === 1 ? store.studentName(students[0]) : cls))
export const familyCard = (c) => cardsPdf([{ ...c, path: '/family/' + c.id + '/photo' }], 'Carte ' + c.name)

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
