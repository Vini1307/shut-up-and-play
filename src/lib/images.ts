/** Imagens registradas: acha o arquivo em `src/assets/img/` e detecta metadados EXIF. */

const MARKER = [0x45, 0x78, 0x69, 0x66, 0x00, 0x00]; // "Exif\0\0"

/** Extensões aceitas em `src/assets/img/`, só em minúsculas. SVG fica fora de `imageAsset` (é desenho, não passa pelo `<Picture>`). */
export const IMAGE_EXTENSIONS = ['jpg', 'jpeg', 'png', 'webp', 'svg'] as const;

/** Caminhos cuja extensão não está em `IMAGE_EXTENSIONS` (maiúsculas contam como erro). Ignora arquivos que começam com ponto. */
export function badImageExtensions(files: string[]): string[] {
  return files.filter((f) => {
    const name = f.split('/').pop() ?? f;
    if (name.startsWith('.')) return false;
    const ext = name.includes('.') ? name.slice(name.lastIndexOf('.') + 1) : '';
    return !(IMAGE_EXTENSIONS as readonly string[]).includes(ext);
  });
}

/** Verdadeiro se os bytes contêm o marcador `Exif\0\0`. É confiável para o segmento APP1 de JPEG; não analisa PNG nem WebP. */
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
