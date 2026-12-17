import { X, linear, radial, veio, volume, TINTAS, botaoVolume, tarraxa, parafuso, pinoCorreia, xCorda, contorno } from './base.mjs';

const guarda = contorno([
  [-20, 536, 180], [-52, 561, 128], [-68, 612, 94], [-65, 660, 84], [-58, 669, 0], [78, 669, 0], [85, 661, -90],
  [78, 630, -93], [97, 570, -76], [102, 545, -94], [92, 527, 186], [73, 549, 122], [42, 577, 178], [-20, 577, 180, { sai: -90 }], [-20, 536, -90],
]);
const pino = (i) => [-16.5 + i * 3.5, 166 - i * 22];

export default {
  rotulo: 'Guitarra de recorte único, butterscotch, com escudo preto e dois captadores simples',
  metal: 'cromo',
  braco: { borda: '#C08F49', cor: '#E3BC79', luz: '#F3D9A4' },
  espelho: { trastes: 21, marcas: 'ponto', cor: { ponto: '#2A2016' }, traste: '#8F8B84' },
  forcaBrilho: 0.3,
  corpo: [
    [-21, 523, 180],
    [-31, 523, 186],
    [-50, 515, 200],
    [-71, 510, 182],
    [-89, 515, 160],
    [-108, 534, 116],
    [-112, 557, 90],
    [-90, 628, 90],
    [-130, 752, 90],
    [-94, 821, 41],
    [0, 840, 0],
    [94, 821, -41],
    [130, 752, -90],
    [90, 632, -91],
    [110, 573, -78],
    [114, 546, -93],
    [103, 520, -126],
    [85, 520, 146],
    [69, 543, 121],
    [42, 569, 178],
    [21, 561, 222],
  ],
  cabeca: [
    [-18.5, 190, -112], [-28, 168, -84], [-18, 110, -80], [-8, 52, -80], [-3, 33, -66], [11, 21, 0],
    [26, 35, 78], [26, 64, 104], [21, 102, 90], [25, 148, 88], [18.5, 190, 112],
  ],
  base: 'url(#creme-queimado)',
  defs:
    radial('creme-queimado', [[0, '#F6D28A'], [0.5, '#E9B45E'], [0.85, '#CF8F3A'], [1, '#B57628']], 'cx=".44" cy=".5" r=".68"') +
    linear('maple', [[0, '#F3D6A0'], [0.45, '#E4BB78'], [1, '#C08F49']], 'x2="1" y2=".4"') +
    linear('latao', [[0, '#FFF1BF'], [0.4, '#D9AE52'], [0.65, '#80591C'], [1, '#D9AE52']]) +
    TINTAS.plastico +
    veio('#7A3F0C', 2.6, '.045 .0035', 23),
  atras: pinoCorreia(0, 840) + pinoCorreia(-78, 511, 172),
  acabamento:
    '<rect x="100" y="500" width="280" height="345" filter="url(#veio)" opacity=".62"/>' +
    volume({ sombra: 0.36, luz: 0.85, contraluz: '#FFF0C8', forcaContraluz: 0.6, forcaReflexos: 0.6 }),
  escudo:
    `<path d="${guarda}" transform="translate(1.6 2.6)" fill="#3A1E04" fill-opacity=".55" filter="url(#b2)"/><path d="${guarda}" fill="url(#plastico)"/><path d="${guarda}" fill="none" stroke="#fff" stroke-opacity=".28" stroke-width="1"/>` +
    [[-30, 551], [-59, 660], [52, 661], [78, 661], [94, 540]].map(([x, y]) => parafuso(x, y, 2)).join(''),
  rosto: { fill: 'url(#maple)' },
  captadores:
    `<rect x="${X(-26)}" y="588" width="56" height="13" rx="6" fill="#000" fill-opacity=".5" filter="url(#b2)"/><rect x="${X(-28)}" y="584" width="56" height="14" rx="6.5" fill="url(#metal)" stroke="#000" stroke-opacity=".5" stroke-width=".7"/>` +
    parafuso(-33, 591, 1.7) + parafuso(33, 591, 1.7),
  ponte:
    `<rect x="${X(-30)}" y="667" width="68" height="76" rx="3" fill="#3A1E04" fill-opacity=".55" filter="url(#b2)"/><rect x="${X(-33)}" y="662" width="66" height="75" rx="3" fill="url(#metal-lado)" stroke="#000" stroke-opacity=".5" stroke-width=".8"/><rect x="${X(-29.5)}" y="665" width="59" height="69" rx="1.5" fill="#C9CED4"/><path d="M${X(-29.5)} 665h59v14L${X(-29.5)} 712Z" fill="#fff" fill-opacity=".4"/>` +
    `<g transform="rotate(12 240 686)"><rect x="${X(-29)}" y="678" width="58" height="16" rx="7" fill="url(#plastico)" stroke="#000" stroke-opacity=".6" stroke-width=".6"/>${[0, 1, 2, 3, 4, 5].map((i) => `<circle cx="${X(xCorda(i, 686))}" cy="686" r="2.2" fill="url(#metal-bola)"/>`).join('')}</g>` +
    [0, 2, 4].map((k) => { const x = (xCorda(k, 715) + xCorda(k + 1, 715)) / 2; return `<rect x="${X(x - 8.2)}" y="710" width="16.4" height="10" rx="2" fill="url(#latao)" stroke="#3A2606" stroke-opacity=".7" stroke-width=".7"/><path d="M${X(x)} 720v13" stroke="#6a6f76" stroke-width="1.8"/>`; }).join('') +
    [-24, 24].map((x) => parafuso(x, 729, 1.8)).join(''),
  ferragens:
    [0, 1, 2, 3, 4, 5].map((i) => { const [x, y] = pino(i); return tarraxa({ x, y, borda: -28 + (168 - y) * 0.172, lado: -1, botao: 'metal' }); }).join('') +
    `<rect x="${X(58)}" y="668" width="27" height="126" rx="13" fill="#3A1E04" fill-opacity=".55" filter="url(#b2)"/><rect x="${X(56)}" y="664" width="27" height="126" rx="13" fill="url(#metal-lado)" stroke="#000" stroke-opacity=".5" stroke-width=".7"/>` +
    parafuso(69.5, 670, 1.8) + parafuso(69.5, 784, 1.8) +
    `<rect x="${X(67.5)}" y="677" width="4" height="22" rx="2" fill="#15120E"/><path d="M${X(69.5)} 689L${X(71)} 682" stroke="#0B0B0C" stroke-width="8" stroke-linecap="round"/><path d="M${X(68)} 686L${X(69)} 681" stroke="#fff" stroke-opacity=".5" stroke-width="1.4" stroke-linecap="round"/>` +
    [[69.5, 718], [69.5, 757]].map(([x, y]) => botaoVolume(x, y, { corpo: 'url(#metal-lado)', topo: 'url(#metal-bola)', marca: '#22252A', r: 11 })).join(''),
  encordoamento: { pinos: [0, 1, 2, 3, 4, 5].map(pino), fim: 732, cores: ['#8D867A', '#A3A29E'] },
};
