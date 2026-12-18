// A imagem de prévia (Open Graph, 1200×630) de cada música, acorde e técnica, mais a geral.
// Gerada no build; não entra no pré-carregamento do service worker (só serve para quem compartilha o link).
import type { APIRoute } from 'astro';
import { getCollection, getEntry } from 'astro:content';
import { chordStaticPaths } from '../../lib/chordRoutes';
import { OG_GENERAL, ogCardForChord, ogCardForSong, ogCardForTechnique, ogStaticPaths, type OgCard } from '../../lib/og';
import { renderOgPng } from '../../lib/ogRender';
import { songStaticPaths } from '../../lib/songPage';
import { TECHNIQUE_IDS } from '../../lib/techniques';

export async function getStaticPaths() {
  const songs = songStaticPaths(await getCollection('songs'));
  const cards = new Map<string, OgCard>([['geral', OG_GENERAL]]);
  for (const s of songs) cards.set(`musicas/${s.params.id}`, ogCardForSong(s.props.data));
  for (const c of chordStaticPaths()) cards.set(`acordes/${c.params.raiz}/${c.params.tipo}`, ogCardForChord(c.props.rootSlug, c.props.quality));
  for (const id of TECHNIQUE_IDS) {
    const entry = await getEntry('techniques', id);
    if (!entry) throw new Error(`Sem texto para a técnica ${id}`);
    cards.set(`tecnicas/${id}`, ogCardForTechnique(id, entry.data.title, entry.data.summary));
  }
  return ogStaticPaths(songs.map((s) => s.params.id)).map(({ params }) => ({ params, props: { card: cards.get(params.path)! } }));
}

export const GET: APIRoute = async ({ props }) =>
  new Response(new Uint8Array(await renderOgPng(props.card as OgCard)), { headers: { 'content-type': 'image/png' } });
