// Peças comuns às guitarras. Unidade: 21 = 1 polegada. Eixo do braço em x = 240.
export const CX = 240;
export const VIEW = '0 0 480 900';
export const NUT = 190;
export const ESCALA = 525;
export const PONTE = NUT + ESCALA;
export const FIM_BRACO = 572;

export const n = (v) => String(Math.round(v * 10) / 10);
export const X = (v) => n(CX + v);

/**
 * Contorno a partir de âncoras [x, y, direção, {sai, a, b}] (x relativo ao eixo, direção em graus,
 * 0 = direita, 90 = baixo). `sai` = outra direção na saída (quina); `a`/`b` = força da alça de
 * chegada/saída. Sempre M + um C por trecho + Z, para o morph casar ponto a ponto.
 */
export function contorno(ancoras) {
  const dir = (g) => [Math.cos((g * Math.PI) / 180), Math.sin((g * Math.PI) / 180)];
  let d = `M${X(ancoras[0][0])} ${n(ancoras[0][1])}`;
  for (let i = 1; i < ancoras.length; i++) {
    const [x0, y0, g0, o0 = {}] = ancoras[i - 1];
    const [x1, y1, g1, o1 = {}] = ancoras[i];
    const dist = Math.hypot(x1 - x0, y1 - y0);
    const [ux, uy] = dir(o0.sai ?? g0);
    const [vx, vy] = dir(g1);
    const s = dist * (o0.b ?? 0.36);
    const t = dist * (o1.a ?? 0.36);
    d += `C${X(x0 + ux * s)} ${n(y0 + uy * s)} ${X(x1 - vx * t)} ${n(y1 - vy * t)} ${X(x1)} ${n(y1)}`;
  }
  return d + 'Z';
}

const stops = (lista) =>
  lista
    .map(([o, c, a]) => `<stop offset="${o}" stop-color="${c}"${a === undefined ? '' : ` stop-opacity="${+a.toFixed(3)}"`}/>`)
    .join('');
export const linear = (id, lista, at = 'x2="0" y2="1"') =>
  `<linearGradient id="${id}" ${at}>${stops(lista)}</linearGradient>`;
export const radial = (id, lista, at = '') => `<radialGradient id="${id}" ${at}>${stops(lista)}</radialGradient>`;

export const METAIS = {
  cromo: { luz: '#FFFFFF', claro: '#E4E8ED', meio: '#9AA1AA', escuro: '#444A53', fundo: '#1E2126' },
  ouro: { luz: '#FFF6D0', claro: '#F0D384', meio: '#C0943A', escuro: '#6B4A14', fundo: '#2E1F08' },
};

export const TINTAS = {
  nacar: linear('nacar', [[0, '#FBF7EA'], [0.4, '#D8D3C4'], [0.6, '#F4F0E4'], [1, '#BDB9AE']], 'x2="1" y2="1"'),
  botao: linear('botao', [[0, '#F7EFCF'], [0.6, '#D9CB9A'], [1, '#9C8C5C']]),
  plastico: linear('plastico', [[0, '#34343A'], [0.45, '#141416'], [1, '#08080A']], 'x2=".7" y2="1"'),
  pretoBrilhante: linear('preto-brilhante', [[0, '#3A3236'], [0.35, '#18141A'], [1, '#070608']], 'x2=".6" y2="1"'),
};

export function defsComuns({ metal, braco }) {
  const m = METAIS[metal];
  return [
    // Céu claro em cima, horizonte escuro no meio: é o que faz metal parecer metal.
    linear('metal', [[0, m.luz], [0.3, m.claro], [0.48, m.meio], [0.54, m.escuro], [0.74, m.meio], [1, m.claro]]),
    linear('metal-lado', [[0, m.escuro], [0.2, m.luz], [0.45, m.claro], [0.62, m.meio], [0.85, m.escuro], [1, m.meio]], 'x2="1" y2="0"'),
    radial('metal-bola', [[0, m.luz], [0.35, m.claro], [0.7, m.meio], [1, m.escuro]], 'cx=".36" cy=".3" r=".75"'),
    linear('madeira-braco', [[0, braco.borda], [0.16, braco.cor], [0.5, braco.luz], [0.84, braco.cor], [1, braco.borda]], 'x2="1" y2="0"'),
    linear('sombra-braco', [[0, '#000', 0.5], [1, '#000', 0]]),
    '<filter id="b2" x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation="2"/></filter>',
    '<filter id="b5" x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation="5"/></filter>',
    '<filter id="b12" x="-30%" y="-30%" width="160%" height="160%"><feGaussianBlur stdDeviation="12"/></filter>',
    '<clipPath id="corte"><use href="#contorno"/></clipPath>',
  ].join('');
}

/** Veio de madeira: turbulência esticada no sentido do braço. */
export const veio = (cor, forca, freq = '.11 .006', semente = 4) => {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(cor.slice(i, i + 2), 16) / 255);
  return `<filter id="veio" x="0" y="0" width="100%" height="100%"><feTurbulence type="fractalNoise" baseFrequency="${freq}" numOctaves="3" seed="${semente}"/><feColorMatrix values="0 0 0 0 ${r.toFixed(2)} 0 0 0 0 ${g.toFixed(2)} 0 0 0 0 ${b.toFixed(2)} ${forca} 0 0 0 ${(-forca * 0.46).toFixed(2)}"/></filter>`;
};

const usa = (attrs) => `<use href="#contorno" ${attrs}/>`;

/**
 * Luz do verniz, que acompanha qualquer contorno: sombra embaixo à direita, fio de luz em cima à
 * esquerda, contraluz de palco do outro lado e reflexos compridos nas curvas (traços do próprio
 * contorno encolhido; `reflexos` = dasharray em % do perímetro, a partir do braço, pela esquerda).
 */
export const volume = ({ sombra = 0.6, luz = 0.7, contraluz = '#fff', forcaContraluz = 0.5, reflexos = '0 14 7 16 10 53', forcaReflexos = 0.42 } = {}) =>
  usa(`transform="translate(-6 -9)" fill="none" stroke="#000" stroke-opacity="${sombra}" stroke-width="18" filter="url(#b5)"`) +
  usa(`transform="translate(4 6)" fill="none" stroke="#fff" stroke-opacity="${n(luz * 35) / 100}" stroke-width="9" filter="url(#b5)"`) +
  usa(`transform="translate(-1.5 -1.4)" fill="none" stroke="${contraluz}" stroke-opacity="${forcaContraluz}" stroke-width="2"`) +
  usa(`transform="translate(1.3 1.9)" fill="none" stroke="#fff" stroke-opacity="${luz}" stroke-width="1.8"`) +
  usa(`transform="translate(240 690) scale(.885 .9) translate(-240 -690)" fill="none" stroke="#fff" stroke-opacity="${forcaReflexos}" stroke-width="4" stroke-linecap="round" stroke-dasharray="${reflexos}" filter="url(#b2)"`) +
  usa('fill="none" stroke="#000" stroke-opacity=".5" stroke-width="1.2"');

const meia = (y) => 17.5 + ((y - NUT) / (FIM_BRACO - NUT)) * 6; // meia largura do braço
export const traste = (k) => NUT + ESCALA * (1 - 2 ** (-k / 12));

export function braco({ trastes, marcas, cor, friso, metal, traste: corTraste = METAIS[metal].claro }) {
  const w0 = meia(NUT);
  const w1 = meia(FIM_BRACO);
  const forma = `M${X(-w0)} ${NUT}L${X(w0)} ${NUT}L${X(w1)} ${FIM_BRACO}L${X(-w1)} ${FIM_BRACO}Z`;
  let s = `<path d="${forma}" transform="translate(6 7)" fill="#000" fill-opacity=".45" filter="url(#b5)" clip-path="url(#corte)"/>`;
  if (friso) s += `<path d="${forma}" fill="${friso}" stroke="${friso}" stroke-width="2.6"/>`;
  s += `<path d="${forma}" fill="url(#madeira-braco)"/>`;
  for (const k of [...(marcas === 'bloco' ? [1] : []), 3, 5, 7, 9, 12, 15, 17, 19, 21]) {
    if (k > trastes) continue;
    const a = traste(k - 1);
    const b = traste(k);
    const y = (a + b) / 2;
    if (marcas === 'trapezio') {
      const h = (b - a) * 0.3;
      const w = meia(y) * 0.64;
      s += `<path d="M${X(-w)} ${n(y - h)}L${X(w)} ${n(y - h)}L${X(w - 3.4)} ${n(y + h)}L${X(-w + 3.4)} ${n(y + h)}Z" fill="url(#nacar)"/>`;
    } else if (marcas === 'bloco') {
      const h = (b - a) * 0.32;
      const w = meia(y) * 0.66;
      s += `<path d="M${X(-w)} ${n(y - h)}h${n(2 * w)}v${n(2 * h)}h${n(-2 * w)}Z" fill="url(#nacar)"/>`;
    } else {
      for (const dx of k === 12 ? [-10.5, 10.5] : [0]) s += `<circle cx="${X(dx)}" cy="${n(y)}" r="2.7" fill="${cor.ponto}"/>`;
    }
  }
  const { luz } = METAIS[metal];
  let claros = '';
  let escuros = '';
  for (let k = 1; k <= trastes; k++) {
    const y = traste(k);
    const w = meia(y);
    escuros += `M${X(-w)} ${n(y + 1)}H${X(w)}`;
    claros += `M${X(-w)} ${n(y)}H${X(w)}`;
  }
  s += `<path d="${escuros}" stroke="#000" stroke-opacity=".5" stroke-width="1.5"/><path d="${claros}" stroke="${corTraste}" stroke-width="1.5"/>`;
  s += `<path d="M${X(-w0)} ${NUT}L${X(-w0 + 6)} ${NUT}L${X(-w1 + 8)} ${FIM_BRACO}L${X(-w1)} ${FIM_BRACO}Z" fill="${luz}" fill-opacity=".09"/>`;
  return s;
}

/** Rosto do headstock: cor lisa ou madeira, com luz de borda. */
export const headstock = ({ fill, friso, capa = '', pestana = '#F3ECD8' }) =>
  `<clipPath id="corte-headstock"><use href="#contorno-headstock"/></clipPath>` +
  `<use href="#contorno-headstock" fill="${fill}"/>` +
  `<g clip-path="url(#corte-headstock)"><use href="#contorno-headstock" transform="translate(-3 -4)" fill="none" stroke="#000" stroke-opacity=".5" stroke-width="8" filter="url(#b2)"/>` +
  `<use href="#contorno-headstock" transform="translate(1.4 1.8)" fill="none" stroke="#fff" stroke-opacity=".5" stroke-width="2"/>` +
  `<path d="M${X(-18)} ${NUT - 20}h36v20h-36Z" fill="url(#sombra-braco)" transform="rotate(180 240 ${NUT - 10})" opacity=".7"/></g>` +
  (friso ? `<use href="#contorno-headstock" fill="none" stroke="${friso}" stroke-width="1.6"/>` : '') +
  capa +
  `<rect x="${X(-19)}" y="${NUT - 6}" width="38" height="7" rx="1.4" fill="${pestana}" stroke="#000" stroke-opacity=".45" stroke-width=".7"/>`;

export const parafuso = (x, y, r = 2) =>
  `<circle cx="${X(x)}" cy="${n(y)}" r="${r}" fill="url(#metal-bola)" stroke="#000" stroke-opacity=".45" stroke-width=".5"/><path d="M${X(x - r * 0.6)} ${n(y - r * 0.6)}l${n(r * 1.2)} ${n(r * 1.2)}" stroke="#222" stroke-width=".6"/>`;

/** Tarraxa: haste, botão e pino. lado -1 = esquerda. `borda` = x da lateral do headstock. */
export const tarraxa = ({ x, y, borda, lado, botao }) => {
  const b = borda * 1;
  const haste = `<rect x="${X(lado < 0 ? b - 11 : b)}" y="${n(y - 1.8)}" width="11" height="3.6" fill="url(#metal)"/>`;
  const cx = b + lado * 16;
  const corpo =
    botao === 'perola'
      ? `<path d="M${X(cx - lado * 6.5)} ${n(y - 4)}L${X(cx + lado * 6)} ${n(y - 7)}q${n(lado * 3)} 7 0 14L${X(cx - lado * 6.5)} ${n(y + 4)}Z" fill="url(#botao)" stroke="#000" stroke-opacity=".4" stroke-width=".7" stroke-linejoin="round"/>`
      : `<rect x="${X(cx - 6.5)}" y="${n(y - 6)}" width="13" height="12" rx="5" fill="url(#metal)" stroke="#000" stroke-opacity=".4" stroke-width=".7"/>`;
  return (
    haste + corpo +
    `<circle cx="${X(x + 1)}" cy="${n(y + 1.6)}" r="6.4" fill="#000" fill-opacity=".4"/><circle cx="${X(x)}" cy="${n(y)}" r="5.8" fill="url(#metal-bola)"/><circle cx="${X(x)}" cy="${n(y)}" r="3" fill="url(#metal)" stroke="#000" stroke-opacity=".5" stroke-width=".6"/>`
  );
};

const xNut = (i) => -14 + i * 5.6;
const xPonte = (i) => -21.5 + i * 8.6;
/** x da corda i (0 = mizona grave) na altura y. */
export const xCorda = (i, y) => xNut(i) + ((y - NUT) / ESCALA) * (xPonte(i) - xNut(i));

/**
 * Seis cordas, uma por elemento. O trecho Q vai da pestana à ponte: para vibrar, basta mexer no x
 * do ponto de controle.
 */
export function cordas({ pinos, fim, cores }) {
  const grossura = [2, 1.75, 1.5, 1.2, 1, 0.85];
  const linha = (i, dx = 0, dy = 0) =>
    `M${X(pinos[i][0] + dx)} ${n(pinos[i][1] + dy)}L${X(xNut(i) + dx)} ${n(NUT - 2 + dy)}Q${X((xNut(i) + xPonte(i)) / 2 + dx)} ${n((NUT + PONTE) / 2 + dy)} ${X(xPonte(i) + dx)} ${n(PONTE + dy)}L${X(xPonte(i) + dx)} ${n(fim + dy)}`;
  let s = `<path d="${[0, 1, 2, 3, 4, 5].map((i) => linha(i, 1.8, 2.4)).join('')}" fill="none" stroke="#000" stroke-opacity=".34" stroke-width="1.2"/>`;
  for (let i = 0; i < 6; i++)
    s += `<path id="corda-${6 - i}" class="corda" d="${linha(i)}" fill="none" stroke="${i < 3 ? cores[0] : cores[1]}" stroke-width="${grossura[i]}" stroke-linejoin="round"/>`;
  return s;
}

export function humbucker(y, { aro = '#121214', capa = 'url(#metal)' } = {}) {
  let s = `<rect x="${X(-34)}" y="${n(y - 17)}" width="74" height="40" rx="4" fill="#000" fill-opacity=".45" filter="url(#b2)"/>`;
  s += `<rect x="${X(-37)}" y="${n(y - 20)}" width="74" height="40" rx="3.5" fill="${aro}"/><rect x="${X(-36.2)}" y="${n(y - 19.2)}" width="72.4" height="38.4" rx="3" fill="none" stroke="#fff" stroke-opacity=".22" stroke-width=".9"/>`;
  s += `<rect x="${X(-29)}" y="${n(y - 15)}" width="58" height="30" rx="3.5" fill="${capa}" stroke="#000" stroke-opacity=".6" stroke-width=".8"/><rect x="${X(-27.6)}" y="${n(y - 13.6)}" width="55.2" height="27.2" rx="2.6" fill="none" stroke="#fff" stroke-opacity=".55" stroke-width=".8"/>`;
  for (let i = 0; i < 6; i++) s += parafuso(xCorda(i, y), y - 7, 2.1);
  for (const dx of [-33, 33]) s += parafuso(dx, y, 1.6);
  return s;
}

/** Ponte de barra com carrinhos + cordal preso no tampo. */
export const ponteFixa = () =>
    `<rect x="${X(-38)}" y="${PONTE - 2}" width="82" height="13" rx="6" fill="#000" fill-opacity=".5" filter="url(#b2)"/>` +
    [-38, 38].map((x) => `<circle cx="${X(x)}" cy="${PONTE}" r="6" fill="url(#metal-bola)" stroke="#000" stroke-opacity=".4" stroke-width=".6"/>`).join('') +
    `<rect x="${X(-36)}" y="${PONTE - 6}" width="72" height="12" rx="3" fill="url(#metal)" stroke="#000" stroke-opacity=".45" stroke-width=".7"/>` +
    [0, 1, 2, 3, 4, 5].map((i) => `<path d="M${X(xCorda(i, PONTE) - 3)} ${PONTE - 4}h6v8h-6Z" fill="url(#metal-lado)" stroke="#000" stroke-opacity=".5" stroke-width=".5"/>`).join('') +
    `<rect x="${X(-40)}" y="749" width="88" height="17" rx="8" fill="#000" fill-opacity=".5" filter="url(#b2)"/><rect x="${X(-44)}" y="743" width="88" height="16" rx="8" fill="url(#metal)" stroke="#000" stroke-opacity=".45" stroke-width=".7"/>` +
    [-37, 37].map((x) => parafuso(x, 751, 5.4)).join('');

export const botaoVolume = (x, y, { corpo, topo, marca = '#E9DFC8', r = 11 }) => {
  let dentes = '';
  for (let k = 0; k < 20; k++) {
    const a = (k / 20) * 2 * Math.PI;
    dentes += `M${X(x + Math.cos(a) * (r - 2.6))} ${n(y + Math.sin(a) * (r - 2.6))}L${X(x + Math.cos(a) * r)} ${n(y + Math.sin(a) * r)}`;
  }
  return (
    `<circle cx="${X(x + 3)}" cy="${n(y + 4.5)}" r="${r + 1}" fill="#000" fill-opacity=".5" filter="url(#b2)"/><circle cx="${X(x)}" cy="${n(y)}" r="${r}" fill="${corpo}"/><path d="${dentes}" stroke="${marca}" stroke-opacity=".35" stroke-width=".8"/>` +
    `<circle cx="${X(x)}" cy="${n(y)}" r="${n(r * 0.64)}" fill="${topo}" stroke="#000" stroke-opacity=".4" stroke-width=".6"/><path d="M${X(x - r * 0.42)} ${n(y - r * 0.2)}A${n(r * 0.48)} ${n(r * 0.48)} 0 0 1 ${X(x + r * 0.2)} ${n(y - r * 0.42)}" fill="none" stroke="#fff" stroke-opacity=".7" stroke-width="1.1" stroke-linecap="round"/>`
  );
};

/** Pino da correia, meio escondido atrás do corpo. */
export const pinoCorreia = (x, y, g = 0) =>
  `<g transform="translate(${X(x)} ${n(y)}) rotate(${g})"><rect x="-3" y="-4" width="6" height="8" fill="url(#metal-lado)"/><rect x="-6" y="3" width="12" height="4.6" rx="2.2" fill="url(#metal-lado)"/></g>`;

/** Reflexo que atravessa a guitarra. A prévia move só o grupo .reflexo. */
export const brilho = () =>
  `<mask id="so-corpo" maskUnits="userSpaceOnUse" x="0" y="0" width="480" height="900"><use href="#contorno" fill="#fff"/><path d="M${X(-25)} 400h50V${FIM_BRACO + 1}h-50Z"/></mask><g mask="url(#so-corpo)"><g class="reflexo"><path d="M-400 900L400 -60L1000 440L200 1400Z" fill="url(#faixa)"/></g></g>`;

export function montar(g) {
  const f = g.forcaBrilho ?? 0.16;
  const camada = (id, miolo) => `<g id="${id}">${miolo}</g>`;
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${VIEW}" role="img" aria-label="${g.rotulo}">` +
    `<defs><path id="contorno" pathLength="100" d="${contorno(g.corpo)}"/><path id="contorno-headstock" d="${contorno(g.cabeca)}"/>${defsComuns(g)}` +
    linear('faixa', [[0, '#fff', 0], [0.3, '#fff', f], [0.44, '#fff', f * 0.35], [0.52, '#fff', f * 0.35], [0.56, '#fff', f * 0.8], [0.7, '#fff', 0]], 'gradientUnits="userSpaceOnUse" x1="150" y1="600" x2="270" y2="700"') +
    `${g.defs}</defs>\n` +
    [
      camada('corpo', `<g id="pinos">${g.atras}</g><use href="#contorno" fill="${g.base}"/><g clip-path="url(#corte)">${g.acabamento}</g>`),
      camada('escudo', g.escudo),
      camada('braco', braco({ ...g.espelho, metal: g.metal })),
      camada('headstock', headstock(g.rosto)),
      camada('captadores', g.captadores),
      camada('ponte', g.ponte),
      camada('ferragens', g.ferragens),
      camada('cordas', cordas(g.encordoamento)),
      camada('brilho', brilho()),
    ].join('\n') +
    '\n</svg>\n'
  );
}
