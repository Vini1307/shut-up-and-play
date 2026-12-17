import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { parse as parseYaml } from 'yaml';
import { songSchema } from '../../../src/content/schemas';
import type { SongData } from '../../../src/lib/songs';
import {
  artistStaticPaths,
  easyNote,
  keyNamePt,
  levelHref,
  songPageDescription,
  songPageSections,
  songPageTitle,
  songReportUrl,
  songStaticPaths,
  songTuningView,
  strumChord,
  strumSound,
} from '../../../src/lib/songPage';

const SITE = 'https://vini1307.github.io';

function song(over: Record<string, unknown> = {}): SongData {
  return songSchema.parse({
    titleOriginal: 'Everlong',
    artist: 'Foo Fighters',
    genre: 'rock',
    key: 'D',
    tuning: 'padrao',
    examples: [{ conceptId: 'drop-d', section: 'riff', level: 2 }],
    ...over,
  });
}

function loadSong(id: string): SongData {
  const raw = readFileSync(join(process.cwd(), `src/content/songs/${id}.yaml`), 'utf8');
  return songSchema.parse(parseYaml(raw));
}

function gurenge(): SongData {
  return loadSong('lisa--gurenge');
}

const twoSources = [
  { title: 'A', url: 'https://a.example/x', kind: 'tab' },
  { title: 'B', url: 'https://b.example/y', kind: 'cifra' },
];

describe('songPageSections', () => {
  it('música sem nada opcional: nenhuma seção opcional', () => {
    const s = songPageSections(song());
    expect(s).toEqual({
      version: false,
      progression: false,
      easy: null,
      strum: false,
      notes: false,
      outsidePlaylist: false,
    });
  });

  it('Gurenge (com progression): acordes do trecho e versão fácil', () => {
    const s = songPageSections(gurenge());
    expect(s.progression).toBe(true);
    expect(s.easy).not.toBeNull();
    expect(s.easy!.sections.map((x) => x.section)).toEqual(['frase de abertura']);
    expect(s.easy!.sections[0]!.shapes).toHaveLength(7);
  });

  it('opcionais presentes ligam as seções', () => {
    const s = songPageSections(
      song({
        version: 'ao-vivo',
        notes: 'nota',
        fromPlaylist: false,
        strum: { pattern: 'D D U U D U', bpm: 90, source: 'Lição X' },
      }),
    );
    expect(s.version).toBe(true);
    expect(s.notes).toBe(true);
    expect(s.outsidePlaylist).toBe(true);
    expect(s.strum).toBe(true);
  });
});

describe('versão fácil e afinação', () => {
  it('afinação diferente da padrão: sem versão fácil', () => {
    const s = songPageSections(song({ tuning: 'drop-d', progression: [{ section: 'riff', chords: ['D', 'C', 'G'] }] }));
    expect(s.progression).toBe(true);
    expect(s.easy).toBeNull();
  });
});

describe('afinação abaixada por igual: formas da padrão e o tom que soa', () => {
  it('Nutshell (meio tom abaixo): chips sem afinação, soa E♭m', () => {
    expect(songTuningView(loadSong('alice-in-chains--nutshell'))).toEqual({ chipTuning: null, soundingKey: 'E♭m' });
  });
  it('Come As You Are (um tom abaixo): forma F♯m, soa Em', () => {
    expect(songTuningView(loadSong('nirvana--come-as-you-are'))).toEqual({ chipTuning: null, soundingKey: 'Em' });
  });
  it('Pride and Joy (meio tom abaixo): forma E, soa E♭', () => {
    expect(songTuningView(loadSong('stevie-ray-vaughan--pride-and-joy'))).toEqual({
      chipTuning: null,
      soundingKey: 'E♭',
    });
  });
  it('Everlong (drop D): o desenho muda, os chips seguem a afinação', () => {
    expect(songTuningView(loadSong('foo-fighters--everlong'))).toEqual({ chipTuning: 'drop-d', soundingKey: null });
  });
  it('afinação padrão: nada muda', () => {
    expect(songTuningView(gurenge())).toEqual({ chipTuning: null, soundingKey: null });
  });
  it('a descrição diz o tom que soa', () => {
    expect(songPageDescription(loadSong('alice-in-chains--nutshell'))).toContain(
      'tom de Mi menor (soa Mi♭ menor), afinação Meio tom abaixo (E♭)',
    );
    expect(songPageDescription(gurenge())).not.toContain('soa');
  });
});

describe('strumSound', () => {
  it('afinação padrão: o acorde do trecho na padrão', () => {
    expect(strumSound(gurenge())).toEqual({ chord: 'C', tuningId: 'padrao' });
  });
  it('drop D: o acorde como escrito, na afinação da música', () => {
    const s = song({ tuning: 'drop-d', progression: [{ section: 'riff', chords: ['D', 'C', 'G'] }] });
    expect(strumSound(s)).toEqual({ chord: 'D', tuningId: 'drop-d' });
  });
  it('abaixada por igual: a forma tocada na afinação da música soa como o disco', () => {
    const s = song({ key: 'Em', tuning: 'meio-tom-abaixo', progression: [{ section: 'riff', chords: ['Em7', 'D'] }] });
    expect(strumSound(s)).toEqual({ chord: 'E♭m7', tuningId: 'meio-tom-abaixo' });
    expect(strumSound(song({ key: 'F#m', tuning: 'd-padrao' }))).toEqual({ chord: 'Em', tuningId: 'd-padrao' });
  });
});

describe('strumChord', () => {
  it('primeiro acorde do trecho, ou a tônica', () => {
    expect(strumChord(gurenge())).toBe('C');
    expect(strumChord(song({ key: 'Em' }))).toBe('Em');
  });
});

describe('easyNote', () => {
  it('nomeia as simplificações e o capotraste', () => {
    const s = songPageSections(song({ progression: [{ section: 'verso', chords: ['Cmaj7', 'G'] }] }));
    expect(easyNote(s.easy!)).toMatch(/^Simplificamos Cmaj7 → C/);
    expect(easyNote(s.easy!)).toMatch(/Soa parecido, não igual\.$/);
  });
  it('só capotraste', () => {
    const s = songPageSections(song({ progression: [{ section: 'verso', chords: ['F', 'Bb', 'C'] }] }));
    expect(s.easy!.capo).toBeGreaterThan(0);
    expect(easyNote(s.easy!)).toBe('Trocamos pestana por forma aberta com capotraste. Soa parecido, não igual.');
  });
  it('Gurenge: sem versão mais fácil, o Bm continua com pestana', () => {
    const s = songPageSections(gurenge());
    expect(s.easy!.changed).toBe(false);
    expect(easyNote(s.easy!)).toBe('Não achamos versão mais fácil: o Bm continua com pestana.');
  });
  it('nomeia o acorde como a música escreve (Bb → B♭, não A♯)', () => {
    const s = songPageSections(song({ progression: [{ section: 'verso', chords: ['Dm', 'C', 'Bb', 'A'] }] }));
    expect(s.easy!.changed).toBe(false);
    expect(easyNote(s.easy!)).toBe('Não achamos versão mais fácil: o B♭ continua com pestana.');
  });
  it('várias formas com pestana: plural, sem repetir, com ♯/♭', () => {
    expect(
      easyNote({ capo: 0, shapes: ['C', 'F♯m', 'B♭', 'F♯m'], original: ['C', 'F#m', 'Bb', 'F#m'], changed: false, easyCount: 1 }),
    ).toBe('Não achamos versão mais fácil: o F♯m e o B♭ continuam com pestana.');
    expect(
      easyNote({ capo: 0, shapes: ['F', 'B♭', 'Bm'], original: ['F', 'Bb', 'Bm'], changed: false, easyCount: 0 }),
    ).toBe('Não achamos versão mais fácil: o F, o B♭ e o Bm continuam com pestana.');
  });
  it('IGNITE: só o Em7 muda; o Fmaj7 aberto fica, e o F do refrão tem pestana', () => {
    const s = songPageSections(loadSong('eir-aoi--ignite'));
    expect(easyNote(s.easy!)).toBe('Simplificamos Em7 → Em, mas o F continua com pestana. Soa parecido, não igual.');
  });
  it('FLOW Sign: capotraste, mas o Bm continua com pestana', () => {
    const s = songPageSections(loadSong('flow--sign'));
    expect(s.easy!.capo).toBe(7);
    expect(easyNote(s.easy!)).toBe(
      'Trocamos pestana por forma aberta com capotraste, mas o Bm continua com pestana. Soa parecido, não igual.',
    );
  });
  it('várias formas ainda com pestana: plural', () => {
    expect(
      easyNote({ capo: 1, shapes: ['F', 'A', 'Bm'], original: ['F#', 'Bb', 'Cm'], changed: true, easyCount: 1 }),
    ).toBe('Trocamos pestana por forma aberta com capotraste, mas o F e o Bm continuam com pestana. Soa parecido, não igual.');
  });
  it('nada a simplificar', () => {
    const s = songPageSections(song({ progression: [{ section: 'verso', chords: ['G', 'C', 'D'] }] }));
    expect(s.easy!.changed).toBe(false);
    expect(easyNote(s.easy!)).toBe('Os acordes deste trecho já são os mais fáceis.');
  });
});

describe('songReportUrl', () => {
  it('usa o modelo de música e a URL absoluta da página', () => {
    const href = songReportUrl('lisa--gurenge', gurenge(), SITE);
    expect(href).toContain('template=corrigir-musica.yml');
    expect(new URL(href).searchParams.get('pagina')).toBe(
      'https://vini1307.github.io/shut-up-and-play/musicas/lisa--gurenge/',
    );
    expect(new URL(href).searchParams.get('title')).toBe('[Música] 紅蓮華 - Gurenge – LiSA');
  });
});

describe('songStaticPaths', () => {
  it('só músicas verificadas', () => {
    const entries = [
      { id: 'a--ok', data: song({ verified: true, sources: twoSources }) },
      { id: 'b--rascunho', data: song({ verified: false }) },
    ];
    expect(songStaticPaths(entries).map((p) => p.params.id)).toEqual(['a--ok']);
  });
});

describe('artistStaticPaths', () => {
  it('um por artista com música verificada, músicas ordenadas', () => {
    const entries = [
      { id: 'lisa--b', data: song({ artist: 'LiSA', titleOriginal: 'B', verified: true, sources: twoSources }) },
      { id: 'lisa--a', data: song({ artist: 'LiSA', titleOriginal: 'A', verified: true, sources: twoSources }) },
      { id: 'x--draft', data: song({ artist: 'X', verified: false }) },
    ];
    const paths = artistStaticPaths(entries);
    expect(paths.map((p) => p.params.slug)).toEqual(['lisa']);
    expect(paths[0]!.props.artist).toBe('LiSA');
    expect(paths[0]!.props.songs.map((s) => s.id)).toEqual(['lisa--a', 'lisa--b']);
  });
});

describe('textos', () => {
  it('nome do tom em português', () => {
    expect(keyNamePt('Em')).toBe('Mi menor');
    expect(keyNamePt('Bb')).toBe('Si♭ maior');
    expect(keyNamePt('E', true)).toBe('Mi');
  });

  it('Misirlou e Purple Haze: a ficha diz só a tônica, porque a música não é maior nem menor', () => {
    for (const id of ['dick-dale--misirlou', 'jimi-hendrix--purple-haze']) {
      const description = songPageDescription(loadSong(id));
      expect(description, id).toContain('tom de Mi, afinação Padrão');
      expect(description, id).not.toContain('Mi maior');
    }
    expect(songPageDescription(loadSong('ac-dc--back-in-black'))).toContain('tom de Mi maior');
    expect(keyNamePt('F#m')).toBe('Fá♯ menor');
  });
  it('título e descrição para SEO', () => {
    expect(songPageTitle(gurenge())).toBe('紅蓮華 - Gurenge – LiSA: tom, afinação e acordes | Shut Up & Play');
    const d = songPageDescription(gurenge());
    expect(d).toContain('Mi menor');
    expect(d).toContain('Padrão');
  });
  it('nível com página vira link; sem página, null', () => {
    expect(levelHref(0, new Set([0]))).toBe('/shut-up-and-play/trilha/0/');
    expect(levelHref(3, new Set([0]))).toBeNull();
  });
});
