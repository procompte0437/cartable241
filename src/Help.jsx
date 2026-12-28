// Guide d'utilisation, écrit dans l'application pour rester lisible sans internet.
import { useState } from 'react'
import { Empty } from './ui.jsx'
import { Icon } from './icons.jsx'

// [titre, étapes, page à ouvrir, libellé du bouton]
const SIGNUP = ['Les élèves s\'inscrivent eux-mêmes', ['L\'élève ouvre Cartable241 et touche « Je suis élève ». Il n\'a besoin ni de compte ni de code.', 'Il choisit l\'établissement, sa classe, prend sa photo, écrit son nom et touche « Envoyer ».', 'Il apparaît dans la classe, chez ses enseignants. Sans internet, l\'inscription part dès que la connexion revient.', 'Un élève sans téléphone : ouvrez la classe, puis « Inscrire ».', 'Vérifiez que chaque nom est bien écrit. Pour le corriger ou retirer une fausse inscription, touchez « Profil », puis « Corriger le nom » (ou « Modifier la fiche » pour la direction).']]
const START = ['Bien démarrer', [
  ['Mettre l\'école en route', ['Tout se règle dans « Administration », dans le menu.', 'Dans « Paramètres », vérifiez le nom, la ville, le chef d\'établissement et les dates des trimestres.', 'Dans « Classes », créez vos classes : 6e A, 5e A…', 'Dans « Matières », ajoutez les matières de l\'école.', 'Dans « Personnel », ajoutez les enseignants.', 'Ouvrez chaque classe, onglet « Matières », pour choisir l\'enseignant et le coefficient.', 'Dites aux élèves de s\'inscrire eux-mêmes avec leur photo.'], 'settings', 'Ouvrir les paramètres'],
  SIGNUP,
  ['Inscrire un élève depuis l\'administration', ['Dans « Élèves », touchez « Nouvel élève » et choisissez sa classe.', 'Écrivez le téléphone et le nom du parent. Si le parent a déjà un enfant à l\'école, son nom se remplit tout seul : un seul code lui ouvre tous ses enfants.', 'Depuis la fiche d\'un élève, « Inscrire un frère ou une sœur » reprend les informations du parent.', 'Quand l\'élève s\'inscrit ensuite avec le même nom, sa photo s\'ajoute à sa fiche, sans doublon.'], 'students', 'Ouvrir les élèves'],
  ['Inscrire beaucoup d\'élèves d\'un coup', ['Dans « Administration », touchez « Importer des élèves » et téléchargez le modèle Excel.', 'Remplissez une ligne par élève : nom, prénom, classe, sexe, date et lieu de naissance, matricule, téléphone et nom du parent. Seul le nom est obligatoire.', 'Touchez « Choisir le fichier ». L\'application montre ce qu\'elle a compris et les erreurs. Rien n\'est enregistré avant votre accord.', 'Les classes qui n\'existent pas encore sont créées. Un élève déjà inscrit n\'est pas ajouté deux fois : seules ses informations manquantes sont remplies.'], 'import', 'Importer des élèves'],
  ['Imprimer les cartes scolaires', ['Pour un élève : ouvrez sa fiche et touchez « Carte scolaire ».', 'Pour toute une classe : ouvrez la classe, onglet « Documents », puis « Cartes scolaires ».', 'Vérifiez l\'aperçu, puis imprimez ou téléchargez en PDF.'], 'classes', 'Ouvrir les classes'],
  ['Donner l\'accès aux enseignants', ['Dans « Personnel », ajoutez la personne puis touchez « Partager le code ».', 'Elle installe Cartable241, choisit « Je suis enseignant ou censeur » et entre ce code, qui commence par E.', 'Elle ne verra que ses classes et ses matières.', 'Si elle quitte l\'école, touchez « Couper l\'accès ».'], 'staff', 'Ouvrir le personnel'],
  ['Donner l\'accès aux parents et aux élèves', ['Dans « Administration », ouvrez « Codes », puis touchez « Codes des familles » sous la classe.', 'Imprimez, découpez et remettez chaque coupon en main propre.', 'Le code parent commence par P, le code élève par S.', 'Pour un seul parent : ouvrez la classe dans « Classes », onglet « Parents ». Touchez son nom pour voir ses enfants et partager son code.', 'Un code perdu ou donné à la mauvaise personne se change depuis la fiche de l\'élève.'], 'codes', 'Ouvrir les codes'],
  ['Confier les codes au censeur', ['Dans « Personnel », ajoutez le censeur avec le rôle « Censeur » et partagez-lui son code d\'accès.', 'Il voit alors les codes de toutes les classes et les distribue. Il ne peut rien modifier d\'autre.', 'Le code des notes sert à changer une note enregistrée depuis plus d\'une heure. « Changer » en crée un nouveau.'], 'codes', 'Ouvrir les codes'],
]]
const ROLL = ['Faire l\'appel', ['Ouvrez la classe et touchez « Absent » sous la photo de l\'élève. Touchez encore pour annuler.', 'Pour un retard, un autre jour ou un autre moment, touchez « Retards » en bas de la classe : P présent, A absent, R en retard.', '« Présences PDF » prépare la liste des présences, une page par mois.', 'Dès que votre téléphone a internet, l\'absence part. Les parents qui ont l\'application Android reçoivent une notification, même sans l\'ouvrir, en général en 15 à 30 minutes.', 'Une erreur corrigée tout de suite n\'est pas annoncée. Si le parent était déjà prévenu, il reçoit une correction.'], 'roll', 'Faire l\'appel']
const GRADES = ['Donner des notes', ['Ouvrez la classe et touchez « Note » sous la photo de l\'élève. La note va dans son relevé et compte pour le bulletin.', 'Pour toute la classe d\'un coup : « Relevé de notes », puis la matière et le trimestre.', 'Touchez « Nouvelle évaluation » : titre, date, note maximale et poids. Un poids de 2 compte double.', 'Entrez les notes l\'une après l\'autre. Touchez « Abs » pour un élève absent : cela ne compte pas comme un zéro.', 'Une note se corrige librement pendant une heure. Ensuite, un enseignant touche « Entrer le code » et donne le code de la classe, remis par le censeur ou l\'administration.', 'Dans « Carnet de notes », ajoutez l\'appréciation de chaque élève. Elle sera sur le bulletin.'], 'courses', 'Ouvrir les notes']
const HOMEWORK = ['Donner un devoir à la maison', ['Ouvrez la classe, touchez « Devoirs », puis « Devoir de maison ».', 'Touchez « Prendre une photo » pour photographier le livre ou la feuille, ou « Choisir des images ». Cinq photos au maximum.', 'Donnez un titre et la date à laquelle il faut le rendre, puis envoyez.'], 'notices', 'Donner un devoir']
const PROGRAM = ['Remplir le programme annuel', ['Ouvrez la classe, touchez « Programme », puis la matière.', 'Écrivez un chapitre par ligne, pour chaque période.', 'Touchez un chapitre quand il est terminé. Les parents voient l\'avancement.']]
const OFFLINE = ['Travailler sans internet', [
  ['Ce qui marche sans internet', ['L\'appel, les notes, les devoirs avec photos, les programmes, les élèves, les frais, les paiements, les messages, l\'emploi du temps et les PDF.', 'Tout reste enregistré sur l\'appareil, puis part seul au retour d\'internet.', 'En haut à droite : « À jour » veut dire que tout est envoyé. « Hors ligne · 3 » veut dire que 3 modifications attendent.', 'Ne vous déconnectez pas tant que des modifications attendent : elles seraient perdues.']],
  ['Ce qui demande internet', ['La première connexion sur un appareil.', 'Le calcul et la publication des bulletins.', 'Les réglages de l\'école, le changement des codes et le passage d\'année.']],
  ['Deux personnes modifient la même chose', ['La modification la plus récente est gardée.']],
]]
const ACCOUNT = ['Mon compte', [
  ['Changer mon code d\'accès', ['Ouvrez « Mon compte », puis « Changer mon code d\'accès ».', 'L\'application vous prévient si le code est faible, comme 111111 ou 123456, mais elle l\'accepte.', 'Vos autres appareils seront déconnectés.'], 'account', 'Ouvrir mon compte'],
  ['Utiliser plusieurs écoles ou plusieurs enfants', ['Un code parent ouvre tous vos enfants de la même école, si l\'école a écrit votre numéro sur leurs fiches.', 'Pour un enfant dans une autre école, ajoutez aussi son code, dès l\'inscription ou plus tard.', 'Touchez « Ajouter un enfant » à l\'accueil, ou « Ajouter un code de l\'école » dans « Mon compte ».', 'Pour passer d\'une école à l\'autre, utilisez « Changer d\'espace » en bas du menu.'], 'account', 'Ouvrir mon compte'],
]]

const GUIDES = {
  direction: [START,
    ['Vie scolaire', [ROLL, HOMEWORK, PROGRAM,
      ['Justifier une absence', ['Ouvrez « Absences et retards ».', 'Si un parent a écrit un motif, le statut est « À vérifier ».', 'Touchez « Justifier » et confirmez le motif.'], 'absences', 'Ouvrir les absences'],
      ['Faire l\'emploi du temps', ['Ouvrez « Emploi du temps » et choisissez une classe.', 'Touchez « Ajouter un cours » : matière, jour, heures et salle.', 'L\'application refuse un cours si la classe, l\'enseignant ou la salle est déjà pris.', 'Choisissez un enseignant dans la liste pour voir et imprimer sa semaine.'], 'timetable', 'Ouvrir l\'emploi du temps'],
      ['Écrire aux familles ou au personnel', ['Ouvrez « Messages », puis « Nouveau message ».', 'Choisissez à qui il s\'adresse : toute l\'école, les familles, le personnel ou une classe.'], 'notices', 'Ouvrir les messages']]],
    ['Notes et bulletins', [GRADES,
      ['Faire les bulletins', ['Vérifiez que toutes les notes et appréciations sont saisies et que l\'appel est à jour.', 'Ouvrez « Bulletins », choisissez la classe et le trimestre, puis « Calculer les bulletins ».', 'Contrôlez les moyennes, les rangs et les absences, puis touchez « Donner un avis » pour l\'avis du conseil de classe.', 'Touchez « Publier aux familles », puis « Tous les bulletins » pour les imprimer.', 'Si vous corrigez ensuite une note ou une absence, recalculez et publiez de nouveau.'], 'reports', 'Ouvrir les bulletins'],
      ['Faire le tableau d\'honneur', ['Publiez d\'abord les bulletins du trimestre.', 'Ouvrez « Tableau d\'honneur », choisissez la classe, le niveau ou toute l\'école, puis la moyenne minimale.', '« Tableau à afficher » prépare l\'affiche. « Un diplôme par élève » prépare une feuille pour chacun.', 'À partir de 14, l\'élève reçoit les encouragements ; à partir de 16, les félicitations.'], 'honor', 'Ouvrir le tableau d\'honneur'],
      ['Absences sur le bulletin', ['Le bulletin montre les absences justifiées, non justifiées et les retards du trimestre, puis le total depuis la rentrée.', 'Une absence compte dans un trimestre selon les dates indiquées dans « Paramètres ».', 'Un signalement compte pour une absence, le matin comme l\'après-midi.'], 'settings', 'Vérifier les dates'],
      ['Comment la moyenne est calculée', ['Chaque note est ramenée sur 20, puis multipliée par le poids de l\'évaluation.', 'La moyenne générale tient compte du coefficient de chaque matière.', 'Une absence à un devoir et une matière sans note ne comptent pas.']]]],
    ['Finances', [
      ['Fixer les frais', ['Ouvrez « Frais », puis « Ajouter des frais ».', 'Ajoutez une ligne pour l\'inscription et une par tranche, avec la date limite.', 'Choisissez une classe, ou laissez « Toutes les classes ».'], 'fees', 'Ouvrir les frais'],
      ['Encaisser et donner un reçu', ['Ouvrez « Paiements », puis « Enregistrer un paiement ».', 'Touchez « Reçu » : la feuille contient un exemplaire pour la famille et un pour l\'école.', 'Une erreur ? Touchez « Annuler » et écrivez le motif. Un paiement n\'est jamais effacé.', 'Une bourse ou une réduction s\'enregistre avec le moyen « Remise ou bourse ».'], 'payments', 'Ouvrir les paiements'],
      ['Relancer les impayés', ['Ouvrez « Impayés » : la liste montre les élèves en retard.', 'Touchez « Relancer » pour préparer un message à envoyer au parent.'], 'unpaid', 'Ouvrir les impayés']]],
    ['Fin d\'année', [
      ['Passer à l\'année suivante', ['Publiez d\'abord les bulletins du dernier trimestre.', 'Ouvrez « Passage d\'année ». Pour chaque classe, touchez « Proposer pour toute la classe », puis corrigez les cas particuliers.', 'Quand il ne reste aucun élève à décider, validez. C\'est définitif.', 'Les anciens bulletins restent sur la fiche des élèves et les restes à payer sont reportés.'], 'year', 'Ouvrir le passage d\'année']]],
    OFFLINE, ACCOUNT],
  teacher: [['Mon travail', [SIGNUP, ROLL, GRADES,
    HOMEWORK, PROGRAM,
    ['Voir mon emploi du temps', ['Il est rempli par la direction. Vous pouvez l\'imprimer.'], 'timetable', 'Ouvrir l\'emploi du temps'],
    ['Et les bulletins ?', ['La direction les calcule à partir de vos notes et de vos appréciations. Saisissez tout avant la date qu\'elle vous donne.']]]], OFFLINE, ACCOUNT],
  censeur: [['Mon travail', [
    ['Distribuer les codes', ['Ouvrez « Codes des classes ».', '« Partager le code des notes » l\'envoie à un enseignant qui doit changer une note.', '« Codes des familles » prépare un coupon à découper par élève.', 'Si un code a circulé, demandez à la direction de le changer.'], 'codes', 'Ouvrir les codes'],
    ['Retrouver le code d\'un élève', ['À l\'accueil, choisissez la classe, puis l\'élève.', 'Touchez « Partager le code parent ».']]]], OFFLINE, ACCOUNT],
  family: [['Suivre la scolarité', [
    ['Ajouter la photo de mon enfant', ['À l\'accueil, ouvrez votre enfant et touchez « Prendre la photo ».', 'Elle apparaît dans la liste de ses enseignants et sur sa carte scolaire. Seul un parent peut l\'envoyer.'], 'home', 'Ouvrir l\'accueil'],
    ['Lire les notes', ['Ouvrez « Notes » et choisissez le trimestre.', 'La moyenne affichée est provisoire. Seul le bulletin publié par l\'école compte.'], 'marks', 'Ouvrir les notes'],
    ['Lire et télécharger un bulletin', ['Ouvrez « Bulletins ». Il apparaît dès que l\'école le publie.', 'Il contient les moyennes, le rang, les absences, les retards et l\'avis du conseil de classe.', 'Touchez « Télécharger le bulletin » pour le garder ou l\'imprimer.'], 'reports', 'Ouvrir les bulletins'],
    ['Être prévenu des absences', ['Connectez-vous une fois dans l\'application Android et acceptez les notifications.', 'Ensuite, chaque absence ou retard s\'affiche sur votre téléphone, même application fermée, en général en 15 à 30 minutes.', 'Rien ne s\'affiche ? Dans les réglages du téléphone, autorisez les notifications de Cartable241 et retirez l\'application de l\'économie de batterie.'], 'absences', 'Ouvrir les absences'],
    ['Expliquer une absence', ['Un parent peut ouvrir « Absences » et toucher « Expliquer ».', 'La direction lit le motif et décide de justifier l\'absence.'], 'absences', 'Ouvrir les absences'],
    ['Voir l\'emploi du temps et les devoirs', ['« Emploi du temps » montre les cours de la semaine.', '« Devoirs et messages » montre le travail à rendre, avec ses photos, et les informations de l\'école.', '« Programme » montre les chapitres de l\'année et ceux qui sont faits.'], 'timetable', 'Ouvrir l\'emploi du temps'],
    ['Voir les frais de scolarité', ['Le compte parent montre ce qui est payé, ce qui reste et les reçus. Le compte élève ne les montre pas.', 'Le paiement se fait auprès de l\'école, pas dans l\'application.']]]],
  ['Sans internet', [['Ce qui marche sans internet', ['Tout ce qui a déjà été chargé reste lisible.', 'Un motif d\'absence écrit sans internet part au retour de la connexion.', 'Ouvrez l\'application avec internet de temps en temps pour recevoir les nouveautés.']]]], ACCOUNT],
}

const norm = (t) => t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()

export function Help({ role, go }) {
  const [q, setQ] = useState('')
  const words = norm(q).split(/\s+/).filter(Boolean)
  const parts = GUIDES[role].map(([title, topics]) => [title, topics.filter(([name, steps]) => { const t = norm([title, name, ...steps].join(' ')); return words.every((w) => t.includes(w)) })]).filter(([, l]) => l.length)
  return <div className="help">
    <div className="bar"><div className="search"><Icon name="search" /><input className="field" type="search" aria-label="Chercher dans l'aide" placeholder="Que voulez-vous faire ?" value={q} onChange={(e) => setQ(e.target.value)} /></div></div>
    {parts.length === 0 && <Empty>Rien trouvé pour « {q} ». Essayez un autre mot : note, absence, bulletin…</Empty>}
    {parts.map(([title, topics]) => <section key={title}><h2>{title}</h2><div className="list">{topics.map(([name, steps, view, label]) => (
      <details key={name + (words.length ? '?' : '')} open={words.length > 0 && topics.length + parts.length < 5}><summary>{name}</summary>
        <ol>{steps.map((x) => <li key={x}>{x}</li>)}</ol>
        {view && <button type="button" className="btn sm out" onClick={() => go(view)}>{label}</button>}
      </details>))}</div></section>)}
  </div>
}
