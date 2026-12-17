import { X, linear, radial, volume, humbucker, ponteFixa, TINTAS, botaoVolume, tarraxa, parafuso, pinoCorreia, contorno } from './base.mjs';

const guarda = contorno([
  [30, 586, -90], [34, 580, 0], [46, 586, 50], [61, 634, 68], [75, 684, 76], [68, 699, 172], [38, 706, 176], [33, 702, -90], [30, 586, -90],
]);
const friso = (cor, w) => `<use href="#contorno" fill="none" stroke="${cor}" stroke-width="${w}"/>`;

export default {
  rotulo: 'Guitarra de recorte único e corpo largo, silverburst, com friso creme e dois humbuckers',
  metal: 'cromo',
  braco: { borda: '#070606', cor: '#1A1614', luz: '#37302C' },
  espelho: { trastes: 22, marcas: 'bloco', friso: '#EFE7D0', cor: {} },
  forcaBrilho: 0.26,
  corpo: [
    [-21, 519, 180],
    [-36, 518, 181],
    [-54, 521, 167],
    [-72, 530, 148],
    [-86, 546, 124],
    [-94, 567, 102],
    [-95, 590, 86],
    [-77, 648, 92],
    [-136, 762, 90],
    [-97, 838, 41],
    [0, 861, 0],
    [97, 838, -41],
    [136, 762, -90],
    [80, 652, -92],
    [92, 602, -74],
    [98, 577, -82],
    [94, 553, -114, { b: 0.7 }],
    [86, 553, 132, { a: 0.7 }],
    [70, 570, 142],
    [44, 578, 180],
    [21, 572, 214],
  ],
  cabeca: [
    [-18.5, 190, -100], [-33, 162, -92], [-31, 106, -92], [-42, 49, -103], [-41, 35, -62, { sai: 22 }], [0, 42, 0],
    [41, 35, -22, { sai: 62 }], [42, 49, 103], [31, 106, 92], [33, 162, 92], [18.5, 190, 100],
  ],
  base: 'url(#prata)',
  defs:
    radial('prata', [[0, '#F7F8FA'], [0.45, '#D3D6DB'], [1, '#9EA3AB']], 'cx=".48" cy=".58" r=".55"') +
    TINTAS.nacar + TINTAS.plastico + TINTAS.pretoBrilhante +
    '<filter id="flocos" x="0" y="0" width="100%" height="100%"><feTurbulence type="fractalNoise" baseFrequency=".7" numOctaves="2" seed="8"/><feColorMatrix values="0 0 0 0 1 0 0 0 0 1 0 0 0 0 1 3 0 0 0 -1.6"/></filter>' +
    '<filter id="b14" x="-60%" y="-60%" width="220%" height="220%"><feGaussianBlur stdDeviation="22"/></filter>',
  atras: pinoCorreia(0, 861) + pinoCorreia(-70, 529, 152),
  acabamento:
    '<rect x="100" y="510" width="280" height="355" filter="url(#flocos)" opacity=".4"/>' +
    friso('#4C5058', 92).replace('/>', ' stroke-opacity=".75" filter="url(#b14)"/>') +
    // Preto puro: um quase preto marca uma linha no meio do desfoque.
    friso('#000', 62).replace('/>', ' filter="url(#b12)"/>') +
    friso('#F2EBD6', 14) + friso('#0B0C0E', 9.4) + friso('#F2EBD6', 7) +
    volume({ sombra: 0.5, luz: 0.7, contraluz: '#FFFFFF', forcaContraluz: 0.5, forcaReflexos: 0.5 }),
  escudo:
    `<path d="${guarda}" transform="translate(3 5)" fill="#000" fill-opacity=".5" filter="url(#b2)"/><path d="${guarda}" fill="url(#plastico)" stroke="#F2EBD6" stroke-width="1.8" stroke-linejoin="round"/>` +
    parafuso(44, 594, 1.9) + parafuso(67, 690, 1.9),
  rosto: {
    fill: 'url(#preto-brilhante)',
    friso: '#EFE7D0',
    capa: `<path d="M${X(-9)} 182Q${X(-10)} 160 ${X(0)} 152Q${X(10)} 160 ${X(9)} 182Z" fill="#0B0A0C" stroke="#EFE7D0" stroke-width="1"/>`,
  },
  captadores: humbucker(602) + humbucker(682),
  ponte: ponteFixa(),
  ferragens:
    [64, 102, 140].map((y) => { const b = y < 80 ? 39 : y < 120 ? 32 : 32.5; return tarraxa({ x: -19, y, borda: -b, lado: -1, botao: 'metal' }) + tarraxa({ x: 19, y, borda: b, lado: 1, botao: 'metal' }); }).join('') +
    `<circle cx="${X(-64)}" cy="566" r="11.5" fill="#F2EBD6" stroke="#000" stroke-opacity=".4" stroke-width=".8"/><circle cx="${X(-64)}" cy="566" r="5.4" fill="url(#metal-bola)"/><path d="M${X(-64)} 566L${X(-60)} 557" stroke="#FBF7EA" stroke-width="5" stroke-linecap="round"/><path d="M${X(-64)} 566L${X(-60)} 557" stroke="#000" stroke-opacity=".25" stroke-width="1"/>` +
    [[64, 751], [100, 738], [60, 800], [96, 786]].map(([x, y]) => botaoVolume(x, y, { corpo: 'url(#plastico)', topo: 'url(#metal-bola)', r: 11.5 })).join(''),
  encordoamento: {
    pinos: [[-19, 140], [-19, 102], [-19, 64], [19, 64], [19, 102], [19, 140]],
    fim: 748,
    cores: ['#D9D6CF', '#F1F3F5'],
  },
};
