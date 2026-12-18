// Prepara uma foto original para entrar no repositório:
// gira pela orientação EXIF, recorta (opcional), reduz para até 1600 px de largura
// e grava JPEG qualidade 82 SEM metadados (nem GPS). Roda só na máquina de quem mantém o site.
//
// Uso: node scripts/prepare-photo.mjs <entrada> <saida.jpg> [--crop x,y,w,h]
//
// O `sharp` é dependência direta do projeto (também usado nos testes e nas imagens do Astro).
import { stat } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';

const MAX_WIDTH = 1600;
const QUALITY = 82;

/**
 * @param {string} input
 * @param {string} output
 * @param {{ x: number, y: number, w: number, h: number }} [crop] em pixels, já na orientação correta
 * @returns {Promise<{ width: number, height: number, bytes: number }>}
 */
export async function preparePhoto(input, output, crop) {
  // rotate() sem argumentos aplica a orientação EXIF; o recorte vem depois dela
  let img = sharp(input).rotate();
  if (crop) img = img.extract({ left: crop.x, top: crop.y, width: crop.w, height: crop.h });
  // sem withMetadata(): o sharp descarta EXIF, GPS e perfil
  const info = await img
    .resize({ width: MAX_WIDTH, withoutEnlargement: true })
    .jpeg({ quality: QUALITY, mozjpeg: true })
    .toFile(output);
  return { width: info.width, height: info.height, bytes: (await stat(output)).size };
}

function parseCrop(text) {
  const parts = text.split(',').map(Number);
  if (parts.length !== 4 || parts.some((n) => !Number.isInteger(n) || n < 0)) {
    throw new Error('--crop espera quatro inteiros: x,y,w,h');
  }
  const [x, y, w, h] = parts;
  if (w === 0 || h === 0) throw new Error('--crop: w e h precisam ser maiores que zero');
  return { x, y, w, h };
}

async function main(argv) {
  const args = [];
  let crop;
  for (let i = 0; i < argv.length; i++) {
    if (argv[i] === '--crop') crop = parseCrop(argv[++i] ?? '');
    else args.push(argv[i]);
  }
  if (args.length !== 2) {
    console.error('Uso: node scripts/prepare-photo.mjs <entrada> <saida.jpg> [--crop x,y,w,h]');
    process.exit(1);
  }
  const r = await preparePhoto(args[0], args[1], crop);
  console.log(`${args[1]}: ${r.width}x${r.height}, ${(r.bytes / 1024).toFixed(1)} KB`);
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  main(process.argv.slice(2)).catch((e) => {
    console.error(e.message);
    process.exit(1);
  });
}
