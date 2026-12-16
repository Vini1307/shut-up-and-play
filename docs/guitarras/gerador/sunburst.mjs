import { X, n, linear, radial, veio, volume, botaoVolume, tarraxa, parafuso, pinoCorreia, xCorda, contorno, PONTE } from './base.mjs';

const guarda = contorno([
  [-25, 540, 180], [-43, 543, 110], [-47, 594, 96], [-63, 664, 100], [-60, 706, 80], [-44, 716, 0], [30, 716, 0],
  [62, 725, 24], [96, 748, 32], [106, 739, -84], [96, 692, -108], [75, 630, -92], [91, 570, -74], [95, 538, -92],
  [85, 525, 196], [73, 544, 116], [45, 566, 170], [25, 567, 180],
]);
const captador = (y, g) => {
  const polos = [0, 1, 2, 3, 4, 5]
    .map((i) => `<circle cx="${X(xCorda(i, y))}" cy="${y}" r="2.2" fill="url(#metal-bola)" stroke="#000" stroke-opacity=".35" stroke-width=".5"/>`)
    .join('');
  return `<g transform="rotate(${g} 240 ${y})"><rect x="${X(-33)}" y="${y - 5}" width="70" height="16" rx="8" fill="#000" fill-opacity=".35" filter="url(#b2)"/><rect x="${X(-35)}" y="${y - 8}" width="70" height="16" rx="8" fill="url(#creme)" stroke="#6B6350" stroke-opacity=".6" stroke-width=".7"/><path d="M${X(-28)} ${y - 6}h56" stroke="#fff" stroke-width="1.3" stroke-linecap="round"/>${polos}${parafuso(-41, y, 1.8)}${parafuso(41, y, 1.8)}</g>`;
};
const pino = (i) => [-16.5 + i * 3.5, 166 - i * 22];

export default {
  rotulo: 'Guitarra de dois recortes arredondados, sunburst de três tons, com três captadores simples',
  metal: 'cromo',
  braco: { borda: '#1C0F0A', cor: '#3B2418', luz: '#5A3826' },
  espelho: { trastes: 21, marcas: 'ponto', cor: { ponto: '#EFE8D6' }, friso: '#D9A65C' },
  corpo: [
    [-21, 527, 180],
    [-36, 526, 190],
    [-66, 500, 242],
    [-73, 470, 268, { b: 0.62 }],
    [-98, 467, 112, { a: 0.62 }],
    [-108, 500, 94],
    [-106, 545, 83],
    [-91, 614, 90],
    [-131, 736, 90],
    [-98, 815, 46],
    [0, 850, 2],
    [97, 816, -47],
    [129, 752, -92],
    [83, 634, -92],
    [105, 565, -80],
    [109, 538, -91],
    [102, 516, -118, { b: 0.62 }],
    [80, 524, 98, { a: 0.62 }],
    [66, 549, 124],
    [38, 566, 176],
    [21, 566, 180],
  ],
  cabeca: [
    [-18.5, 190, -112], [-28, 168, -84], [-18, 110, -80], [-7, 48, -80], [0, 30, -50], [10, 24, 0],
    [35, 39, 66, { a: 0.6, sai: 112 }], [25, 66, 106], [21, 104, 88], [32, 150, 90], [18.5, 190, 112],
  ],
  base: 'url(#ambar)',
  defs:
    radial('ambar', [[0, '#F7C65A'], [0.45, '#EDA63B'], [1, '#D07A22']], 'cx=".5" cy=".62" r=".55"') +
    linear('creme', [[0, '#FFFDF4'], [0.6, '#EFE8D4'], [1, '#CFC5A8']]) +
    linear('escudo-branco', [[0, '#FFFEF8'], [0.5, '#F3EEDF'], [1, '#DAD2BD']], 'x2=".6" y2="1"') +
    linear('maple', [[0, '#E9BE78'], [0.45, '#DCA85C'], [1, '#B67E38']], 'x2="1" y2=".4"') +
    veio('#6B2A08', 2.4, '.085 .005', 11) +
    '<filter id="b9" x="-30%" y="-30%" width="160%" height="160%"><feGaussianBlur stdDeviation="9"/></filter>',
  atras: pinoCorreia(0, 850) + pinoCorreia(-87, 457, 172),
  acabamento:
    '<rect x="100" y="450" width="280" height="405" filter="url(#veio)" opacity=".5"/>' +
    '<use href="#contorno" fill="none" stroke="#A52C12" stroke-opacity=".92" stroke-width="84" filter="url(#b12)"/>' +
    '<use href="#contorno" fill="none" stroke="#0D0604" stroke-width="50" filter="url(#b9)"/>' +
    volume({ sombra: 0.5, luz: 0.62, contraluz: '#FFB765', forcaContraluz: 0.6 }),
  escudo:
    `<path d="${guarda}" transform="translate(2 3.5)" fill="#000" fill-opacity=".55" filter="url(#b2)"/><path d="${guarda}" fill="url(#escudo-branco)" stroke="#3A352C" stroke-width="1.8"/><path d="${guarda}" fill="none" stroke="#FFFEF8" stroke-width=".8"/>` +
    [[-36, 549], [-46, 616], [-56, 668], [-53, 707], [98, 741], [89, 688], [70, 631], [85, 566], [86, 532], [52, 571]]
      .map(([x, y]) => parafuso(x, y, 1.8))
      .join(''),
  rosto: { fill: 'url(#maple)' },
  captadores: captador(592, 0) + captador(637, 0) + captador(682, 9),
  ponte:
    `<rect x="${X(-28)}" y="${PONTE - 10}" width="60" height="42" rx="3" fill="#000" fill-opacity=".5" filter="url(#b2)"/><rect x="${X(-30)}" y="${PONTE - 15}" width="60" height="42" rx="2.5" fill="url(#metal)" stroke="#000" stroke-opacity=".45" stroke-width=".7"/>` +
    [0, 1, 2, 3, 4, 5]
      .map((i) => {
        const x = xCorda(i, PONTE);
        return parafuso(x, PONTE - 10.5, 1.9) + `<rect x="${X(x - 3.8)}" y="${PONTE - 5}" width="7.6" height="23" rx="1.2" fill="url(#metal-lado)" stroke="#000" stroke-opacity=".55" stroke-width=".6"/><path d="M${X(x)} ${PONTE + 19}v5" stroke="#555" stroke-width="1.6"/>`;
      })
      .join(''),
  ferragens:
    [0, 1, 2, 3, 4, 5].map((i) => { const [x, y] = pino(i); return tarraxa({ x, y, borda: -28 + (168 - y) * 0.176, lado: -1, botao: 'metal' }); }).join('') +
    `<g transform="rotate(28 ${X(66)} 662)"><rect x="${X(64)}" y="650" width="4" height="24" rx="2" fill="#15120E"/><rect x="${X(63)}" y="652" width="6" height="11" rx="2" fill="url(#creme)" stroke="#6B6350" stroke-width=".6"/></g>` +
    [[43, 693], [70, 709], [93, 729]].map(([x, y]) => botaoVolume(x, y, { corpo: 'url(#creme)', topo: 'url(#escudo-branco)', marca: '#5C523C', r: 10 })).join('') +
    `<g transform="rotate(40 ${X(76)} 778)"><rect x="${X(55)}" y="768" width="46" height="24" rx="12" fill="#000" fill-opacity=".5" filter="url(#b2)"/><rect x="${X(53)}" y="766" width="46" height="24" rx="12" fill="url(#metal)" stroke="#000" stroke-opacity=".5" stroke-width=".7"/><ellipse cx="${X(76)}" cy="778" rx="14" ry="8" fill="#17181B"/><circle cx="${X(76)}" cy="778" r="5.6" fill="url(#metal-bola)"/><circle cx="${X(76)}" cy="778" r="3" fill="#050505"/></g>` +
    `<path d="M${X(34)} 710C${X(50)} 712 ${X(38)} 744 ${X(43)} 768L${X(50)} 806" fill="none" stroke="#000" stroke-opacity=".45" stroke-width="5" filter="url(#b2)" transform="translate(4 5)"/><path d="M${X(30)} 707C${X(50)} 706 ${X(38)} 744 ${X(43)} 768L${X(49)} 798" fill="none" stroke="#4A4F57" stroke-width="4.4" stroke-linecap="round"/><path d="M${X(30)} 706.4C${X(49)} 706 ${X(37.4)} 744 ${X(42.4)} 768L${X(48.4)} 798" fill="none" stroke="#F4F6F8" stroke-width="1.8" stroke-linecap="round"/><path d="M${X(48.6)} 796L${X(52)} 814" stroke="#F4EEDC" stroke-width="7" stroke-linecap="round"/>`,
  encordoamento: { pinos: [0, 1, 2, 3, 4, 5].map(pino), fim: PONTE + 14, cores: ['#E2DCCD', '#F6F7F8'] },
};
