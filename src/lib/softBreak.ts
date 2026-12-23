/**
 * Dove un nome di sezione può andare a capo quando lo spazio è stretto (schede delle sezioni, cerchio della testata):
 * l'inglese "Power-lifting", con un trattino che si vede solo se la riga si spezza. I nomi con uno spazio ("Street
 * lifting", "Power lifting") vanno a capo da soli. "Fondamentali" si spezzava qui fino al ticket 54: ora è "Basi".
 */
export const softBreak = (label: string): string => label.replace(/^(Power)(lifting)/, '$1\u00AD$2');
