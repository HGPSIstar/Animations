
const dilute = .001;
const concentrated = .100;
const volume = .010;
const mean = (dilute + concentrated) / 2;
const nernst = c => -.44 + Vt / 2 * Math.log(c);
const polarisation = (E, eq) => 2 * Math.sinh((E - eq) / Vt);
const finalCharge = 2 * F * volume * (mean - dilute);
const acceleration = 8500;
let frameId;
let previousTime;
let elapsedHours = 0;
let displayedAt = 0;
let history = [];

function pileState(fraction, resistance) {
  const c1 = dilute + (mean - dilute) * fraction;
  const c2 = concentrated - (concentrated - mean) * fraction;
  const eq1 = nernst(c1);
  const eq2 = nernst(c2);
  const emf = eq2 - eq1;
  let low = 0;
  let high = 2 * Math.sinh(emf / (2 * Vt));
  for (let i = 0; i < 50; i++) {
    const I = (low + high) / 2;
    if (2 * Vt * Math.asinh(I / 2) + resistance * I / 1000 > emf) high = I;
    else low = I;
  }
  const I = (low + high) / 2;
  const shift = Vt * Math.asinh(I / 2);
  return {c1, c2, eq1, eq2, emf, I, Ea: eq1 + shift, Ec: eq2 - shift};
}
const load = () => {
  const setting = value('load');
  return setting === 0 ? 0 : Math.round(10 ** ((setting - 1) / 20));
};

function circuit(resistance, c1, c2) {
  const short = resistance === 0;
  const ionBars = [[68, c1, C.red], [199, c2, C.blue]].map(([x, concentration, ionColor]) => {
    const height = 43 * concentration / concentrated;
    const amount = format(concentration * volume * 1e6, 1);
    return `<rect x="${x}" y="102" width="12" height="43" fill="white" stroke="${ionColor}" stroke-width="1"/>` +
      `<rect x="${x}" y="${145-height}" width="12" height="${height}" fill="${ionColor}"/>` +
      text(x+6,172,amount+' µmol',ionColor,'small').replace('<text','<text text-anchor="middle"');
  }).join('');
  $('circuit').innerHTML = [
    '<path d="M25 92V151H110V92M170 92V151H255V92" fill="#edf4f9" stroke="#687e91" stroke-width="2"/>',
    '<path d="M95 132V96Q95 76 140 76T185 96V132M103 132V98Q103 84 140 84T177 98V132" fill="none" stroke="#687e91" stroke-width="2"/>',
    '<path d="M55 120V40H115M165 40H225V120" fill="none" stroke="#284155" stroke-width="2"/>',
    '<path d="M55 94V120M225 94V120" stroke="#284155" stroke-width="7"/>',
    short ? line(115,40,165,40) :
      '<rect x="115" y="33" width="50" height="14" fill="white" stroke="#284155" stroke-width="2"/>',
    text(140,24,short ? 'Court-circuit' : resistance + ' Ω').replace('<text','<text text-anchor="middle"'),
    text(30,88,'Fe²⁺',C.red,'small'),
    text(213,88,'Fe²⁺',C.blue,'small'),
    ionBars
  ].join('');
}
function animationFrame(now) {
  const elapsed = Math.min(.05, (now - (previousTime ?? now)) / 1000);
  previousTime = now;
  const extent = $('extent');
  // Accelerated discharge follows Faraday's law, with identical half-cell volumes.
  const fraction = +extent.value;
  const next = fraction + elapsed * acceleration * pileState(fraction, load()).I / (1000 * finalCharge);
  elapsedHours += elapsed * acceleration / 3600;
  extent.value = next >= .9998 ? 1 : next;
  if (now-displayedAt >= 90 || +extent.value === 1) {
    displayedAt = now;
    pages.pile.render();
  }
  if (+extent.value < 1) frameId = requestAnimationFrame(animationFrame);
  else stop();
}
function stop() {
  cancelAnimationFrame(frameId);
  frameId = undefined;
  previousTime = undefined;
  $('play').textContent = 'Décharger';
}
function clearHistory() {
  elapsedHours = 0;
  history = [];
}
function drawHistory(I, voltage, emf) {
  const sample = [elapsedHours, I, voltage, emf];
  if (history.length === 0 || sample.some((v, i) => v !== history.at(-1)[i])) history.push(sample);
  if (history.length > 2400) history = history.filter((_, i) => i % 2 === 0);
  const upperTime = Math.max(10, Math.ceil(elapsedHours / 10) * 10);
  const timeAxes = {xmin:0, xmax:upperTime, xlabel:'Temps simulé (h)', xdigits:0};
  const samples = column => history.map(row => [row[0], row[column]]);
  $('history-current').innerHTML = chart([], {
    ...timeAxes, clipId:'current-clip', ymin:-.2, ymax:3.1, ylabel:'I (mA)',
    series:[[samples(1), C.blue]]
  });
  $('history-voltage').innerHTML = chart([], {
    ...timeAxes, clipId:'voltage-clip', ymin:-4, ymax:64, ylabel:'U (mV)',
    series:[[samples(3), gray, '6 5'], [samples(2), C.purple]]
  });
}
pages.pile = {
  controls: '<svg id="circuit" viewBox="0 0 280 183" role="img" aria-label="Montage de la pile et quantité de Fe²⁺ dans les deux compartiments"></svg>' +
    range('load', 'Résistance de la charge', 0, 61, 1, 0) +
    '<div class="actions"><button id="short">Court-circuit</button><button id="large">Grande résistance</button></div>' +
    range('extent', 'Avancement vers l’équilibre', 0, 1, 'any', 0) +
    '<div class="actions"><button id="play" class="primary">Décharger</button><button id="restart">Revenir au début</button></div>',
  setup() {
    for (const [id, setting] of [['short', 0], ['large', 61]]) {
      $(id).addEventListener('click', () => {
        $('load').value = setting;
        pages.pile.render();
      });
    }
    $('extent').addEventListener('input', () => {
      stop();
      clearHistory();
    });
    $('restart').addEventListener('click', () => {
      stop();
      clearHistory();
      $('extent').value = 0;
      pages.pile.render();
    });
    $('play').addEventListener('click', () => {
      if (frameId !== undefined) {
        stop();
        pages.pile.render();
        return;
      }
      if (value('extent') === 1) {
        $('extent').value = 0;
        clearHistory();
        pages.pile.render();
      }
      $('play').textContent = 'Pause';
      frameId = requestAnimationFrame(animationFrame);
    });
  },
  render() {
    const fraction = value('extent');
    const resistance = load();
    const {c1, c2, eq1, eq2, emf, Ea, Ec, I} = pileState(fraction, resistance);
    circuit(resistance, c1, c2);
    read('load', resistance + ' Ω');
    read('extent', format(fraction * 100, 1) + ' %');
    legend([[C.red, 'Compartiment 1 · oxydation'], [C.blue, 'Compartiment 2 · réduction'],
      [gray, 'Branches hors du fonctionnement en décharge', true]]);
    const equilibriumMarks = fraction === 1 ? [[eq1, 0, C.ink, 'E₁ = E₂']] :
      [[eq1, 0, C.red, ''], [eq2, 0, C.blue, '']];
    const side1 = E => polarisation(E, eq1);
    const side2 = E => polarisation(E, eq2);
    plot([
      [side1, C.red, '7 4', undefined, eq1],
      [side2, C.blue, '7 4', eq2],
      [side1, C.red, '', eq1],
      [side2, C.blue, '', undefined, eq2]
    ], {
      xmin: -.55, xmax: -.455, ymin: -6, ymax: 6, xdigits: 3,
      reactions: [
        {curve:side1, direction:1, color:C.red, left:'Fe(s)', right:'Fe²⁺(aq)'},
        {curve:side2, direction:-1, color:C.blue, left:'Fe(s)', right:'Fe²⁺(aq)'}
      ],
      vlines: resistance === 0 || fraction === 1 ?
        [[Ea, gray, 'E commun']] : [[Ea, C.red, ''], [Ec, C.blue, '']],
      marks: [...equilibriumMarks, ...(fraction === 1 ? [] :
        [[Ea, I, C.red, ''], [Ec, -I, C.blue, '']])]
    });
    stats([
      ['[Fe²⁺] dans le compartiment 1', format(c1 * 1000, 2) + ' mmol/L'],
      ['[Fe²⁺] dans le compartiment 2', format(c2 * 1000, 2) + ' mmol/L'],
      ['Courant dans le circuit', format(I, 3) + ' mA'],
      ['E₁ de Nernst · i₁ = 0', format(eq1, 4) + ' V / ESH'],
      ['E₂ de Nernst · i₂ = 0', format(eq2, 4) + ' V / ESH'],
      ['Tension à vide E₂ − E₁', format(emf * 1000, 2) + ' mV'],
      ['Tension aux bornes sous charge', format(resistance * I, 2) + ' mV'],
      ['Potentiels sous charge (1 / 2)', format(Ea, 4) + ' / ' + format(Ec, 4) + ' V / ESH']
    ]);
    drawHistory(I, resistance * I, emf * 1000);
    $('status').textContent = fraction === 1 ?
      'À l’équilibre, les concentrations et les potentiels de Nernst sont égaux. Le courant est nul.' :
      resistance === 0 ? 'Court-circuit idéal. Les deux électrodes ont le même potentiel et la tension aux bornes est nulle.' :
        'Sous charge, les deux points portent +I et −I. Plus la résistance est grande, plus la tension se rapproche de la tension à vide et plus la décharge ralentit.';
  }
};

