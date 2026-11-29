// Icone dell'app (29 novembre 2026): la K d'oro con la verticale, da src/assets/icona-kalos.png (1024 px, quadrato
// pieno: fondo scuro fino ai bordi). Prima nascevano da public/icon.svg con @vite-pwa/assets-generator.
//
//   npm run generate-pwa-assets
//
// - pwa-64/192/512 ("any"): angoli arrotondati e trasparenti, come un'icona d'app vista sul desktop o nel browser;
// - maskable-512: quadrato pieno, la forma la decide Android. La K sta già dentro il cerchio sicuro (40% del lato);
// - apple-touch-180: quadrato pieno e opaco, gli angoli li arrotonda iOS;
// - favicon.ico: 16, 32 e 48 px arrotondati, come PNG dentro l'ICO (lo leggono tutti i browser di oggi).
import { writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';

const root = fileURLToPath(new URL('..', import.meta.url));
const source = root + 'src/assets/icona-kalos.png';
const out = (name) => root + 'public/' + name;

/** Raggio degli angoli: lo stesso rapporto del riquadro dell'immagine originale. */
const RADIUS = 0.225;

const square = (size) => sharp(source).resize(size, size, { kernel: 'lanczos3' });

async function rounded(size) {
  const r = Math.round(size * RADIUS);
  const mask = Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}"><rect width="${size}" height="${size}" rx="${r}" ry="${r}"/></svg>`);
  return square(size).ensureAlpha().composite([{ input: mask, blend: 'dest-in' }]).png({ compressionLevel: 9 }).toBuffer();
}

for (const size of [64, 192, 512]) writeFileSync(out(`pwa-${size}x${size}.png`), await rounded(size));
await square(512).png({ compressionLevel: 9 }).toFile(out('maskable-icon-512x512.png'));
await square(180).flatten({ background: '#1c1c1c' }).png({ compressionLevel: 9 }).toFile(out('apple-touch-icon-180x180.png'));

// ICO: intestazione, una voce di 16 byte per immagine, poi le immagini PNG una dopo l'altra
const pngs = await Promise.all([16, 32, 48].map(async (size) => ({ size, data: await rounded(size) })));
const head = Buffer.alloc(6 + 16 * pngs.length);
head.writeUInt16LE(0, 0);
head.writeUInt16LE(1, 2);
head.writeUInt16LE(pngs.length, 4);
let offset = head.length;
pngs.forEach(({ size, data }, i) => {
  const e = 6 + 16 * i;
  head.writeUInt8(size, e);
  head.writeUInt8(size, e + 1);
  head.writeUInt8(0, e + 2);
  head.writeUInt8(0, e + 3);
  head.writeUInt16LE(1, e + 4);
  head.writeUInt16LE(32, e + 6);
  head.writeUInt32LE(data.length, e + 8);
  head.writeUInt32LE(offset, e + 12);
  offset += data.length;
});
writeFileSync(out('favicon.ico'), Buffer.concat([head, ...pngs.map((p) => p.data)]));

console.log('icone: pwa-64/192/512, maskable-512, apple-touch-180, favicon.ico');
