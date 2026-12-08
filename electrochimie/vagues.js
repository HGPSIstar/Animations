
const iodineCenter = .535;
const pHSlope = RTF * Math.LN10 * 6 / 5;
const iodateNernst = pH => 1.15 - pHSlope * pH;
const iodateCenter = pH => iodateNernst(pH) - .10;
const iodineWave = E => -1.2 / (1 + Math.exp((E - iodineCenter) / .025));

pages.vagues = {
  controls: range('E', 'Potentiel imposé', -.10, 1.50, .005, 1.4) +
    range('pH', 'pH de la solution', 0, 6, .1, 0) +
    '<label class="check"><input type="checkbox" id="components"> Décomposer le courant</label>' +
    '<div class="actions"><button type="button" class="wave-preset" data-potential="1.40">Avant les vagues</button>' +
    '<button type="button" class="wave-preset" data-potential="between">Entre les vagues</button>' +
    '<button type="button" class="wave-preset" data-potential=".30">Après les deux vagues</button></div>',
  setup() {
    for (const button of document.querySelectorAll('.wave-preset')) {
      button.addEventListener('click', () => {
        const midpoint = (iodateCenter(value('pH')) + iodineCenter) / 2;
        $('E').value = button.dataset.potential === 'between' ?
          Math.round(midpoint / .005) * .005 : button.dataset.potential;
        pages.vagues.render();
      });
    }
  },
  render() {
    const E = value('E');
    const pH = value('pH');
    const nernst = iodateNernst(pH);
    const center = iodateCenter(pH);
    const fraction = E => 1 / (1 + Math.exp((E - center) / .038));
    const onset = fraction(nernst);
    const iodateWave = E => -6 * Math.max(0, (fraction(E) - onset) / (1 - onset));
    const sumWaves = E => iodineWave(E) + iodateWave(E);
    const parts = $('components').checked;
    read('E', format(E, 3) + ' V / ESH');
    read('pH', format(pH, 1));
    $('nernst').innerHTML = 'Au pH choisi, E<sub>N</sub> = ' + format(nernst, 3) + ' V / ESH';
    const curves = [[sumWaves, C.ink]];
    if (parts) curves.unshift([iodateWave, C.green, '7 5'], [iodineWave, C.red, '7 5']);
    legend([...(parts ? [[C.green, 'IO₃⁻ / I₂', true], [C.red, 'I₂ / I⁻', true]] : []), [C.ink, 'Courant total']]);
    plot(curves, {
      xmin:-.10, xmax:1.50, ymin:-8, ymax:1,
      vlines:[[E, gray, ''], [nernst, C.green, 'E_N']],
      marks:[[E, sumWaves(E), C.ink, ''], [nernst, 0, C.green, ''], ...(parts ? [
        [E, iodateWave(E), C.green, ''], [E, iodineWave(E), C.red, '']
      ] : [])],
      reactions:[
        {curve:sumWaves, direction:-1, color:C.green, left:'I₂', right:'IO₃⁻', reference:iodateWave},
        {curve:parts ? iodineWave : sumWaves, direction:-1, color:C.red, left:'I⁻', right:'I₂', reference:iodineWave}
      ]
    });
    stats([
      ['Courant total', format(sumWaves(E), 2) + ' mA'],
      ['Déplacement de la vague IO₃⁻ / I₂', format(-1000 * pHSlope * pH, 0) + ' mV'],
      ['Écart entre les centres des vagues', format(1000 * (center - iodineCenter), 0) + ' mV'],
      ...(parts ? [['Réduction de IO₃⁻', format(iodateWave(E), 2) + ' mA'],
        ['Réduction de I₂', format(iodineWave(E), 2) + ' mA']] : [])
    ]);
    $('status').textContent = pH >= 5 ?
      'Les deux vagues se rapprochent. À ce pH, leurs transitions se recouvrent en partie et la marche intermédiaire est moins nette.' :
      'Quand le pH augmente, la vague de l’iodate se déplace vers les potentiels plus faibles. Celle du diiode garde la même position dans le modèle.';
  }
};


