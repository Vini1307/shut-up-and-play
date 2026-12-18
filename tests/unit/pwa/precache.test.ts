import { describe, expect, it } from 'vitest';
import { assetNames, collectPrecache, isMaestro, precacheVersion } from '../../../src/pwa/precache';

const BASE = '/shut-up-and-play/';
const a = (name: string) => `${BASE}_astro/${name}`;

/** Um dist/ pequeno: a chave é o caminho do arquivo. */
const DIST: Record<string, string> = {
  'index.html': `<link rel="stylesheet" href="${a('Base.AAAAAAAA.css')}"><astro-island component-url="${a('Home.-3hfGCmd.js')}" renderer-url="${a('client.BBBBBBBB.js')}">`,
  'offline/index.html': `<link rel="stylesheet" href="${a('Base.AAAAAAAA.css')}">`,
  'acordes/index.html': `<a href="${BASE}acordes/la/menor/">Am</a>`,
  'acordes/la/menor/index.html': `<p>`,
  'afinacoes/index.html': `<p>`,
  'afinador/index.html': `<astro-island component-url="${a('Tuner.CCCCCCCC.js')}">`,
  'metronomo/index.html': `<p>`,
  'treino/index.html': `<p>`,
  'diario/index.html': `<p>`,
  'gerador-de-riff/index.html': `<p>`,
  'trilha/index.html': `<a href="${BASE}trilha/0/">0</a><a href="${BASE}trilha/1/">1</a>`,
  'trilha/0/index.html': `<a href="${BASE}conceitos/acorde/">x</a><a href="${BASE}musicas/x--y/">m</a>`,
  'trilha/1/index.html': `<a href="${BASE}conceitos/acorde/">x</a><a href="${BASE}conceitos/power-chord/">y</a>`,
  'conceitos/acorde/index.html': `<astro-island component-url="${a('Tab.DDDDDDDD.js')}">`,
  'conceitos/power-chord/index.html': `<p>`,
  'conceitos/solto/index.html': `<p>`,
  'musicas/x--y/index.html': `<astro-island component-url="${a('So.EEEEEEEE.js')}">`,
  '_astro/Base.AAAAAAAA.css': `@font-face{src:url(${a('plex-latin-400-normal.FFFFFFFF.woff2')}) format("woff2"),url(${a('plex-latin-400-normal.GGGGGGGG.woff')})}`,
  '_astro/plex-latin-400-normal.FFFFFFFF.woff2': '',
  '_astro/plex-latin-400-normal.GGGGGGGG.woff': '',
  '_astro/Home.-3hfGCmd.js': 'import{t}from"./engine.HHHHHHHH.js"',
  '_astro/client.BBBBBBBB.js': '',
  '_astro/Tuner.CCCCCCCC.js': 'import"./engine.HHHHHHHH.js"',
  '_astro/engine.HHHHHHHH.js': 'import(`./esm.IIIIIIII.js`);const d=["_astro/runtime._KtIMeE0.js"];url("samples/violao/")',
  '_astro/esm.IIIIIIII.js': '',
  '_astro/runtime._KtIMeE0.js': '',
  '_astro/Tab.DDDDDDDD.js': `import(\`./vision_bundle.JJJJJJJJ.js\`);"${a('vision_wasm_internal.KKKKKKKK.js')}";"${a('vision_wasm_internal.LLLLLLLL.wasm')}";"${a('hand_landmarker.MMMMMMMM.task')}"`,
  '_astro/vision_bundle.JJJJJJJJ.js': '',
  '_astro/vision_wasm_internal.KKKKKKKK.js': '',
  '_astro/So.EEEEEEEE.js': '',
  'samples/violao/D2.mp3': '',
  'samples/violao/Gs2.mp3': '',
  'samples/outro/D2.mp3': '',
};
const dist = (files = DIST) => ({
  base: BASE,
  read: (path: string) => {
    const text = files[path];
    if (text === undefined) throw new Error(`não existe: ${path}`);
    return text;
  },
  list: (dir: string) => Object.keys(files).filter((f) => f.startsWith(dir)),
});

describe('assetNames', () => {
  it('acha os nomes com hash em HTML, CSS e JS, sem repetir', () => {
    expect(assetNames(`${a('x.AAAAAAAA.js')} "./x.AAAAAAAA.js" url(${a('_id_.D20BXhWB.css')})`)).toEqual([
      'x.AAAAAAAA.js',
      '_id_.D20BXhWB.css',
    ]);
  });
  it('ignora o que não tem hash, outros tipos e o Maestro', () => {
    expect(assetNames('a.js b.prototype.json x.AAAAAAAA.woff x.AAAAAAAA.wasm vision_bundle.AAAAAAAA.js')).toEqual([]);
  });
  it('isMaestro', () => {
    for (const n of ['vision_wasm_internal.A.wasm', 'vision_bundle.A.js', 'hand_landmarker.A.task']) expect(isMaestro(n)).toBe(true);
    expect(isMaestro('HarmonyTool.A.js')).toBe(false);
  });
});

describe('collectPrecache', () => {
  const files = collectPrecache(dist());
  it('páginas pedidas, os níveis e só os conceitos que eles citam', () => {
    expect(files.filter((f) => !/\.\w+$/.test(f)).sort()).toEqual(
      ['', 'offline/', 'acordes/', 'afinacoes/', 'afinador/', 'metronomo/', 'treino/', 'diario/', 'gerador-de-riff/', 'trilha/', 'trilha/0/', 'trilha/1/', 'conceitos/acorde/', 'conceitos/power-chord/'].sort(),
    );
  });
  it('JS transitivo, inclusive import() dinâmico e o que ele lista', () => {
    for (const n of ['Home.-3hfGCmd.js', 'engine.HHHHHHHH.js', 'esm.IIIIIIII.js', 'runtime._KtIMeE0.js']) expect(files).toContain(`_astro/${n}`);
  });
  it('fonte woff2 do CSS, sem a woff', () => {
    expect(files).toContain('_astro/plex-latin-400-normal.FFFFFFFF.woff2');
    expect(files.join()).not.toMatch(/\.woff(,|$)/);
  });
  it('só a pasta de samples que o JS usa', () => {
    expect(files).toContain('samples/violao/Gs2.mp3');
    expect(files).not.toContain('samples/outro/D2.mp3');
  });
  it('a imagem de Open Graph, citada nas metas das páginas, fica de fora', () => {
    const og = `<meta property="og:image" content="https://x.github.io${BASE}og/geral.png">`;
    const withOg = { ...DIST, 'index.html': DIST['index.html'] + og, 'offline/index.html': DIST['offline/index.html'] + og, 'og/geral.png': '' };
    expect(collectPrecache(dist(withOg)).join()).not.toMatch(/og\/|\.png/);
  });
  it('nada do Maestro nem de páginas fora da lista', () => {
    expect(files.join()).not.toMatch(/vision|hand_landmarker|So\.E|musicas/);
  });
  it('sem repetir e sempre na mesma ordem', () => {
    expect(new Set(files).size).toBe(files.length);
    expect(files).toEqual([...files].sort());
  });
  it('arquivo citado que não existe quebra o build', () => {
    const { '_astro/esm.IIIIIIII.js': _, ...rest } = DIST;
    expect(() => collectPrecache(dist(rest))).toThrow(/esm\.IIIIIIII/);
  });
});

describe('precacheVersion', () => {
  it('muda com o conteúdo ou com a lista, e só com eles', () => {
    const v = precacheVersion({ 'a/': '1', 'b.js': '2' });
    expect(v).toMatch(/^[0-9a-f]{12}$/);
    expect(precacheVersion({ 'a/': '1', 'b.js': '2' })).toBe(v);
    expect(precacheVersion({ 'a/': '9', 'b.js': '2' })).not.toBe(v);
    expect(precacheVersion({ 'a/': '1' })).not.toBe(v);
  });
});
