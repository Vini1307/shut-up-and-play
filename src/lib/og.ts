// Cartões de Open Graph (a prévia do link ao compartilhar): os dados de cada cartão e o caminho da
// imagem. O desenho está em ogRender.ts, que só roda no build.
import {
  chordNamePt,
  chordNotes,
  chordSymbol,
  getTuning,
  noteSymbol,
  ROOTS,
  type ChordQualityId,
} from '../theory';
import { chordStaticPaths } from './chordRoutes';
import { keyNamePt } from './songPage';
import { songDisplayTitle, type SongData } from './songs';
import { TECHNIQUE_IDS } from './techniques';
import { url } from './url';

export type OgCard = {
  kind: 'musica' | 'acorde' | 'tecnica' | 'geral';
  eyebrow: string;
  title: string;
  subtitle?: string;
  meta?: string[];
};

/** O "pôster de show" da música: artista em cima, título grande, tom e afinação embaixo. */
export function ogCardForSong(song: SongData): OgCard {
  const meta = [`Tom: ${keyNamePt(song.key, song.tonicOnly)}`];
  if (song.tuning !== 'padrao') meta.push(`Afinação: ${getTuning(song.tuning)!.name}`);
  return { kind: 'musica', eyebrow: song.artist, title: songDisplayTitle(song), meta };
}

export function ogCardForChord(rootSlug: string, quality: ChordQualityId): OgCard {
  const root = ROOTS.find((r) => r.slug === rootSlug);
  if (!root) throw new Error(`ogCardForChord: raiz desconhecida "${rootSlug}"`);
  return {
    kind: 'acorde',
    eyebrow: 'Acorde',
    title: `${chordNamePt(root.note, quality)} · ${chordSymbol(root.note, quality)}`,
    subtitle: chordNotes(root.note, quality).map(noteSymbol).join(' '),
  };
}

export function ogCardForTechnique(_id: string, title: string, summary: string): OgCard {
  return { kind: 'tecnica', eyebrow: 'Técnica', title, subtitle: summary };
}

export const OG_GENERAL: OgCard = {
  kind: 'geral',
  eyebrow: 'Estudo de guitarra',
  title: 'Shut Up & Play',
  subtitle: 'Trilha, acordes, afinador e metrônomo, para quem está começando.',
};

/** `/musicas/x/` → `<base>/og/musicas/x.png`. A home e o que não tem cartão próprio usam `geral`. */
export function ogPath(pagePath: string): string {
  const slug = pagePath.replace(/^\/+|\/+$/g, '');
  return url(`/og/${slug === '' ? 'geral' : slug}.png`);
}

/** Um PNG por música, acorde e técnica, mais o geral. `params.path` é o caminho sem `.png`. */
export function ogStaticPaths(songIds: string[]): { params: { path: string } }[] {
  const paths = [
    'geral',
    ...songIds.map((id) => `musicas/${id}`),
    ...chordStaticPaths().map((p) => `acordes/${p.params.raiz}/${p.params.tipo}`),
    ...TECHNIQUE_IDS.map((id) => `tecnicas/${id}`),
  ];
  return paths.map((path) => ({ params: { path } }));
}
