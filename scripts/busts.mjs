// Busti per livello (ticket 45): dalle immagini di Michael (PNG 2048×2048 col fondo trasparente) prepara le WebP a
// 270 e 540 px che `Bust` mostra, una per livello complessivo e, da Avanzato in su, una per fondo (Notte e Marmo).
//
//   node scripts/busts.mjs percorso/della/cartella   → public/avatar/<livello>-<notte|marmo>-<270|540>.webp
//                                                     e, per Base e Intermedio, public/avatar/<livello>-<270|540>.webp
//
// Gli originali restano fuori dal repository. Usa sharp, come bg-photo.mjs (arriva con @vite-pwa/assets-generator).
// I nomi dei file qui sotto vanno in coppia con `src/components/bustImage.ts`.
import { mkdirSync, statSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';

/**
 * Quale immagine per quale livello e fondo. L'abbinamento al fondo è DEDOTTO (il fumo e i fulmini bianchi spariscono
 * sul chiaro), non ancora confermato da Michael: se è sbagliato si scambiano qui i due nomi di un livello.
 * Una stringa sola: la stessa immagine sui due fondi (Base e Intermedio, deciso da Fabio il 7/12).
 * Attenzione agli spazi nei nomi, sono quelli dei file arrivati.
 */
const SOURCES = {
  base: 'BASE.png',
  intermedio: 'INTERMEDIO.png', // non `INTERMEDIO .png`, con lo spazio
  avanzato: { notte: 'AVANZATO  (1).png', marmo: 'AVANZATO .png' },
  elite: { notte: 'ELITE (1).png', marmo: 'ELITE.png' },
  titano: { notte: 'TITANO (1).png', marmo: 'TITANO.png' },
  leggenda: { notte: 'LEGGENDA .png', marmo: 'LEGGENDA.png' },
};

/**
 * Inquadratura comune: un quadrato del foglio 2048×2048 che tiene il busto (fondo del busto a 2011, corone da 204) e
 * quasi tutti gli effetti, che ai bordi sfumano comunque. Da Intermedio a Titano il busto è nello stesso punto in tutti
 * i file; due sono disegnati più in alto e si spostano in giù di tanto così (px del foglio, misurati su occhi e mento)
 * perché cambiando livello la testa resti dov'era. Lo spostamento segue il file, non il livello: scambiando i nomi in
 * SOURCES resta giusto.
 */
const CROP = { left: 84, top: 135, size: 1880 };
const SHIFT_DOWN = { 'BASE.png': 80, 'LEGGENDA .png': 45 };

const SIZES = [540, 270];
const MAX_540 = 60_000; // ticket 45: ogni file ≤ 60 KB a 540 px (in byte, per stare larghi)

const OUT = join(dirname(fileURLToPath(import.meta.url)), '..', 'public', 'avatar');
const dir = process.argv[2];
if (!dir) {
  console.error('Uso: node scripts/busts.mjs cartella-con-le-immagini');
  process.exit(1);
}
mkdirSync(OUT, { recursive: true });

/** Il busto inquadrato, a piena risoluzione: lo stesso per le due larghezze. */
async function framed(file) {
  const dy = SHIFT_DOWN[file] ?? 0;
  return sharp(join(dir, file))
    .ensureAlpha()
    .extract({ left: CROP.left, top: CROP.top - dy, width: CROP.size, height: CROP.size })
    .png()
    .toBuffer();
}

/**
 * Qualità provate in ordine, dalla migliore: la prima con cui il 540 sta nel limite vale anche per il 270. Prima scende
 * la trasparenza (alphaQuality): negli aloni e nel fumo, semitrasparenti, è lei a pesare, e lì non si nota.
 */
const STEPS = [
  { quality: 80, alphaQuality: 80 },
  { quality: 80, alphaQuality: 60 },
  { quality: 75, alphaQuality: 50 },
  { quality: 70, alphaQuality: 50 },
  { quality: 65, alphaQuality: 40 },
  { quality: 55, alphaQuality: 30 },
];

/** Scrive le due larghezze con la prima qualità che fa stare il 540 nel limite. */
async function write(file, name) {
  const img = await framed(file);
  let step = STEPS[0];
  for (step of STEPS) {
    const big = await sharp(img).resize(540, 540).webp({ ...step, effort: 6 }).toBuffer();
    if (big.length <= MAX_540) break;
  }
  for (const w of SIZES) {
    const out = join(OUT, `${name}-${w}.webp`);
    await sharp(img).resize(w, w).webp({ ...step, effort: 6 }).toFile(out);
    const kb = statSync(out).size / 1024;
    console.log(`${out}  ${kb.toFixed(1)} KB  (q ${step.quality}, alpha ${step.alphaQuality})${w === 540 && kb * 1024 > MAX_540 ? '  OLTRE 60 KB' : ''}`);
  }
}

for (const [band, src] of Object.entries(SOURCES)) {
  if (typeof src === 'string') await write(src, band);
  else for (const [ground, file] of Object.entries(src)) await write(file, `${band}-${ground}`);
}
