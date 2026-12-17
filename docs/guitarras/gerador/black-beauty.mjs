import { X, n, linear, volume, humbucker, ponteFixa, TINTAS, botaoVolume, tarraxa, parafuso, pinoCorreia, contorno } from './base.mjs';

const guarda = contorno([
  [-19, 604, 0], [30, 604, 0, { sai: -90 }], [30, 584, -90, { sai: -14 }], [70, 566, -36], [131, 506, -42], [140, 513, 108],
  [98, 632, 109], [67, 714, 110], [58, 721, 180], [50, 721, 180, { sai: -90 }], [50, 694, -90, { sai: 180 }], [-19, 694, 180, { sai: -90 }], [-19, 604, -90],
]);
const borda = (y) => -38 + (166 - y) * 0.394;

export default {
  rotulo: 'Guitarra angular, preta, com ferragens douradas e dois humbuckers',
  metal: 'ouro',
  braco: { borda: '#080605', cor: '#1A1512', luz: '#382D26' },
  espelho: { trastes: 22, marcas: 'ponto', cor: { ponto: '#F1E8D0' }, friso: '#F1E8D0' },
  forcaBrilho: 0.2,
  corpo: [
    [-21, 544, 168],
    [-29, 548, 148],
    [-50, 559, 158],
    [-71, 567, 158, { b: 0.6 }],
    [-78, 579, 88, { a: 0.6 }],
    [-75, 612, 85],
    [-71, 648, 85],
    [-70, 680, 97, { a: 0.4, sai: 123 }],
    [-192, 864, 123.5, { b: 0.7 }],
    [-183, 882, -4, { a: 0.7 }],
    [0, 862, -12],
    [114, 824, -26, { b: 0.6 }],
    [128, 803, -104, { a: 0.6 }],
    [92, 686, -107, { sai: -82 }],
    [99, 651, -72],
    [148, 508, -72, { b: 0.6 }],
    [148, 492, -116, { a: 0.6, b: 0.6 }],
    [134, 494, 139, { a: 0.6 }],
    [82, 541, 140],
    [52, 559, 176],
    [21, 544, 226],
  ],
  cabeca: [
    [-18.5, 190, -126], [-37, 165, -124, { sai: -68 }], [-18.6, 117, -68.5], [4, 59, -68.5], [13, 37, -66, { sai: -36 }], [50, 15, -28, { sai: 116 }],
    [40, 42, 108], [32, 78, 100], [28, 118, 95], [25, 156, 98], [18.5, 190, 104],
  ],
  base: 'url(#preto)',
  defs:
    linear('preto', [[0, '#3A3A40'], [0.3, '#1B1B1E'], [0.62, '#0B0B0C'], [1, '#18171A']], 'x1=".2" y1="0" x2=".75" y2="1"') +
    linear('vao', [[0, '#fff', 0.2], [0.5, '#fff', 0.03], [1, '#fff', 0]], 'x2="1" y2=".6"') +
    TINTAS.plastico + TINTAS.pretoBrilhante,
  atras: pinoCorreia(-64, 566, 156) + pinoCorreia(12, 858, -12),
  acabamento:
    // Reflexo largo de estúdio: no preto liso, é ele que dá o volume.
    `<path d="M${X(-82)} 560L${X(-30)} 545L${X(-58)} 690L${X(-150)} 850L${X(-200)} 880Z" fill="url(#vao)"/>` +
    volume({ sombra: 0.7, luz: 0.75, contraluz: '#E8C46A', forcaContraluz: 0.75, reflexos: '0 34 14 60', forcaReflexos: 0.35 }),
  escudo:
    `<path d="${guarda}" transform="translate(2 3)" fill="#000" fill-opacity=".6" filter="url(#b2)"/><path d="${guarda}" fill="url(#plastico)" stroke="#F1E8D0" stroke-width="1.8" stroke-linejoin="round"/>` +
    [[48, 585], [129, 517], [98, 613], [70, 692], [-12, 644]].map(([x, y]) => parafuso(x, y, 1.9)).join(''),
  rosto: {
    fill: 'url(#preto-brilhante)',
    friso: '#D4AF55',
    capa: `<path d="M${X(-7)} 182Q${X(-6)} 160 ${X(6)} 146Q${X(10)} 164 ${X(8)} 182Z" fill="#0B0A0C" stroke="#D4AF55" stroke-width="1"/>`,
  },
  captadores: humbucker(602) + humbucker(682),
  ponte: ponteFixa(),
  ferragens:
    [0, 1, 2, 3, 4, 5].map((i) => { const y = 157 - i * 22; return tarraxa({ x: borda(y) + 12, y, borda: borda(y) + 0.6, lado: -1, botao: 'metal' }); }).join('') +
    `<circle cx="${X(112)}" cy="545" r="8" fill="url(#metal-bola)" stroke="#000" stroke-opacity=".5" stroke-width=".7"/><circle cx="${X(112)}" cy="545" r="4" fill="#1a1408"/><path d="M${X(112)} 545L${X(117)} 537" stroke="#F1E8D0" stroke-width="5" stroke-linecap="round"/>` +
    [[78, 747], [66, 782], [53, 817]].map(([x, y]) => botaoVolume(x, y, { corpo: 'url(#plastico)', topo: 'url(#metal-bola)', marca: '#D4AF55', r: 11.5 })).join(''),
  encordoamento: {
    pinos: [0, 1, 2, 3, 4, 5].map((i) => [+n(borda(157 - i * 22) + 12), 157 - i * 22]),
    fim: 748,
    cores: ['#E6D7AE', '#F6F0DE'],
  },
};
