
pages.proportions = {
  controls: '<p class="muted">Ox = Fe(CN)₆³⁻<br>Red = Fe(CN)₆⁴⁻</p>' +
    range('cOx', 'Concentration [Ox]', 2.5, 100, .5, 10) +
    range('cRed', 'Concentration [Red]', 2.5, 100, .5, 20) +
    range('E', 'Potentiel de l’électrode de travail', -1.2, 2, .005, .55),
  render() {
    const E = value('E');
    const options = {cO: value('cOx'), cR: value('cRed'), k: 2e-4, D: 7e-10, delta: 100e-6};
    const mA = .1;
    const z = electrode(E, options);
    const water = x => 3 * (Math.max(0, x - 1.35) / .55) ** 3 -
      3 * (Math.max(0, -.68 - x) / .45) ** 3;
    const redox = x => mA * electrode(x, options).j;
    const total = x => redox(x) + water(x);
    read('cOx', format(options.cO, 1) + ' mmol/L');
    read('cRed', format(options.cR, 1) + ' mmol/L');
    read('E', format(E, 3) + ' V / ESH');
    legend([[C.blue, 'Courbe totale'], [gray, 'Paliers du couple', true]]);
    plot([
      [() => z.limA * mA, gray, '6 5'],
      [() => z.limC * mA, gray, '6 5'],
      [total, C.blue]
    ], {
      xmin: -1.2, xmax: 2, ymin: -13, ymax: 13,
      vlines: [[E, C.red, '']],
      reactions: [
        {curve:redox, direction:-1, color:C.blue, left:'Red', right:'Ox'},
        {curve:redox, direction:1, color:C.red, left:'Red', right:'Ox'}
      ],
      marks: [[z.eq, 0, gray, 'Eéq'], [E, total(E), C.red, '']]
    });
    stats([
      ['Courant au point choisi', format(total(E), 3) + ' mA'],
      ['Palier anodique', format(z.limA * mA, 3) + ' mA'],
      ['Palier cathodique', format(z.limC * mA, 3) + ' mA'],
      ['Rapport [Red] / [Ox]', format(options.cR / options.cO)],
      ['Potentiel d’équilibre', format(z.eq, 3) + ' V / ESH']
    ]);
    $('status').textContent = 'Le rapport des valeurs absolues des paliers suit le rapport des concentrations dans ce modèle.';
  }
};

