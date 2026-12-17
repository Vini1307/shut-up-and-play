import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { playSteps } from '../../../src/audio/engine';
import { RiffTool } from '../../../src/components/riff/RiffTool';
import { RIFF_LEVELS, RIFF_SCALES, generateRiff, type Riff, type RiffScale } from '../../../src/riff/generate';
import { DEFAULT_RIFF, readRiffParams, riffSearch } from '../../../src/riff/params';
import { $settings, DEFAULT_SETTINGS } from '../../../src/stores/settings';
import { layoutTab, parseTab, tabToText } from '../../../src/tab';
import { ROOTS, getScaleType, getTuning, midiToNote, notePt, noteSymbol, scaleNotes, scaleTonic, toPitchClass } from '../../../src/theory';

vi.mock('../../../src/audio/engine', () => ({
  playSteps: vi.fn(async () => ({ ok: true })),
  preloadAudio: vi.fn(async () => {}),
  preloadSamples: vi.fn(async () => {}),
}));

const PATH = '/shut-up-and-play/gerador-de-riff/';
const BASE = '/shut-up-and-play';
const DEFAULT_SEARCH = riffSearch(DEFAULT_RIFF);

function renderAt(search = '') {
  history.replaceState(null, '', PATH + search);
  return render(<RiffTool />);
}
const button = (name: string | RegExp) => screen.getByRole('button', { name });
const click = (name: string | RegExp) => act(async () => void fireEvent.click(button(name)));
const title = () => screen.getByRole('heading', { level: 3, name: /^Riff em/ }).textContent;
const section = (name: string) => screen.getByRole('region', { name });
/** A tab na tela, sem espaços no fim das linhas. */
function shownTab(): string {
  const cols = [...screen.getByRole('region', { name: /^Tab: / }).firstElementChild!.children];
  return [...cols[0]!.children]
    .map((_, i) => cols.map((c) => c.children[i]!.textContent).join('').trimEnd())
    .join('\n');
}
/** A tab que o gerador dá para uma busca. */
function expectedTab(search: string): string {
  const { options } = readRiffParams(search, 'padrao');
  const tuning = getTuning(options.tuning)!;
  return tabToText(layoutTab(parseTab(generateRiff(options).src, tuning.strings.length), tuning));
}

beforeEach(() => {
  $settings.set({ ...DEFAULT_SETTINGS });
  vi.mocked(playSteps).mockClear();
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe('RiffTool', () => {
  it('sem query: o riff padrão, com a URL completa', () => {
    renderAt();
    expect(title()).toBe('Riff em Mi pentatônica menor');
    expect(shownTab()).toBe(expectedTab(DEFAULT_SEARCH));
    expect(location.search).toBe(DEFAULT_SEARCH);
  });

  it('link compartilhado: as mesmas opções e o mesmo riff, seja qual for a afinação salva', () => {
    $settings.set({ ...DEFAULT_SETTINGS, tuning: 'drop-d' });
    const search = '?tom=la&escala=blues&afinacao=padrao&nivel=medio&compassos=1&bpm=120&riff=77';
    renderAt(search);
    expect(title()).toBe('Riff em Lá blues');
    expect(shownTab()).toBe(expectedTab(search));
    expect(location.search).toBe(search);
    expect(button('Tônica A (Lá)').getAttribute('aria-pressed')).toBe('true');
    expect(button('Médio').getAttribute('aria-pressed')).toBe('true');
    expect(button('1 compasso').getAttribute('aria-pressed')).toBe('true');
    expect((screen.getByLabelText('BPM') as HTMLInputElement).value).toBe('120');
  });

  it('"Outro riff": a tab muda, a URL acompanha e o foco fica no botão', async () => {
    renderAt();
    const seen = new Set([shownTab()]);
    button('Outro riff').focus();
    for (let i = 0; i < 5; i++) {
      const before = shownTab();
      await click('Outro riff');
      expect(shownTab()).not.toBe(before);
      expect(shownTab()).toBe(expectedTab(location.search));
      seen.add(shownTab());
    }
    expect(seen.size).toBeGreaterThan(2);
    expect(document.activeElement).toBe(button('Outro riff'));
  });

  it('o leitor de tela ouve o riff novo, mas não o da chegada', async () => {
    renderAt();
    const status = screen.getByTestId('aviso');
    expect(status.getAttribute('role')).toBe('status');
    expect(status.textContent).toBe('');
    await click('Outro riff');
    const { options } = readRiffParams(location.search, 'padrao');
    expect(status.textContent).toContain(`Riff ${options.seed}`);
    for (const n of generateRiff(options).notes) expect(status.textContent).toContain(n);
  });

  it('trocar cada opção muda a URL e só aquele parâmetro', async () => {
    renderAt();
    const param = (k: string) => new URLSearchParams(location.search).get(k);
    await click('Tônica G (Sol)');
    expect(param('tom')).toBe('sol');
    fireEvent.change(screen.getByLabelText('Escala'), { target: { value: 'menor' } });
    expect(param('escala')).toBe('menor');
    expect(title()).toBe('Riff em Sol menor natural');
    expect(screen.getByText('Colcheias (2 notas por tempo) em 2 cordas, sem pausa.')).toBeTruthy();
    await click('Difícil');
    expect(param('nivel')).toBe('dificil');
    expect(screen.getByText(/até 3 cordas/)).toBeTruthy();
    await click('1 compasso');
    expect(param('compassos')).toBe('1');
    await click('Aumentar 5 BPM');
    expect(param('bpm')).toBe('95');
    fireEvent.change(screen.getByLabelText('Afinação'), { target: { value: 'drop-c' } });
    expect(param('afinacao')).toBe('drop-c');
    expect(param('riff')).toBe('1');
    expect(shownTab()).toBe(expectedTab(location.search));
    // a afinação do riff não mexe na salva
    expect($settings.get().tuning).toBe('padrao');
  });

  it('BPM: aceita só de 50 a 180, e o que não vale some ao sair do campo', () => {
    renderAt(riffSearch({ ...DEFAULT_RIFF, bpm: 178 }));
    const input = screen.getByLabelText('BPM') as HTMLInputElement;
    const bpm = () => new URLSearchParams(location.search).get('bpm');
    fireEvent.click(button('Aumentar 5 BPM'));
    expect(bpm()).toBe('180');
    for (const bad of ['', '7', '999', '60.5']) {
      fireEvent.change(input, { target: { value: bad } });
      expect(bpm()).toBe('180');
    }
    fireEvent.blur(input);
    expect(input.value).toBe('180');
    fireEvent.change(input, { target: { value: '60' } });
    expect(bpm()).toBe('60');
  });

  it('toca na velocidade do riff; trocar uma opção e "Outro riff" param o som', async () => {
    renderAt(riffSearch({ ...DEFAULT_RIFF, bpm: 100, level: 'dificil' }));
    await click(/^Repetir/);
    const last = () => vi.mocked(playSteps).mock.calls.at(-1)![1];
    expect(last()).toMatchObject({ stepMs: 150, loop: true, muteRests: true });
    await click('Outro riff');
    expect(last().signal!.aborted).toBe(true);
    await click(/^Repetir/);
    await click('Diminuir 5 BPM');
    expect(last().signal!.aborted).toBe(true);
    await click(/^Ouvir/);
    expect(last().signal!.aborted).toBe(false);
    await click('Fácil');
    expect(last().signal!.aborted).toBe(true);
  });

  it('copiar o link: avisa quando deu e quando não deu', async () => {
    const writeText = vi.fn(async (_: string) => {});
    vi.stubGlobal('navigator', { clipboard: { writeText }, userAgent: '' });
    renderAt();
    await click('Copiar link');
    expect(writeText).toHaveBeenCalledWith(`${location.origin}${PATH}${DEFAULT_SEARCH}`);
    expect(screen.getByText('Link copiado')).toBeTruthy();
    writeText.mockRejectedValueOnce(new Error('negado'));
    await click('Copiar link');
    expect(screen.getByText(/Não deu para copiar/)).toBeTruthy();
  });

  it('metrônomo no BPM do riff e na mesma subdivisão', async () => {
    renderAt(riffSearch({ ...DEFAULT_RIFF, bpm: 110 }));
    const href = () => screen.getByRole('link', { name: /metrônomo/i }).getAttribute('href');
    expect(href()).toBe(`${BASE}/metronomo/?bpm=110&sub=2`);
    await click('Difícil');
    expect(href()).toBe(`${BASE}/metronomo/?bpm=110&sub=4`);
  });

  it('afinação diferente da salva: diz qual é qual e leva à página dela', () => {
    $settings.set({ ...DEFAULT_SETTINGS, tuning: 'drop-d' });
    renderAt();
    // sem `afinacao` na URL, vale a salva
    expect(location.search).toContain('afinacao=drop-d');
    expect(screen.queryByTestId('outra-afinacao')).toBeNull();
    fireEvent.change(screen.getByLabelText('Afinação'), { target: { value: 'drop-c' } });
    const notice = screen.getByTestId('outra-afinacao');
    expect(notice.textContent).toContain('Drop C');
    expect(notice.textContent).toContain('Drop D');
    expect(within(notice).getByRole('link').getAttribute('href')).toBe(`${BASE}/afinacoes/drop-c/`);
  });
});

describe('RiffTool: "Por que funciona" só diz o que está no riff', () => {
  const at = (o: Partial<typeof DEFAULT_RIFF>) => {
    const options = { ...DEFAULT_RIFF, ...o };
    cleanup();
    renderAt(riffSearch(options));
    return { riff: generateRiff(options), why: section('Por que funciona') };
  };
  /** Uma semente com o que o teste precisa: as regras do gerador podem mudar o riff de cada uma. */
  const seedWith = (scale: RiffScale, ok: (r: Riff) => boolean) => {
    for (let seed = 1; seed < 500; seed++) if (ok(generateRiff({ ...DEFAULT_RIFF, scale, seed }))) return seed;
    throw new Error('nenhuma semente serve');
  };
  const root = (slug: string) => ROOTS.find((r) => r.slug === slug)!.note;

  it('acordes e notas do riff, com links para o acorde, o power chord e a escala', () => {
    const { riff, why } = at({ scale: 'blues', seed: seedWith('blues', (r) => r.chords.length > 1 && r.src.includes('{pm')) });
    const links = Object.fromEntries(within(why).getAllByRole('link').map((a) => [a.textContent, a.getAttribute('href')]));
    expect(links).toMatchObject({
      E5: `${BASE}/acordes/mi/5/?afinacao=padrao`,
      'power chord': `${BASE}/conceitos/power-chord/`,
      'palm mute': `${BASE}/tecnicas/palm-mute/`,
      'Mi blues': `${BASE}/escalas/mi/blues/?afinacao=padrao`,
    });
    expect(Object.keys(links)).toEqual(expect.arrayContaining(riff.chords));
    expect(why.textContent).toContain(`${riff.notes.slice(0, -1).join(', ')} e ${riff.notes.at(-1)}`);
  });

  it('grafia da escala no título, nos botões, nos acordes e nos links', () => {
    const { riff, why } = at({ tonic: root('mi-bemol'), scale: 'frigio' });
    expect(title()).toBe('Riff em Ré♯ frígio');
    expect(button('Tônica D♯ (Ré♯)').getAttribute('aria-pressed')).toBe('true');
    expect(riff.chords[0]).toBe('D♯5');
    expect(within(why).getByRole('link', { name: 'D♯5' }).getAttribute('href')).toContain('/acordes/mi-bemol/5/');
    expect(within(why).getByRole('link', { name: 'Ré♯ frígio' }).getAttribute('href')).toContain('/escalas/mi-bemol/frigio/');
  });

  it('a blue note e a nota característica só são prometidas quando estão na tab', () => {
    const colors = { blues: '♭5', frigio: '♭2', 'frigio-dominante': '3' } as const;
    for (const [scale, degree] of Object.entries(colors) as [keyof typeof colors, string][])
      for (const tuning of ['padrao', 'drop-d', 'open-g'] as const)
        for (const tonic of ROOTS.map((r) => r.note)) {
          const { riff, why } = at({ scale, tuning, tonic });
          const color = noteSymbol(scaleNotes(scaleTonic(tonic, scale), scale)[getScaleType(scale).degrees.indexOf(degree)]!);
          const has = riff.notes.includes(color);
          const text = why.textContent!;
          const where = `${scale} ${tuning} ${color}`;
          if (scale === 'blues') {
            expect(text.includes(`${color} é a blue note`), where).toBe(has);
            expect(text.includes(`${color} não coube`), where).toBe(!has);
          } else expect(text.includes(`${color} (${degree}) é a nota característica`), where).toBe(has);
          if (scale !== 'blues') expect(text.includes(`A nota característica, ${color} (${degree}), não coube`), where).toBe(!has);
        }
  });

  it('em todas as escalas, níveis e tamanhos, o texto bate com a tab', () => {
    for (const scale of RIFF_SCALES)
      for (const level of RIFF_LEVELS)
        for (const bars of [1, 2] as const)
          for (const seed of [1, 2, 3]) {
            const { riff, why } = at({ scale, level, bars, seed });
            const text = why.textContent!;
            const where = `${scale} ${level} ${bars} ${seed}`;
            for (const c of riff.chords) expect(text, where).toContain(c);
            expect(/palm mute/.test(text), where).toBe(riff.src.includes('{pm'));
            expect(/compasso 2/.test(text), where).toBe(bars === 2);
            expect(/coluna vazia/.test(section('Como treinar').textContent!), where).toBe(/\br\b/.test(riff.src));
            const last = text.match(/Termina em (\S+),/)![1]!;
            expect(riff.notes, where).toContain(last);
            expect(text, where).not.toMatch(/undefined|NaN|soa como/);
          }
  });

  it('a nota do fim é a última da tab', () => {
    const { riff, why } = at({});
    const [fret, string] = riff.src.split(' ').at(-1)!.replace(/\{.*/, '').split('.').map(Number);
    const open = { 4: 2, 5: 9, 6: 4 }[string!]!;
    const names = ['C', 'C♯', 'D', 'D♯', 'E', 'F', 'F♯', 'G', 'G♯', 'A', 'A♯', 'B'];
    expect(why.textContent).toContain(`Termina em ${names[(open + fret!) % 12]},`);
  });

  it('afinação e nível do riff valem nos links, na dica e no metrônomo', () => {
    const { riff, why } = at({ tuning: 'drop-c', level: 'dificil' });
    const href = (name: string) => within(why).getByRole('link', { name }).getAttribute('href');
    for (const c of riff.chords) expect(href(c)).toMatch(/\/5\/\?afinacao=drop-c$/);
    expect(href('Mi pentatônica menor')).toBe(`${BASE}/escalas/mi/pentatonica-menor/?afinacao=drop-c`);
    expect(screen.getByText('Semicolcheias (4 por tempo), em até 3 cordas.')).toBeTruthy();
    expect(section('Como treinar').textContent).toContain('quatro colunas da tab por tempo');
    at({ level: 'medio' });
    expect(screen.getByText('Colcheias (2 por tempo) e pausas, em até 3 cordas.')).toBeTruthy();
    expect(section('Como treinar').textContent).toContain('duas colunas da tab por tempo');
  });

  it('o aviso de grafia só fala de nota que a tab em texto escreve', () => {
    let shown = 0;
    let onlyInChord = 0;
    for (const scale of ['blues', 'frigio-dominante'] as const)
      for (const tonic of ROOTS.map((r) => r.note))
        for (const seed of [1, 2]) {
          const { riff } = at({ scale, tonic, seed });
          const written = [...document.querySelectorAll('details li')].map((li) => li.textContent!).join('\n');
          const pairs = [...(screen.queryByTestId('outra-grafia')?.textContent ?? '').matchAll(/(\S+) como ([^\s:,]+)/g)];
          for (const [, , other] of pairs) expect(written, `${scale} ${seed}`).toContain(`(${other})`);
          shown += pairs.length;
          const spelled = scaleNotes(scaleTonic(tonic, scale), scale).filter((n) => riff.notes.includes(noteSymbol(n)));
          const missing = spelled.filter((n) => {
            const other = notePt(midiToNote(toPitchClass(n), 'sharp').note);
            return other !== notePt(n) && !written.includes(`(${other})`);
          });
          onlyInChord += missing.length;
        }
    expect(shown).toBeGreaterThan(0);
    expect(onlyInChord).toBeGreaterThan(0); // senão o teste não veria o aviso à toa
  });

  it('avisa quando a tab em texto escreve a nota com outro nome', () => {
    at({ scale: 'blues', seed: seedWith('blues', (r) => r.notes.includes('B♭') && /(^| )1\.5( |\{|$)/.test(r.src)) });
    expect(screen.getByTestId('outra-grafia').textContent).toContain('Si♭');
    expect(screen.getByTestId('outra-grafia').textContent).toContain('Lá♯');
    at({}); // Mi pentatônica menor não tem ♯ nem ♭
    expect(screen.queryByTestId('outra-grafia')).toBeNull();
  });
});
