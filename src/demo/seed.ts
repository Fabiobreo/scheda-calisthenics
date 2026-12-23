/**
 * Modalità demo (solo sviluppo, `VITE_DEMO=1`): i dati finti di partenza. Tutto vive in memoria e si rifà da capo a
 * ogni caricamento della pagina. I record sono record veri del motore v3 (catene e voci di src/lib/levels/v3/rules.ts):
 * punti, livelli, classifiche ed Endurance li calcola il motore, qui non c'è nessun numero di punti scritto a mano.
 */
import { localCatalog } from '../lib/catalog';
import { addDays, todayStr } from '../lib/dates';
import type {
  Assignment,
  CatalogExercise,
  Entry,
  Exercise,
  FeedKind,
  LevelRecordRow,
  PlanItem,
  Program,
  ProgramItem,
  Scheme,
  SharedWorkout,
  WorkSet,
} from '../data/types';
import type { MainCategory } from '../lib/levels';
import { seedMaster } from './master';

/** Le varianti, scelte con `?demo=` nell'indirizzo. */
export type DemoVariant = 'atleta' | 'vuoto' | 'trainer' | 'errore';
export const DEMO_VARIANTS: readonly DemoVariant[] = ['atleta', 'vuoto', 'trainer', 'errore'];

export interface DemoUser {
  id: string;
  email: string | null;
  displayName: string | null;
  isTrainer: boolean;
  country: string | null;
  province: string | null;
  shareRecords: boolean;
  mainCategory: MainCategory | null;
  /** genere e data di nascita (ticket 56); chi non li ha vale uomo di 30 anni */
  gender: 'M' | 'F' | null;
  birthDate: string | null;
  records: LevelRecordRow[];
  exercises: Exercise[];
  entries: Entry[];
  plan: PlanItem[];
  followCode: string | null;
  inviteCode: string | null;
}

export interface DemoFollow {
  follower: string;
  followee: string;
  status: 'pending' | 'accepted';
  createdAt: string;
}

export interface DemoEvent {
  id: string;
  kind: FeedKind;
  actorId: string;
  /** solo i sorpassi hanno un destinatario: chi è stato superato */
  target: string | null;
  payload: Record<string, unknown>;
  workoutId: string | null;
  createdAt: string;
}

export interface DemoLink {
  id: string;
  trainerId: string;
  athleteId: string;
  createdAt: string;
  active: boolean;
}

export interface DemoWorld {
  variant: DemoVariant;
  /** l'utente "collegato" */
  me: string;
  users: DemoUser[];
  follows: DemoFollow[];
  blocks: { blocker: string; blocked: string; createdAt: string }[];
  reports: { reporter: string; reported: string; reason: string; createdAt: string }[];
  events: DemoEvent[];
  /** novità lette, per chi le legge */
  read: Map<string, Set<string>>;
  workouts: SharedWorkout[];
  links: DemoLink[];
  programs: (Program & { trainerId: string })[];
  programItems: ProgramItem[];
  assignments: (Assignment & { athleteId: string })[];
  catalog: CatalogExercise[];
}

// ---------------------------------------------------------------------------------------------------------
// Aiuti

let seq = 0;
/**
 * Id finti ma uuid validi, stabili dentro un caricamento: la prima parte è il prefisso in esadecimale ('rec' → 726563),
 * così nella console si capisce di che cosa è un id.
 */
export const demoId = (prefix = 'd') =>
  `${[...prefix].map((c) => c.charCodeAt(0).toString(16)).join('').padEnd(8, '0').slice(0, 8)}-0000-4000-8000-${String(++seq).padStart(12, '0')}`;

const day = (daysAgo: number) => addDays(todayStr(), -daysAgo);
/** Nome di una voce del catalogo della demo, nella lingua dell'app (come lo dà il database per un esercizio collegato). */
export const catalogNameOf = (id: string) => CATALOG.find((c) => c.id === id)?.name ?? id;

/** Un istante ISO di `daysAgo` giorni fa, all'ora indicata (ora locale). */
export function at(daysAgo: number, hour = 18, minute = 0): string {
  const d = new Date();
  d.setDate(d.getDate() - daysAgo);
  d.setHours(hour, minute, 0, 0);
  return d.toISOString();
}

/** Un record di livello: catena, voce, valore, peso corporeo (null = record vecchio senza peso), quanti giorni fa. */
function rec(subId: string, stage: string, value: number, bodyweightKg: number | null, daysAgo: number, note: string | null = null): LevelRecordRow {
  return { id: demoId('rec'), subId, stage, value, bodyweightKg, date: day(daysAgo), note, shared: true, createdAt: at(daysAgo, 19) };
}

export const USER = {
  me: 'a0000000-0000-4000-8000-000000000001',
  giulia: 'a0000000-0000-4000-8000-000000000002',
  marco: 'a0000000-0000-4000-8000-000000000003',
  luca: 'a0000000-0000-4000-8000-000000000004',
  sara: 'a0000000-0000-4000-8000-000000000005',
  davide: 'a0000000-0000-4000-8000-000000000006',
  elena: 'a0000000-0000-4000-8000-000000000007',
  paolo: 'a0000000-0000-4000-8000-000000000008',
  senzaNome: 'a0000000-0000-4000-8000-000000000009',
  andrea: 'a0000000-0000-4000-8000-000000000010',
  federica: 'a0000000-0000-4000-8000-000000000011',
  michele: 'a0000000-0000-4000-8000-000000000012',
} as const;

function user(id: string, displayName: string | null, place: [country: string | null, province: string | null], records: LevelRecordRow[], extra: Partial<DemoUser> = {}): DemoUser {
  return {
    id,
    email: null,
    displayName,
    isTrainer: false,
    country: place[0],
    province: place[1],
    shareRecords: true,
    mainCategory: 'skill',
    // tra 25 e 40 anni tutti i moltiplicatori d'età valgono 1; Sara, Elena e Federica sono donne, così la classifica
    // delle donne non è vuota (ticket 56)
    gender: id === USER.sara || id === USER.elena || id === USER.federica ? 'F' : 'M',
    birthDate: '1994-05-12',
    records,
    exercises: [],
    entries: [],
    plan: [],
    followCode: null,
    inviteCode: null,
    ...extra,
  };
}

// ---------------------------------------------------------------------------------------------------------
// Catalogo (una parte di quello vero, migration 0010, con i nomi inglesi della 0028: bastano a scegliere esercizi e a
// costruire schede). La lingua si sceglie all'avvio, come il mondo della demo: i nomi sono già quelli da mostrare.

/** `name`: il nome italiano, oppure `[italiano, inglese]` quando sono diversi. */
const C = (id: string, name: string | [string, string], category: CatalogExercise['category'], defaultType: CatalogExercise['defaultType'], measure: CatalogExercise['measure'] = 'reps', aliases: string[] = []): CatalogExercise => {
  const [it, en] = typeof name === 'string' ? [name, name] : name;
  return localCatalog({ id, name: it, category, defaultType, aliases, measure }, en);
};

const CATALOG: CatalogExercise[] = [
  C('trazioni', ['Trazioni prone', 'Pull-ups'], 'tirata', 'forza', 'reps', ['trazioni', 'pull up']),
  C('trazioni-supine', ['Trazioni supine', 'Chin-ups'], 'tirata', 'forza', 'reps', ['chin up']),
  C('muscle-up', ['Muscle up', 'Muscle-ups'], 'tirata', 'tecnico'),
  C('oap', 'OAP', 'tirata', 'forza', 'reps', ['one arm pull up']),
  C('rematore-inverso', ['Australian pull up', 'Australian pull-ups'], 'tirata', 'volume', 'reps', ['inverted row']),
  C('piegamenti', ['Push up', 'Push-ups'], 'spinta', 'volume', 'reps', ['push-up', 'piegamenti', 'flessioni']),
  C('pike-push-up', ['Pike push up', 'Pike push-ups'], 'spinta', 'forza'),
  C('piegamenti-verticale', ['Piegamenti in verticale', 'Handstand push-ups'], 'spinta', 'forza', 'reps', ['hspu']),
  C('dip', ['Dip', 'Dips'], 'spinta', 'forza', 'reps', ['dips']),
  C('military', ['Military', 'Overhead press'], 'spinta', 'forza', 'reps', ['military press']),
  C('panca-piana', ['Panca piana', 'Bench press'], 'spinta', 'forza', 'reps', ['bench press']),
  C('pseudo-planche', ['Pseudo planche push up', 'Pseudo planche push-ups'], 'spinta', 'forza'),
  C('squat', ['Squat', 'Squats'], 'gambe', 'volume', 'reps', ['air squat']),
  C('affondi', ['Affondi', 'Lunges'], 'gambe', 'volume'),
  C('pistol-squat', ['Pistol squat', 'Pistol squats'], 'gambe', 'forza'),
  C('plank', 'Plank', 'core', 'volume', 'time'),
  C('hollow-hold', 'Hollow body hold', 'core', 'tecnico', 'time'),
  C('l-sit', 'L-sit', 'core', 'tecnico', 'time'),
  C('toes-to-bar', 'Toes to bar', 'core', 'volume'),
  C('tuck-planche', 'Tuck planche', 'skill', 'tecnico', 'time'),
  C('advanced-tuck-planche', 'Advanced tuck planche', 'skill', 'tecnico', 'time'),
  C('straddle-planche', 'Straddle planche', 'skill', 'tecnico', 'time'),
  C('planche-push-up', ['Planche push up', 'Planche push-ups'], 'skill', 'forza'),
  C('tuck-front-lever', 'Tuck front lever', 'skill', 'tecnico', 'time'),
  C('advanced-tuck-front-lever', 'Advanced tuck front lever', 'skill', 'tecnico', 'time'),
  C('one-leg-front-lever', ['One leg front lever', 'One-leg front lever'], 'skill', 'tecnico', 'time'),
  C('front-lever-pull-up', ['Front lever pull up', 'Front lever pull-ups'], 'skill', 'forza'),
];

// ---------------------------------------------------------------------------------------------------------
// Allenamenti: esercizi, programma e registrazioni di qualche settimana (Scheda e Grafici)

const scheme = (type: Scheme['type'], sets: number, reps: number, weight: number, rest: number, seconds = 0): Scheme => ({ type, sets, reps: seconds ? 0 : reps, seconds, weight, rest });

interface DayPlan {
  /** 0 = lunedì */
  weekday: number;
  items: { ex: number; scheme: Scheme; note?: string }[];
}

/**
 * Esercizi, programma (dalla settimana `weeksBack` fa alla prossima) e registrazioni dei giorni passati del programma,
 * con un piccolo progresso settimana dopo settimana. `strength` scala carichi e ripetizioni. Il giorno di oggi resta da
 * fare, così si può provare l'allenamento.
 */
function training(opts: { strength: number; weeksBack: number; trainerId?: string | null }): Pick<DemoUser, 'exercises' | 'entries' | 'plan'> {
  const { strength, weeksBack } = opts;
  // per una voce del catalogo il nome viene dal catalogo, nella lingua dell'app: `name` vale per i personalizzati
  const mk = (catalogId: string | null, name: string, measure: Exercise['measure'], inRecords: boolean, sortOrder: number): Exercise => ({
    id: demoId('ex'),
    catalogId,
    name: catalogId ? catalogNameOf(catalogId) : name,
    inRecords,
    measure,
    sortOrder,
    archivedAt: null,
  });
  const exercises = [
    mk('trazioni', 'Trazioni prone', 'reps', true, 1),
    mk('dip', 'Dip', 'reps', true, 2),
    mk('piegamenti', 'Push up', 'reps', false, 3),
    mk('l-sit', 'L-sit', 'time', true, 4),
    mk(null, 'Circuito finale', 'reps', false, 5),
    mk('tuck-front-lever', 'Tuck front lever', 'time', true, 6),
  ];
  // un esercizio archiviato, per vedere anche quello stato
  exercises.push({ ...mk('squat', 'Squat', 'reps', false, 7), archivedAt: at(40) });

  const w = (kg: number) => Math.round(kg * strength * 2) / 2;
  const r = (n: number) => Math.max(1, Math.round(n * Math.min(strength, 1.4)));
  const days: DayPlan[] = [
    {
      weekday: 0,
      items: [
        { ex: 0, scheme: scheme('forza', 5, 5, w(7.5), 150) },
        { ex: 1, scheme: scheme('forza', 4, 8, w(10), 120) },
        { ex: 5, scheme: scheme('tecnico', 4, 0, 0, 90, 10) },
      ],
    },
    {
      weekday: 2,
      items: [
        { ex: 2, scheme: scheme('volume', 3, r(15), 0, 60) },
        { ex: 3, scheme: scheme('tecnico', 4, 0, 0, 90, 15) },
        { ex: 4, scheme: scheme('volume', 3, r(20), 0, 45) },
      ],
    },
    {
      weekday: 4,
      items: [
        { ex: 0, scheme: scheme('volume', 4, r(8), 0, 90) },
        { ex: 1, scheme: scheme('volume', 4, r(12), 0, 90) },
        { ex: 2, scheme: scheme('volume', 3, r(20), 0, 60) },
      ],
    },
  ];

  const today = todayStr();
  const weekday = (new Date().getDay() + 6) % 7;
  const thisMonday = addDays(today, -weekday);
  const plan: PlanItem[] = [];
  const entries: Entry[] = [];
  for (let wk = -weeksBack; wk <= 1; wk++) {
    const monday = addDays(thisMonday, wk * 7);
    for (const d of days) {
      const date = addDays(monday, d.weekday);
      d.items.forEach((it, i) => {
        // le ultime due settimane e la prossima: qualche riga messa dal trainer, con la sua nota
        const byTrainer = opts.trainerId && wk >= 0 && i === 0;
        plan.push({
          id: demoId('plan'),
          date,
          exerciseId: exercises[it.ex].id,
          sortOrder: i + 1,
          scheme: it.scheme,
          assignedBy: byTrainer ? opts.trainerId! : null,
          note: byTrainer ? 'Scapole attive, niente slanci' : null,
        });
        if (date >= today) return;
        // ogni tanto un giorno saltato, per vedere l'aderenza non piena
        if (wk === -2 && d.weekday === 4) return;
        const progress = wk + weeksBack; // 0, 1, 2…
        const s = it.scheme;
        const sets: WorkSet[] = Array.from({ length: s.sets }, (_, k) =>
          s.seconds
            ? { weight: 0, reps: 0, seconds: Math.max(3, s.seconds + progress - k) }
            : { weight: s.weight ? s.weight + progress * 1.25 : 0, reps: Math.max(1, s.reps + (k === s.sets - 1 ? -1 : 0)), seconds: 0 },
        );
        entries.push({
          id: demoId('ent'),
          exerciseId: exercises[it.ex].id,
          date,
          kind: 'training',
          type: s.type,
          sets,
          difficulty: progress % 3 === 0 ? 'difficile' : progress % 3 === 1 ? 'medio' : 'facile',
          note: progress === weeksBack - 1 && i === 0 ? 'Ultima serie piantata a metà' : null,
          createdAt: at(Math.round((Date.parse(today) - Date.parse(date)) / 86400000), 19, i),
        });
      });
    }
  }
  // un tentativo di massimale fuori programma
  entries.push({
    id: demoId('ent'),
    exerciseId: exercises[0].id,
    date: day(9),
    kind: 'attempt',
    type: 'forza',
    sets: [{ weight: w(25), reps: 1, seconds: 0 }],
    difficulty: 'difficile',
    note: 'Massimale nuovo',
    createdAt: at(9, 20),
  });
  return { exercises, entries, plan };
}

// ---------------------------------------------------------------------------------------------------------
// Le persone

/** Record dell'atleta "io": tutte e 4 le sezioni, quasi tutti col peso, uno vecchio senza (push up del ticket 32). */
function myRecords(): LevelRecordRow[] {
  return [
    // Skill
    rec('verticale', 'verticale', 60, null, 25),
    rec('verticale', 'oahs-straddle', 2, null, 3),
    rec('planche', 'advanced-tuck', 10, 76, 40),
    rec('planche', 'straddle', 5, 75, 6, 'Prima volta pulita'),
    rec('planche-push-up', 'tuck', 2, 75, 6),
    rec('front-lever', 'one-leg', 8, 75.5, 10),
    rec('front-lever-touch', 'advanced-tuck', 3, 75.5, 10),
    rec('front-lever-pulls', 'advanced-tuck', 5, 75.5, 18),
    // Zavorre
    rec('trazioni', 'zavorra', 20, 76, 45),
    rec('trazioni', 'zavorra', 30, 75, 5, 'Presa prona, mento sopra'),
    rec('muscle-up', 'zavorra', 5, 75.5, 20),
    rec('oap', 'spalla', 3, 75.5, 12),
    rec('dip', 'zavorra', 40, 75.5, 8),
    rec('hspu', 'muro', 4, 75.5, 14),
    // Endurance (gli stessi record a ripetizioni di Zavorre e Panca piana)
    rec('trazioni', 'ripetizioni', 18, 75, 30),
    rec('muscle-up', 'ripetizioni', 6, 75.5, 22),
    rec('dip', 'ripetizioni', 25, 75.5, 16),
    rec('panca-piana', 'push-up', 20, null, 120, 'Record vecchio, prima che si chiedesse il peso'),
    rec('panca-piana', 'push-up', 42, 75, 2),
    // Altro
    rec('military', 'massimale', 50, 75.5, 15),
    rec('panca-piana', 'massimale', 85, 75.5, 28),
    rec('stacco', 'massimale', 140, 75.5, 33),
    rec('squat', 'massimale', 110, 75.5, 33),
  ];
}

/** Marco e Luca hanno gli stessi record: pari merito in tutte le metriche a punti (non nell'Endurance, che non ha pari). */
function midRecords(daysShift: number): LevelRecordRow[] {
  return [
    rec('planche', 'tuck', 12, 80, 30 + daysShift),
    rec('front-lever', 'advanced-tuck', 8, 80, 26 + daysShift),
    rec('verticale', 'verticale', 30, null, 20 + daysShift),
    rec('trazioni', 'zavorra', 15, 80, 12 + daysShift),
    rec('dip', 'zavorra', 25, 80, 11 + daysShift),
    rec('muscle-up', 'ripetizioni', 3, 80, 9 + daysShift),
    rec('hspu', 'muro', 3, 80, 8 + daysShift),
    rec('trazioni', 'ripetizioni', 14, 80, 7 + daysShift),
    rec('dip', 'ripetizioni', 20, 80, 6 + daysShift),
    rec('panca-piana', 'push-up', 35, 80, 5 + daysShift),
    // stesso Military dell'atleta "io": pari merito anche con me in quella classifica
    rec('military', 'massimale', 50, 75.5, 4 + daysShift),
    rec('panca-piana', 'massimale', 100, 80, 3 + daysShift),
  ];
}

function people(): DemoUser[] {
  return [
    user(USER.giulia, 'Giulia Rossi', ['IT', 'MI'], [
      rec('planche', 'full', 5, 58, 60),
      rec('planche-press', 'one-leg', 2, 58, 50),
      rec('planche-push-up', 'straddle', 3, 58, 45),
      rec('front-lever', 'full', 6, 58, 40),
      rec('front-lever-pulls', 'half-lay', 5, 58, 35),
      rec('front-lever-pull-up', 'straddle', 3, 58, 33),
      rec('verticale', 'oahs', 8, null, 30),
      rec('trazioni', 'zavorra', 35, 58, 25),
      rec('muscle-up', 'zavorra', 15, 58, 20),
      rec('oap', 'ripetizioni', 4, 58, 18),
      rec('dip', 'zavorra', 50, 58, 15),
      rec('hspu', 'liberi', 6, 58, 12),
      rec('trazioni', 'ripetizioni', 25, 58, 10),
      rec('muscle-up', 'ripetizioni', 12, 58, 9),
      rec('dip', 'ripetizioni', 35, 58, 8),
      rec('panca-piana', 'push-up', 60, 58, 7),
      rec('squat', 'massimale', 90, 58, 6),
      rec('stacco', 'massimale', 120, 58, 1),
    ]),
    user(USER.marco, 'Marco Bianchi', ['IT', 'MI'], midRecords(0)),
    user(USER.luca, 'Luca Ferrari', ['IT', 'BG'], midRecords(1)),
    user(USER.sara, 'Sara Colombo', ['IT', 'TO'], [
      rec('front-lever', 'tuck', 10, 55, 30),
      rec('planche', 'lean', 15, 55, 28),
      rec('verticale', 'muro', 45, null, 25),
      rec('trazioni', 'ripetizioni', 6, 55, 20),
      rec('dip', 'ripetizioni', 10, 55, 18),
      rec('panca-piana', 'push-up', 20, 55, 15),
      rec('hspu', 'pike-terra', 10, 55, 10),
      rec('squat', 'corpo-libero', 20, 55, 5),
    ]),
    user(USER.davide, 'Davide Ricci', ['IT', 'RM'], [
      rec('trazioni', 'zavorra', 40, 85, 40),
      rec('dip', 'zavorra', 60, 85, 38),
      rec('muscle-up', 'zavorra', 10, 85, 35),
      rec('hspu', 'muro', 5, 85, 30),
      rec('oap', 'bicipite', 3, 85, 28),
      rec('planche', 'advanced-tuck', 8, 85, 25),
      rec('front-lever', 'straddle', 5, 85, 22),
      rec('verticale', 'verticale', 60, null, 20),
      rec('panca-piana', 'massimale', 120, 85, 15),
      rec('stacco', 'massimale', 180, 85, 12),
      rec('squat', 'massimale', 150, 85, 10),
      rec('trazioni', 'ripetizioni', 20, 85, 8),
      rec('panca-piana', 'push-up', 50, 85, 4),
    ]),
    user(USER.elena, 'Elena Marino', ['IT', 'NA'], [
      rec('planche', 'frog-stand', 15, 60, 20),
      rec('front-lever', 'tuck', 12, 60, 18),
      rec('verticale', 'verticale', 10, null, 15),
      rec('trazioni', 'ripetizioni', 10, 60, 12),
      rec('dip', 'ripetizioni', 15, 60, 10),
      rec('panca-piana', 'push-up', 30, 60, 8),
      rec('oap', 'avambraccio', 2, 60, 5),
    ]),
    user(USER.paolo, 'Paolo Greco', ['FR', null], [
      rec('trazioni', 'zavorra', 25, 72, 30),
      rec('dip', 'zavorra', 35, 72, 28),
      rec('muscle-up', 'ripetizioni', 8, 72, 25),
      rec('front-lever', 'one-leg', 6, 72, 20),
      rec('planche', 'tuck', 15, 72, 15),
      rec('verticale', 'verticale', 40, null, 10),
      rec('trazioni', 'ripetizioni', 18, 72, 5),
    ]),
    // senza nome: in classifica è "Atleta senza nome" (ticket 50), non si trova con la ricerca e il profilo non si apre
    user(USER.senzaNome, null, ['IT', 'MI'], [
      rec('trazioni', 'ripetizioni', 12, 70, 10),
      rec('panca-piana', 'push-up', 25, 70, 9),
      rec('dip', 'ripetizioni', 18, 70, 8),
      rec('planche', 'lean', 10, 70, 7),
    ]),
    user(USER.andrea, 'Andrea Conti', ['IT', 'MI'], [
      rec('verticale', 'muro', 30, null, 14),
      rec('front-lever-pulls', 'skin-the-cat', 5, 68, 12),
      rec('planche', 'lean', 10, 68, 10),
      rec('trazioni', 'australian', 12, 68, 8),
      rec('dip', 'bench-dip', 15, 68, 6),
      rec('panca-piana', 'push-up', 15, 68, 4),
      rec('squat', 'corpo-libero', 20, 68, 2),
    ]),
    user(USER.federica, 'Federica Romano', ['IT', 'BO'], [
      rec('trazioni', 'ripetizioni', 9, 62, 10),
      rec('planche', 'tuck', 6, 62, 8),
    ]),
  ];
}

/** Michele, il trainer: pochi record suoi, un codice d'invito già generato. */
const trainer = (me: boolean): DemoUser =>
  user(USER.michele, 'Michele Esposito', ['IT', 'NA'], [rec('trazioni', 'ripetizioni', 15, 78, 30), rec('panca-piana', 'push-up', 38, 78, 30)], {
    isTrainer: true,
    inviteCode: 'KALOS1',
    email: me ? 'trainer@kalos.demo' : null,
  });

// ---------------------------------------------------------------------------------------------------------
// Le varianti

export function seedWorld(variant: DemoVariant): DemoWorld {
  seq = 0;
  const others = people();
  const by = (id: string) => others.find((u) => u.id === id)!;
  // Giulia, Marco e Andrea (gli atleti del trainer nella variante 'trainer') hanno anche esercizi, programma e allenamenti
  for (const [id, strength] of [
    [USER.giulia, 1.4],
    [USER.marco, 1],
    [USER.andrea, 0.5],
  ] as const)
    Object.assign(by(id), training({ strength, weeksBack: 4, trainerId: variant === 'trainer' ? USER.michele : null }));

  const w: DemoWorld = {
    variant,
    me: USER.me,
    users: others,
    follows: [],
    blocks: [],
    reports: [],
    events: [],
    read: new Map(),
    workouts: [],
    links: [],
    programs: [],
    programItems: [],
    assignments: [],
    catalog: CATALOG,
  };

  if (variant === 'vuoto') {
    // appena iscritto: niente nome, niente luogo, niente record né esercizi; gli altri ci sono (per la ricerca)
    // chi è nuovo nella demo non ha ancora scelto la categoria principale: la Home lo invita a farlo
    w.users.push(user(USER.me, null, [null, null], [], { email: 'nuovo@kalos.demo', mainCategory: null, gender: null, birthDate: null }), trainer(false));
    return w;
  }

  if (variant === 'trainer') {
    w.me = USER.michele;
    w.users.push(trainer(true));
    // 3 atleti collegati a livelli diversi
    w.links.push(
      { id: demoId('link'), trainerId: USER.michele, athleteId: USER.giulia, createdAt: at(90), active: true },
      { id: demoId('link'), trainerId: USER.michele, athleteId: USER.marco, createdAt: at(60), active: true },
      { id: demoId('link'), trainerId: USER.michele, athleteId: USER.andrea, createdAt: at(20), active: true },
    );
    seedPrograms(w, USER.michele);
    seedMaster(w, USER.michele, by(USER.marco));
    return w;
  }

  // 'atleta' (e 'errore', che ha gli stessi dati ma letture che falliscono)
  const me = user(USER.me, 'Alessandro Moretti', ['IT', 'MI'], myRecords(), {
    email: 'alessandro@kalos.demo',
    followCode: 'SEGUIMI7',
    ...training({ strength: 1, weeksBack: 5, trainerId: USER.michele }),
  });
  w.users.push(me, trainer(false));
  w.links.push({ id: demoId('link'), trainerId: USER.michele, athleteId: USER.me, createdAt: at(50), active: true });

  const follow = (follower: string, followee: string, status: DemoFollow['status'], daysAgo: number) =>
    w.follows.push({ follower, followee, status, createdAt: at(daysAgo) });
  // Giulia: amica (ci seguiamo a vicenda)
  follow(USER.me, USER.giulia, 'accepted', 40);
  follow(USER.giulia, USER.me, 'accepted', 39);
  // Marco e Andrea: li seguo
  follow(USER.me, USER.marco, 'accepted', 30);
  follow(USER.me, USER.andrea, 'accepted', 12);
  follow(USER.andrea, USER.me, 'accepted', 12);
  // Sara mi segue, io no
  follow(USER.sara, USER.me, 'accepted', 9);
  // Davide mi ha chiesto di seguirmi: richiesta da accettare
  follow(USER.davide, USER.me, 'pending', 1);
  // a Elena ho chiesto io: in attesa
  follow(USER.me, USER.elena, 'pending', 3);
  // Federica: bloccata
  w.blocks.push({ blocker: USER.me, blocked: USER.federica, createdAt: at(15) });
  // Luca, Paolo e chi non ha nome: nessuna relazione

  // allenamenti condivisi
  const giuliaPush: SharedWorkout = {
    id: demoId('sw'),
    userId: USER.giulia,
    name: 'Push day',
    date: day(1),
    createdAt: at(1, 20),
    items: [
      { name: 'Planche push up', catalogId: 'planche-push-up', measure: 'reps', type: 'forza', rest: 180, sets: [3, 3, 2].map((reps) => ({ weight: 0, reps, seconds: 0 })) },
      { name: 'Dip', catalogId: 'dip', measure: 'reps', type: 'forza', rest: 150, sets: [5, 5, 4].map((reps) => ({ weight: 40, reps, seconds: 0 })) },
      { name: 'Straddle planche', catalogId: 'straddle-planche', measure: 'time', type: 'tecnico', rest: 120, sets: [12, 10, 9].map((seconds) => ({ weight: 0, reps: 0, seconds })) },
    ],
  };
  const myPull: SharedWorkout = {
    id: demoId('sw'),
    userId: USER.me,
    name: 'Tirata pesante',
    date: day(4),
    createdAt: at(4, 21),
    items: [
      { name: 'Trazioni prone', catalogId: 'trazioni', measure: 'reps', type: 'forza', rest: 150, sets: [5, 5, 5, 4, 4].map((reps) => ({ weight: 12.5, reps, seconds: 0 })) },
      { name: 'Tuck front lever', catalogId: 'tuck-front-lever', measure: 'time', type: 'tecnico', rest: 90, sets: [12, 11, 10].map((seconds) => ({ weight: 0, reps: 0, seconds })) },
    ],
  };
  w.workouts.push(giuliaPush, myPull);

  // novità (dalla più vecchia): record, allenamento, sorpasso; le più recenti non ancora lette
  const ev = (kind: FeedKind, actorId: string, payload: Record<string, unknown>, daysAgo: number, hour: number, extra: Partial<DemoEvent> = {}) => {
    const e: DemoEvent = { id: demoId('ev'), kind, actorId, target: null, payload, workoutId: null, createdAt: at(daysAgo, hour), ...extra };
    w.events.push(e);
    return e;
  };
  const recordEvent = (u: DemoUser, subId: string, stage: string, gained: number) => {
    const r = u.records.filter((x) => x.subId === subId && x.stage === stage).at(-1)!;
    const daysAgo = Math.round((Date.parse(todayStr()) - Date.parse(r.date)) / 86400000);
    return ev('record', u.id, { subId, stage, value: r.value, date: r.date, gained }, daysAgo, 20);
  };
  const giulia = by(USER.giulia);
  const marco = by(USER.marco);
  const andrea = by(USER.andrea);
  const sara = by(USER.sara);
  const old = [
    recordEvent(giulia, 'front-lever', 'full', 42),
    recordEvent(giulia, 'trazioni', 'zavorra', 18),
    recordEvent(marco, 'planche', 'tuck', 25),
    recordEvent(giulia, 'hspu', 'liberi', 30),
    recordEvent(andrea, 'planche', 'lean', 12),
  ];
  // Sara mi segue ma io non la seguo: le sue novità non arrivano a me (servono al suo profilo, che non vedo)
  recordEvent(sara, 'front-lever', 'tuck', 20);
  // i miei record condivisi: li vede chi mi segue (e io nel mio profilo)
  recordEvent(me, 'planche', 'straddle', 35);
  recordEvent(me, 'trazioni', 'zavorra', 22);
  recordEvent(me, 'verticale', 'oahs-straddle', 15);
  ev('workout', USER.me, { name: myPull.name }, 4, 21, { workoutId: myPull.id });
  // le più recenti: non ancora lette
  recordEvent(marco, 'military', 'massimale', 8);
  ev('overtake', USER.giulia, { metric: 'skill' }, 2, 9, { target: USER.me });
  ev('overtake', USER.marco, { metric: 'panca-piana' }, 2, 11, { target: USER.me });
  recordEvent(andrea, 'squat', 'corpo-libero', 6);
  ev('workout', USER.giulia, { name: giuliaPush.name }, 1, 20, { workoutId: giuliaPush.id });
  recordEvent(giulia, 'stacco', 'massimale', 14);
  w.read.set(USER.me, new Set(old.map((e) => e.id)));
  return w;
}

/** Due schede modello del trainer. */
function seedPrograms(w: DemoWorld, trainerId: string) {
  const p1 = { id: demoId('prog'), name: 'Forza base 4 settimane', weeks: 4, mesocycle: null, macrocycle: null, updatedAt: at(5), trainerId };
  const p2 = { id: demoId('prog'), name: 'Skill planche', weeks: 2, mesocycle: null, macrocycle: null, updatedAt: at(12), trainerId };
  w.programs.push(p1, p2);
  const item = (programId: string, week: number, weekday: number, catalogId: string | null, customName: string | null, sortOrder: number, s: Scheme, note: string | null = null) =>
    w.programItems.push({ id: demoId('pit'), programId, week, weekday, catalogId, customName, sortOrder, scheme: s, note });
  for (let week = 1; week <= 4; week++) {
    item(p1.id, week, 0, 'trazioni', null, 1, scheme('forza', 5, 5, 5 + week * 2.5, 150), week === 1 ? 'Partire leggeri' : null);
    item(p1.id, week, 0, 'dip', null, 2, scheme('forza', 4, 6, 10 + week * 2.5, 150));
    item(p1.id, week, 2, 'piegamenti', null, 1, scheme('volume', 3, 15 + week, 0, 60));
    item(p1.id, week, 2, 'l-sit', null, 2, scheme('tecnico', 4, 0, 0, 90, 10 + week * 2));
    item(p1.id, week, 4, null, 'Circuito core', 1, scheme('volume', 3, 20, 0, 45));
  }
  for (let week = 1; week <= 2; week++) {
    item(p2.id, week, 1, 'tuck-planche', null, 1, scheme('tecnico', 5, 0, 0, 120, 12));
    item(p2.id, week, 1, 'pseudo-planche', null, 2, scheme('forza', 4, 8, 0, 120));
    item(p2.id, week, 3, 'advanced-tuck-planche', null, 1, scheme('tecnico', 5, 0, 0, 120, 6), 'Spalle avanti oltre le mani');
  }
}
