
const Ea0 = .95;
const Ec0 = -.15;
const solventOnset = -.85;
const limit = 8;
const plateauStart = Ec0 - .33;
const anodic = E => 3.5 * Math.expm1(Math.max(0, E - Ea0) / .24);
const EA = I => Ea0 + .24 * Math.log1p(I / 3.5);
const useful = E => limit * Math.min(1, Math.max(0, (Ec0 - E) / .33)) ** 1.5;
const parasitic = E => 10 * Math.max(0, solventOnset - E) ** 1.4;
const cathodic = E => useful(E) + parasitic(E);

function presetVoltage(index, resistance) {
  if (index === 0) return .65;
  const targets = [
    Ec0 - (Ec0 - plateauStart) * .8 ** (2 / 3),
    (plateauStart + solventOnset) / 2,
    -1
  ];
  const Ec = targets[index - 1];
  const I = cathodic(Ec);
  return Math.round(1000 * (EA(I) - Ec + resistance * I / 1000)) / 1000;
}

function operatingPoint(U, Rcell) {
  if (U <= Ea0 - Ec0 + 1e-12) return null;
  let left = Ea0 - U;
  let right = Ec0;
  for (let i = 0; i < 60; i++) {
    const E = (left + right) / 2;
    const I = cathodic(E);
    if (EA(I) - E + Rcell * I / 1000 > U) left = E;
    else right = E;
  }
  const Ec = (left + right) / 2;
  const I = cathodic(Ec);
  return {Ea: EA(I), Ec, I};
}
pages.electrolyse = {
  controls: range('U', 'Tension U<sub>AC</sub>', 0, 3.2, .001, presetVoltage(1, 15)) +
    range('Rcell', 'Résistance de la cellule', 0, 100, 1, 15) +
    '<div class="actions" aria-label="Situations du cours">' +
    ['U₁ · Sous le seuil', 'U₂ · Réaction utile', 'U₃ · Palier', 'U₄ · Solvant'].map((label, i) =>
      `<button type="button" class="preset" data-case="${i}">${label}</button>`).join('') + '</div>',
  setup() {
    for (const button of document.querySelectorAll('.preset')) {
      button.addEventListener('click', () => {
        const Rcell = value('Rcell');
        $('U').value = presetVoltage(+button.dataset.case, Rcell);
        pages.electrolyse.render();
      });
    }
  },
  render() {
    const U = value('U');
    const Rcell = value('Rcell');
    const p = operatingPoint(U, Rcell);
    const I = p?.I ?? 0;
    const midpointA = (Ea0 + Ec0 + U) / 2;
    const midpointC = midpointA - U;
    const interval = (low, high) => Math.abs(high - low) < 1e-12 ?
      format(high, 3) + ' V / ESH' : `[${format(low, 3)} ; ${format(high, 3)}] V / ESH`;
    read('U', format(U, 3) + ' V');
    read('Rcell', Rcell + ' Ω');
    legend([[C.red, 'Oxydation anodique'], [C.blue, 'Réduction cathodique utile'],
      [C.green, 'Courant cathodique avec réduction de l’eau', true]]);
    plot([
      [anodic, C.red],
      [E => -cathodic(E), C.green, '6 5'],
      [E => -useful(E), C.blue]
    ], {
      xmin: -1.95, xmax: 1.85, ymin: -20, ymax: 20,
      reactions: [
        {curve:anodic, direction:1, color:C.red, left:'Red₁', right:'Ox₁'},
        {curve:E => -useful(E), direction:-1, color:C.blue, left:'Red₂', right:'Ox₂'},
        {curve:E => -cathodic(E), reference:E => -parasitic(E),
          direction:-1, color:C.green, left:'H₂', right:'H₂O',
          at:p && p.Ec < solventOnset ? p.Ec : undefined}
      ],
      vlines: p ? [[p.Ea, C.red, ''], [p.Ec, C.blue, '']] :
        [[midpointA, C.red, ''], [midpointC, C.blue, '']],
      marks: p ? [[p.Ea, I, C.red, 'A'], [p.Ec, -I, C.blue, 'C']] :
        U < .08 ? [[midpointA, 0, gray, 'A / C']] :
          [[midpointA, 0, C.red, 'A'], [midpointC, 0, C.blue, 'C']],
      zeroIntervals: p ? [] :
        [[Ec0 + U, Ea0, C.red, -9], [Ec0, Ea0 - U, C.blue, 9]]
    });
    stats([
      ['Courant de cellule', format(I, 3) + ' mA'],
      ['Courant de la réduction utile', format(p ? useful(p.Ec) : 0, 3) + ' mA'],
      ['Courant de réduction de l’eau', format(p ? parasitic(p.Ec) : 0, 3) + ' mA'],
      ['Potentiel anodique', p ? format(p.Ea, 3) + ' V / ESH' : interval(Ec0 + U, Ea0)],
      ['Potentiel cathodique', p ? format(p.Ec, 3) + ' V / ESH' : interval(Ec0, Ea0 - U)],
      ['Chute ohmique RI', format(Rcell * I / 1000, 3) + ' V']
    ]);
    $('status').textContent = !p ? 'Courant nul. Les intervalles indiquent les potentiels possibles. A et C montrent un choix compatible avec Eₐ − E꜀ = Uₐ꜀.' :
      p.Ec < solventOnset ? 'Mur du solvant. Une partie du courant réduit l’eau.' :
      useful(p.Ec) >= limit ? 'Palier de diffusion. La réduction utile reste à 8 mA.' :
      'Réaction utile. Les points A et C portent des courants opposés de même valeur absolue.';
  }
};

