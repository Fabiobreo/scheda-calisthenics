import { parseAst } from 'vite';
import { describe, expect, it } from 'vitest';

/**
 * Ticket 49, criterio "in inglese nessuna parola italiana": cerca i testi italiani rimasti fuori dai dizionari.
 * Legge tutti i .ts/.tsx di `src` (esclusi test, dizionari, demo e informativa) e guarda stringhe, template e testo
 * JSX. È un'euristica: segnala le frasi con una parola italiana comune o una lettera accentata, non le parole singole
 * senza accento ("Peso"). Quello che deve restare in italiano di proposito sta in `ALLOWED`, col perché.
 */

/** I sorgenti come testo, con il percorso da `src/` ("app/App.tsx"). */
const SOURCES = Object.entries(import.meta.glob<string>('/src/**/*.{ts,tsx}', { query: '?raw', import: 'default', eager: true })).map(
  ([p, source]) => [p.replace(/^\/src\//, ''), source] as const,
);

/** Cartelle e file fuori dal controllo. */
const SKIP_PATH = [
  /\.test\.tsx?$/,
  /text\.ts$/, // i dizionari: l'italiano sta lì apposta
  /^lib\/terms\.ts$/,
  /^lib\/lang\.ts$/,
  /^demo\//, // i dati della demo: in coda alla fase 3
  /^features\/privacy\//, // l'informativa: fase 5
  /^lib\/places\.ts$/, // le province restano italiane
  /\.d\.ts$/,
];

/** Testi che restano in italiano di proposito. */
const ALLOWED = new Set<string>([
  'Italiano', // il nome della lingua si scrive nella lingua stessa (scelta della lingua)
  'Solo in sviluppo · dev only', // la scelta della lingua visibile solo in sviluppo
  'non inviato', // argomento di `savesText` (offline.tsx), non un testo mostrato
]);

const WORD = /(?<![\p{L}'’/_-])(il|lo|gli|le|una|di|del|della|dei|delle|degli|che|non|per|con|sono|alla|alle|nel|nella|ancora|nessun|nessuna|niente|anche|quando|questo|questa|tuo|tua|tuoi|tue|ti|hai|ha|ho|fatto|fatti|serie|rip|giorni|giorno|settimana|scheda|allenamento|esercizio|esercizi|livello|riprova|scegli|salva|aggiungi|elimina|annulla|chiudi|apri|modifica|cerca|oppure|tutti|tutte|dopo|prima|ogni|senza|regione|provincia|nazione|mondo|amici|classifica|peso|tenuta|recupero|riposo|zavorra|zavorre|massimale|carico|nome|oggi|ieri|domani|salvato|salvata|eliminato|eliminata|condiviso|aggiornato|errore|invia|inviato|accedi|registrati|esci|indietro|sezione|sezioni|profilo|persone|segui|trainer|atleta|atleti|nuovo|nuova|vedi|tocca|scrivi|sei|mancano|livelli|punti|sblocca|programma|grafici|totale|generale|altro|novità|posizione|giorni|settimane|mesi|anno)(?![\p{L}'’/_-])/iu;
const ACCENT = /[àèéìòù]/i;

/** Attributi JSX che non sono testo mostrato. */
const NOT_TEXT_ATTR = new Set(['className', 'key', 'type', 'id', 'href', 'to', 'rel', 'target', 'role', 'autoComplete', 'inputMode', 'name', 'htmlFor', 'd', 'viewBox', 'fill', 'stroke', 'pattern', 'lang', 'src', 'loading', 'decoding', 'method', 'data-testid', 'path']);

type Node = { type: string; start: number; [k: string]: unknown };
const isNode = (v: unknown): v is Node => !!v && typeof v === 'object' && typeof (v as Node).type === 'string';

function italianIn(path: string, source: string): string[] {
  const ast = parseAst(source, { lang: path.endsWith('x') ? 'tsx' : 'ts' }) as unknown as Node;
  const lineOf = (offset: number) => source.slice(0, offset).split('\n').length;
  const hits: string[] = [];
  const check = (text: string, at: number) => {
    const t = text.replace(/\s+/g, ' ').trim();
    // i percorsi delle pagine ("/livello") e le chiavi salvate sul telefono ("scheda:look") non sono testi
    // e nemmeno una parola sola tutta minuscola, senza punti: sono i valori dei tipi (`tab === 'livello'`)
    // né il codice: le colonne del database (`trainer_id`) e gli indirizzi (`/atleti/…`, `grafici-periodo`)
    if (!t || ALLOWED.has(t) || /^\/[\w/:?=&.-]*$/.test(t) || /^[a-z][\w-]*:[\w:-]+$/.test(t) || /^[a-z]+$/.test(t) || /[a-z]_[a-z]/.test(t)) return;
    if (ACCENT.test(t) || WORD.test(t)) hits.push(`${path}:${lineOf(at)}: ${t.slice(0, 100)}`);
  };
  const visit = (n: Node, parent: Node | null) => {
    switch (n.type) {
      case 'ImportDeclaration':
      case 'ImportExpression':
      case 'ExportAllDeclaration':
      case 'ThrowStatement': // errori per i programmatori
      case 'TSTypeAnnotation':
      case 'TSTypeAliasDeclaration':
      case 'TSInterfaceDeclaration':
      case 'TSLiteralType':
        return;
      case 'CallExpression': {
        const callee = n.callee as Node;
        if (callee.type === 'MemberExpression' && (callee.object as Node).type === 'Identifier' && (callee.object as { name: string }).name === 'console') return;
        break;
      }
      case 'Literal':
        if (typeof n.value === 'string') {
          const isKey = parent && parent.type === 'Property' && parent.key === n && !parent.computed;
          const attr = parent && parent.type === 'JSXAttribute' ? String((parent.name as { name: unknown }).name) : null;
          if (!isKey && !(attr && NOT_TEXT_ATTR.has(attr))) check(n.value, n.start);
        }
        return;
      case 'JSXText':
        check(String(n.value), n.start);
        return;
      case 'TemplateLiteral': {
        const quasis = n.quasis as { value: { cooked: string } }[];
        check(quasis.map((q) => q.value.cooked).join(' … '), n.start);
        for (const e of n.expressions as Node[]) visit(e, n);
        return;
      }
    }
    for (const [k, v] of Object.entries(n)) {
      if (k === 'parent') continue;
      if (Array.isArray(v)) for (const c of v) isNode(c) && visit(c, n);
      else if (isNode(v)) visit(v, n);
    }
  };
  visit(ast, null);
  return hits;
}

describe('testi italiani fuori dai dizionari (ticket 49)', () => {
  it('in src non ne restano, salvo quelli voluti', () => {
    expect(SOURCES.length).toBeGreaterThan(100);
    const hits = SOURCES.filter(([p]) => !SKIP_PATH.some((re) => re.test(p))).flatMap(([p, source]) => italianIn(p, source));
    expect(hits.join('\n')).toBe('');
  });
});
