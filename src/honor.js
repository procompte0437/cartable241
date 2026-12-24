/** Distinction selon la moyenne : les mêmes mots à l'écran et sur les documents. */
export const honorOf = (avg) => (avg >= 16 ? 'Félicitations' : avg >= 14 ? 'Encouragements' : 'Tableau d\'honneur')
