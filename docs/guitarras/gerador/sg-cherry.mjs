import { X, n, linear, radial, veio, volume, humbucker, botaoVolume, tarraxa, parafuso, pinoCorreia, xCorda, contorno, PONTE } from './base.mjs';

const guarda = contorno([
  [17, 618, -90], [17, 590, -90, { sai: -12 }], [60, 580, -10], [89, 571, -28, { sai: 50 }], [98, 606, 92], [81, 664, 92],
  [91, 712, 62], [98, 728, 66, { sai: 200 }], [62, 704, 205], [17, 700, 180, { sai: -90 }],
]);

const tarraxas = [62, 100, 138];
export default {
  rotulo: 'Guitarra de chifres pontudos, vinho, com dois humbuckers',
  metal: 'cromo',
  braco: { borda: '#1C0F0A', cor: '#3B2418', luz: '#573624' },
  espelho: { trastes: 22, marcas: 'trapezio', friso: '#E9DDBE', cor: {} },
  corpo: [
    [-21, 581, 180],
    [-38, 581, 188],
    [-67, 560, 244],
    [-70.5, 531, 284, { a: 0.4 }],
    [-74, 530, 142, { a: 0.8, b: 0.3 }],
    [-104, 571, 116],
    [-112, 604, 90],
    [-95, 664, 90],
    [-130, 774, 90],
    [-86, 842, 33],
    [0, 858, 0],
    [88, 842, -34],
    [131, 776, -90],
    [94, 670, -90],
    [112, 610, -90],
    [105, 579, -114],
    [77.5, 541, -142, { b: 0.8 }],
    [74, 542, 76, { a: 0.3, b: 0.4 }],
    [68, 567, 116],
    [38, 581, 172],
    [21, 581, 180],
  ],
  cabeca: [
    [-18.5, 190, -100], [-32, 160, -92], [-33, 100, -91], [-38, 47, -97], [-33, 39, -18], [0, 27, -10, { sai: 10 }],
    [33, 39, 18], [38, 47, 97], [33, 100, 91], [32, 160, 92], [18.5, 190, 100],
  ],
  base: 'url(#verniz)',
  defs:
    radial('verniz', [[0, '#C02A40'], [0.38, '#971C2E'], [0.72, '#600E1B'], [1, '#3A070F']], 'cx=".42" cy=".5" r=".66"') +
    linear('chanfro', [[0, '#FF9AA0', 0.5], [0.4, '#E0405A', 0.3], [0.6, '#5A0A18', 0.3], [1, '#FF7A88', 0.22]], 'x2="1" y2=".5"') +
    linear('some', [[0, '#fff'], [0.5, '#fff'], [0.78, '#000']]) +
    '<mask id="so-em-cima" maskUnits="userSpaceOnUse" x="80" y="500" width="320" height="400"><rect x="80" y="500" width="320" height="400" fill="url(#some)"/></mask>' +
    linear('nacar', [[0, '#FBF7EA'], [0.4, '#D8D3C4'], [0.6, '#F4F0E4'], [1, '#BDB9AE']], 'x2="1" y2="1"') +
    linear('botao', [[0, '#F7EFCF'], [0.6, '#D9CB9A'], [1, '#9C8C5C']]) +
    linear('plastico', [[0, '#34343A'], [0.45, '#141416'], [1, '#08080A']], 'x2=".7" y2="1"') +
    linear('preto-brilhante', [[0, '#3A3236'], [0.35, '#18141A'], [1, '#070608']], 'x2=".6" y2="1"') +
    veio('#2A040A', 2.6, '.12 .005'),
  atras: pinoCorreia(0, 858),
  acabamento:
    '<rect x="100" y="520" width="280" height="345" filter="url(#veio)" opacity=".75"/>' +
    '<g mask="url(#so-em-cima)"><use href="#contorno" fill="none" stroke="url(#chanfro)" stroke-width="25"/></g>' +
    volume({ sombra: 0.6, luz: 0.6, contraluz: '#FF6A78', forcaContraluz: 0.55 }),
  escudo:
    `<path d="${guarda}" transform="translate(2 3)" fill="#000" fill-opacity=".5" filter="url(#b2)"/><path d="${guarda}" fill="url(#plastico)" stroke="#F3EDE0" stroke-width="2" stroke-linejoin="round"/><path d="${guarda}" transform="translate(240 650) scale(.955) translate(-237 -650)" fill="none" stroke="#fff" stroke-opacity=".12"/>` +
    [[83, 582], [88, 714], [74, 664]].map(([x, y]) => parafuso(x, y, 1.9)).join(''),
  rosto: {
    fill: 'url(#preto-brilhante)',
    friso: '#E9DDBE',
    capa: `<path d="M${X(-7)} 182Q${X(-8)} 162 ${X(0)} 150Q${X(8)} 162 ${X(7)} 182Z" fill="#0B0A0C" stroke="#E9DDBE" stroke-width="1"/>`,
  },
  captadores: humbucker(602) + humbucker(682),
  ponte:
    `<rect x="${X(-38)}" y="${PONTE - 2}" width="82" height="13" rx="6" fill="#000" fill-opacity=".5" filter="url(#b2)"/>` +
    [-38, 38].map((x) => `<circle cx="${X(x)}" cy="${PONTE}" r="6" fill="url(#metal-bola)" stroke="#000" stroke-opacity=".4" stroke-width=".6"/>`).join('') +
    `<rect x="${X(-36)}" y="${PONTE - 6}" width="72" height="12" rx="3" fill="url(#metal)" stroke="#000" stroke-opacity=".45" stroke-width=".7"/>` +
    [0, 1, 2, 3, 4, 5].map((i) => `<path d="M${X(xCorda(i, PONTE) - 3)} ${PONTE - 4}h6v8h-6Z" fill="url(#metal-lado)" stroke="#000" stroke-opacity=".5" stroke-width=".5"/>`).join('') +
    `<rect x="${X(-40)}" y="749" width="88" height="17" rx="8" fill="#000" fill-opacity=".5" filter="url(#b2)"/><rect x="${X(-44)}" y="743" width="88" height="16" rx="8" fill="url(#metal)" stroke="#000" stroke-opacity=".45" stroke-width=".7"/>` +
    [-37, 37].map((x) => parafuso(x, 751, 5.4)).join(''),
  ferragens:
    tarraxas.map((y) => tarraxa({ x: -19, y, borda: y < 80 ? -36 : -33.5, lado: -1, botao: 'perola' }) + tarraxa({ x: 19, y, borda: y < 80 ? 36 : 33.5, lado: 1, botao: 'perola' })).join('') +
    `<circle cx="${X(86)}" cy="748" r="11" fill="#0C0C0E" stroke="#4a4a50" stroke-width=".8"/><circle cx="${X(86)}" cy="748" r="5.4" fill="url(#metal-bola)"/><path d="M${X(86)} 748L${X(91)} 739" stroke="#F2EAD0" stroke-width="5" stroke-linecap="round"/>` +
    [[72, 785], [104, 781], [64, 818], [96, 814]].map(([x, y]) => botaoVolume(x, y, { corpo: 'url(#plastico)', topo: 'url(#metal-bola)', r: 11.5 })).join('') +
    `<circle cx="${X(38)}" cy="836" r="6.4" fill="url(#metal-bola)" stroke="#000" stroke-opacity=".5" stroke-width=".7"/><circle cx="${X(38)}" cy="836" r="3" fill="#050505"/>`,
  encordoamento: {
    pinos: [[-19, 138], [-19, 100], [-19, 62], [19, 62], [19, 100], [19, 138]],
    fim: 748,
    cores: ['#D9D2C2', '#F1F3F5'],
  },
};
