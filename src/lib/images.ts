/** Imagens registradas: acha o arquivo em `src/assets/img/` e detecta metadados EXIF. */

const MARKER = [0x45, 0x78, 0x69, 0x66, 0x00, 0x00]; // "Exif\0\0"

/** Verdadeiro se os bytes têm o marcador `Exif\0\0` (segmento APP1 do JPEG, chunk do WebP/PNG). */
export function hasExif(bytes: Uint8Array): boolean {
  for (let i = 0; i + MARKER.length <= bytes.length; i++) {
    if (MARKER.every((b, j) => bytes[i + j] === b)) return true;
  }
  return false;
}

const modules = import.meta.glob<{ default: ImageMetadata }>(
  '/src/assets/img/**/*.{jpg,jpeg,png,webp}',
  { eager: true },
);

/** Metadados da imagem para o `<Image>` do Astro. `file` é relativo a `src/assets/img/`. */
export function imageAsset(file: string): ImageMetadata {
  const mod = modules[`/src/assets/img/${file}`];
  if (!mod) throw new Error(`Imagem não encontrada em src/assets/img/: ${file}`);
  return mod.default;
}
