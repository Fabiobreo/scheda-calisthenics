/**
 * Dove un nome di sezione può andare a capo quando lo spazio è stretto (schede delle sezioni, cerchio della testata):
 * "Fonda-mentali" ("Funda-mentals") e l'inglese "Power-lifting", con un trattino che si vede solo se la riga si spezza.
 * I nomi con uno spazio ("Street lifting", "Power lifting") vanno a capo da soli.
 */
export const softBreak = (label: string): string => label.replace(/^(F[ou]nda|Power)(mental|lifting)/, '$1\u00AD$2');
