import { X, linear, radial, volume, TINTAS, botaoVolume, tarraxa, parafuso, pinoCorreia, xCorda, contorno, PONTE } from './base.mjs';

const guarda = contorno([
  [-25, 537, 190], [-50, 527, 206], [-72, 517, 190], [-82, 530, 84], [-64, 592, 72], [-48, 650, 80], [-46, 712, 88], [-36, 724, 0],
  [34, 726, 10], [72, 758, 42], [106, 781, 14], [114, 768, -100], [93, 694, -104], [84, 648, -88], [101, 606, -76], [89, 573, 208], [58, 568, 180], [25, 569, 180],
]);
const captador = (y) =>
  `<rect x="${X(-36)}" y="${y - 13}" width="78" height="34" rx="5" fill="#000" fill-opacity=".4" filter="url(#b2)"/><rect x="${X(-39)}" y="${y - 17}" width="78" height="34" rx="4.5" fill="url(#creme)" stroke="#5C523C" stroke-opacity=".7" stroke-width=".8"/><rect x="${X(-37)}" y="${y - 15}" width="74" height="30" rx="3.5" fill="none" stroke="#fff" stroke-opacity=".85" stroke-width="1"/>` +
  [0, 1, 2, 3, 4, 5].map((i) => `<circle cx="${X(xCorda(i, y))}" cy="${y}" r="2.5" fill="url(#metal-bola)" stroke="#000" stroke-opacity=".4" stroke-width=".5"/>`).join('') +
  [[-34, -12], [34, 12]].map(([x, dy]) => parafuso(x, y + dy, 1.6)).join('');
const pino = (i) => [-16.5 + i * 3.5, 166 - i * 22];
const tampa = `M${X(-25)} 754Q${X(0)} 748 ${X(25)} 754Q${X(33)} 757 ${X(34)} 786L${X(35)} 814Q${X(35)} 822 ${X(27)} 823Q${X(0)} 827 ${X(-27)} 823Q${X(-35)} 822 ${X(-35)} 814L${X(-34)} 786Q${X(-33)} 757 ${X(-25)} 754Z`;

export default {
  rotulo: 'Guitarra de corpo deslocado, verde seafoam, com escudo tartaruga e alavanca',
  metal: 'cromo',
  braco: { borda: '#26140C', cor: '#4A2C1D', luz: '#6E4630' },
  espelho: { trastes: 21, marcas: 'ponto', cor: { ponto: '#F2ECDA' }, friso: '#D9AE6E' },
  forcaBrilho: 0.28,
  corpo: [
    [-21, 513, 180],
    [-40, 511, 192],
    [-65, 492, 222],
    [-90, 477, 182],
    [-107, 487, 122],
    [-112, 507, 90],
    [-107, 548, 81],
    [-93, 622, 88],
    [-139, 752, 90],
    [-104, 826, 46],
    [-4, 857, 8],
    [86, 858, -18],
    [140, 794, -90],
    [98, 660, -98],
    [109, 624, -68],
    [118, 593, -92],
    [105, 563, -132],
    [84, 553, 188],
    [62, 554, 178],
    [40, 556, 184],
    [21, 552, 200],
  ],
  cabeca: [
    [-18.5, 190, -112], [-28, 168, -84], [-18, 110, -80], [-7, 50, -80], [0, 30, -50], [18, 19, 4],
    [39, 38, 92], [30, 72, 112], [29, 112, 78], [39, 156, 92], [18.5, 190, 146],
  ],
  base: 'url(#espuma)',
  defs:
    radial('espuma', [[0, '#C9EBDF'], [0.45, '#A3D8C6'], [0.82, '#7DBFA9'], [1, '#5FA48D']], 'cx=".42" cy=".48" r=".68"') +
    linear('espuma-cabeca', [[0, '#BFE6D8'], [0.5, '#9BD2BF'], [1, '#6FB39D']], 'x2="1" y2=".5"') +
    linear('creme', [[0, '#FFFDF4'], [0.6, '#F3ECD9'], [1, '#D5CBB0']]) +
    TINTAS.plastico +
    // Tartaruga: manchas de turbulência pintadas do marrom escuro ao âmbar.
    '<filter id="tartaruga" x="0" y="0" width="100%" height="100%" color-interpolation-filters="sRGB"><feTurbulence type="fractalNoise" baseFrequency=".042 .055" numOctaves="2" seed="5"/><feColorMatrix values="1 0 0 0 0 1 0 0 0 0 1 0 0 0 0 0 0 0 0 1"/><feComponentTransfer><feFuncR type="table" tableValues=".11 .11 .13 .2 .48 .62 .7 .74"/><feFuncG type="table" tableValues=".05 .05 .06 .09 .23 .31 .38 .42"/><feFuncB type="table" tableValues=".03 .03 .03 .05 .1 .13 .17 .2"/></feComponentTransfer></filter>' +
    linear('verniz-escudo', [[0, '#fff', 0.3], [0.35, '#fff', 0.04], [1, '#000', 0.25]], 'x2=".7" y2="1"') +
    `<clipPath id="corte-escudo"><path d="${guarda}"/></clipPath>`,
  atras: pinoCorreia(0, 857, 4) + pinoCorreia(-96, 479, 168),
  acabamento: volume({ sombra: 0.34, luz: 0.9, contraluz: '#F2FFFA', forcaContraluz: 0.65, forcaReflexos: 0.7 }),
  escudo:
    `<path d="${guarda}" transform="translate(2 3.5)" fill="#06281E" fill-opacity=".55" filter="url(#b2)"/><g clip-path="url(#corte-escudo)"><rect x="150" y="505" width="215" height="290" filter="url(#tartaruga)"/><rect x="150" y="505" width="215" height="290" fill="url(#verniz-escudo)"/></g><path d="${guarda}" fill="none" stroke="#FBF7EA" stroke-width="2.2"/><path d="${guarda}" fill="none" stroke="#1B0E08" stroke-width=".7"/>` +
    [[-72, 526], [-68, 558], [-52, 618], [-41, 684], [-39, 716], [30, 719], [62, 742], [104, 774], [88, 700], [78, 650], [94, 610], [56, 575]].map(([x, y]) => parafuso(x, y, 1.8)).join(''),
  rosto: { fill: 'url(#espuma-cabeca)' },
  captadores: captador(597) + captador(676),
  ponte:
    `<rect x="${X(-35)}" y="${PONTE - 4}" width="74" height="16" rx="3" fill="#000" fill-opacity=".5" filter="url(#b2)"/><rect x="${X(-37)}" y="${PONTE - 8}" width="74" height="16" rx="3" fill="url(#metal)" stroke="#000" stroke-opacity=".5" stroke-width=".7"/>` +
    [0, 1, 2, 3, 4, 5].map((i) => `<rect x="${X(xCorda(i, PONTE) - 3.6)}" y="${PONTE - 5}" width="7.2" height="10" rx="1.6" fill="url(#metal-lado)" stroke="#000" stroke-opacity=".55" stroke-width=".5"/>`).join('') +
    `<path d="${tampa}" transform="translate(3 5)" fill="#06281E" fill-opacity=".55" filter="url(#b2)"/><path d="${tampa}" fill="url(#metal)" stroke="#000" stroke-opacity=".5" stroke-width=".8"/><path d="M${X(-24)} 768H${X(24)}" stroke="#1E2126" stroke-width="5" stroke-linecap="round"/>` +
    [[-28, 762], [28, 762], [-29, 815], [29, 815], [-31, 789], [31, 789]].map(([x, y]) => parafuso(x, y, 1.9)).join(''),
  ferragens:
    [0, 1, 2, 3, 4, 5].map((i) => { const [x, y] = pino(i); return tarraxa({ x, y, borda: -28 + (168 - y) * 0.176, lado: -1, botao: 'metal' }); }).join('') +
    // Circuito separado no chifre: chave e dois botões de roldana.
    [568, 600].map((y, k) => `<rect x="${X(-60 + k * 7)}" y="${y}" width="7" height="19" rx="1.5" fill="#0C0A09"/><path d="M${X(-58.6 + k * 7)} ${y + 5}h4.2m-4.2 3h4.2m-4.2 3h4.2m-4.2 3h4.2" stroke="#777" stroke-width="1"/>`).join('') +
    `<rect x="${X(-60)}" y="536" width="20" height="5" rx="2" fill="#0C0A09"/><rect x="${X(-57)}" y="534.5" width="7" height="8" rx="2" fill="url(#creme)"/>` +
    `<circle cx="${X(88)}" cy="592" r="7" fill="url(#metal-bola)" stroke="#000" stroke-opacity=".5" stroke-width=".6"/><path d="M${X(88)} 592L${X(91)} 585" stroke="#FFFDF4" stroke-width="4.6" stroke-linecap="round"/>` +
    [[62, 690], [78, 727]].map(([x, y]) => botaoVolume(x, y, { corpo: 'url(#creme)', topo: 'url(#creme)', marca: '#5C523C', r: 10.5 })).join('') +
    `<circle cx="${X(96)}" cy="764" r="6" fill="url(#metal-bola)" stroke="#000" stroke-opacity=".5" stroke-width=".6"/><circle cx="${X(96)}" cy="764" r="2.8" fill="#050505"/>` +
    `<path d="M${X(16)} 780C${X(50)} 778 ${X(52)} 752 ${X(98)} 690" fill="none" stroke="#000" stroke-opacity=".4" stroke-width="5" filter="url(#b2)" transform="translate(4 6)"/><circle cx="${X(15)}" cy="780" r="6" fill="url(#metal-bola)" stroke="#000" stroke-opacity=".5" stroke-width=".6"/><path d="M${X(16)} 780C${X(48)} 778 ${X(54)} 750 ${X(98)} 690" fill="none" stroke="#4A4F57" stroke-width="4.4" stroke-linecap="round"/><path d="M${X(16)} 779.4C${X(47.4)} 777.4 ${X(53.4)} 749.4 ${X(97.4)} 689.4" fill="none" stroke="#F4F6F8" stroke-width="1.8" stroke-linecap="round"/><path d="M${X(96)} 693L${X(107)} 677" stroke="#FBF7EA" stroke-width="7" stroke-linecap="round"/>`,
  encordoamento: { pinos: [0, 1, 2, 3, 4, 5].map(pino), fim: 768, cores: ['#E2DACB', '#F4F5F6'] },
};
