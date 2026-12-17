// Músicas do painel da home, montadas no build: só as verificadas, com o que a escolha do dia usa.
import type { TuningId } from '../theory';
import type { PanelSong } from './homePanel';
import { songDisplayTitle, type SongData } from './songs';

export function panelSongs(entries: readonly { id: string; data: SongData }[]): PanelSong[] {
  return entries
    .filter((s) => s.data.verified)
    .map((s) => ({
      id: s.id,
      title: songDisplayTitle(s.data),
      artist: s.data.artist,
      path: `/musicas/${s.id}/`,
      key: s.data.key,
      tuning: s.data.tuning as TuningId,
      capo: s.data.capo,
      fromPlaylist: s.data.fromPlaylist,
    }))
    .sort((a, b) => a.title.localeCompare(b.title, 'pt-BR'));
}
