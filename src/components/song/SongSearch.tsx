import { useEffect, useId, useMemo, useState } from 'react';
import { searchSongs, type SearchEntry } from '../../lib/songSearch';
import { songPath } from '../../lib/songPage';
import { SUGGEST_SONG_URL } from '../../lib/songs';
import styles from './SongSearch.module.css';

export interface SongSearchMeta {
  difficulty: number;
  tuningName: string;
}

interface Props {
  index: SearchEntry[];
  meta: Record<string, SongSearchMeta>;
}

const JAPANESE = /[぀-ヿ㐀-鿿]/;

/** Título com `lang="ja"` só na parte original, e só quando ela tem kana ou kanji. */
function SongTitle({ title }: { title: string }) {
  if (!JAPANESE.test(title)) return <>{title}</>;
  const cut = title.indexOf(' - ');
  if (cut < 0) return <span lang="ja">{title}</span>;
  return (
    <>
      <span lang="ja">{title.slice(0, cut)}</span>
      {title.slice(cut)}
    </>
  );
}

function readUrl(genres: string[], tunings: string[]) {
  const p = new URLSearchParams(location.search);
  const genre = p.get('genero') ?? '';
  const tuning = p.get('afinacao') ?? '';
  return {
    q: p.get('q') ?? '',
    genre: genres.includes(genre) ? genre : '',
    tuning: tunings.includes(tuning) ? tuning : '',
  };
}

export function SongSearch({ index, meta }: Props) {
  const [mounted, setMounted] = useState(false);
  const [q, setQ] = useState('');
  const [genre, setGenre] = useState('');
  const [tuning, setTuning] = useState('');
  const ids = { q: useId(), genre: useId(), tuning: useId() };

  const genres = useMemo(() => [...new Set(index.map((e) => e.genre))].sort(), [index]);
  const tunings = useMemo(
    () =>
      [...new Map(index.map((e) => [e.tuning, meta[e.id]?.tuningName ?? e.tuning])).entries()].sort((a, b) =>
        a[1].localeCompare(b[1], 'pt-BR'),
      ),
    [index, meta],
  );

  // Só no cliente: lê a URL (valores desconhecidos caem fora) e esconde a lista estática.
  useEffect(() => {
    const init = readUrl(
      genres,
      tunings.map(([id]) => id),
    );
    setQ(init.q);
    setGenre(init.genre);
    setTuning(init.tuning);
    setMounted(true);
    const staticList = document.querySelector<HTMLElement>('[data-song-static]');
    if (staticList) staticList.hidden = true;
  }, [genres, tunings]);

  // URL na forma canônica: só os parâmetros preenchidos.
  useEffect(() => {
    if (!mounted) return;
    const p = new URLSearchParams();
    if (q) p.set('q', q);
    if (genre) p.set('genero', genre);
    if (tuning) p.set('afinacao', tuning);
    const qs = p.toString();
    history.replaceState(history.state, '', `${location.pathname}${qs ? `?${qs}` : ''}${location.hash}`);
  }, [mounted, q, genre, tuning]);

  const results = useMemo(
    () => searchSongs(index, q, { genre, tuning }),
    [index, q, genre, tuning],
  );

  return (
    <div className={styles.tool}>
      <div className={styles.field}>
        <label htmlFor={ids.q} className={styles.label}>
          Buscar música ou artista
        </label>
        <input
          id={ids.q}
          type="search"
          className={styles.input}
          value={q}
          autoComplete="off"
          onChange={(e) => setQ(e.target.value)}
        />
      </div>
      <div className={styles.row}>
        <div className={styles.field}>
          <label htmlFor={ids.genre} className={styles.label}>
            Gênero
          </label>
          <select id={ids.genre} className={styles.input} value={genre} onChange={(e) => setGenre(e.target.value)}>
            <option value="">Todos</option>
            {genres.map((g) => (
              <option key={g} value={g}>
                {g}
              </option>
            ))}
          </select>
        </div>
        <div className={styles.field}>
          <label htmlFor={ids.tuning} className={styles.label}>
            Afinação
          </label>
          <select
            id={ids.tuning}
            className={styles.input}
            value={tuning}
            onChange={(e) => setTuning(e.target.value)}
          >
            <option value="">Todas</option>
            {tunings.map(([id, name]) => (
              <option key={id} value={id}>
                {name}
              </option>
            ))}
          </select>
        </div>
      </div>

      {mounted && (
        <>
          <p className={styles.count} aria-live="polite">
            {results.length} {results.length === 1 ? 'música' : 'músicas'}
          </p>
          {results.length === 0 ? (
            <p className={styles.empty}>
              Nenhuma música encontrada.{' '}
              <a href={SUGGEST_SONG_URL} target="_blank" rel="noopener">
                Sugira uma no GitHub.
              </a>
            </p>
          ) : (
            <ul className={styles.list}>
              {results.map((e) => (
                <li key={e.id}>
                  <a className={styles.item} href={songPath(e.id)}>
                    <span className={styles.title}>
                      <SongTitle title={e.title} />
                    </span>
                    <span className={styles.meta}>
                      {e.artist} · {meta[e.id]?.tuningName ?? e.tuning} · dificuldade {meta[e.id]?.difficulty ?? '?'} de 5
                    </span>
                  </a>
                </li>
              ))}
            </ul>
          )}
        </>
      )}
    </div>
  );
}
