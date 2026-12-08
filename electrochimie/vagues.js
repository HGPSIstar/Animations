
const iodineWave = E => -1.2 / (1 + Math.exp((E - .535) / .025));
const iodateWave = E => -6 / (1 + Math.exp((E - 1.05) / .038));
const sumWaves = E => iodineWave(E) + iodateWave(E);

pages.vagues = {
  controls: range('E', 'Potentiel imposé', -.10, 1.50, .005, 1.5) +
    '<label class="check"><input type="checkbox" id="components"> Décomposer le courant</label>' +
    '<div class="actions"><button type="button" class="wave-preset" data-potential="1.40">Avant les vagues</button>' +
    '<button type="button" class="wave-preset" data-potential=".80">Entre les vagues</button>' +
    '<button type="button" class="wave-preset" data-potential=".30">Après les deux vagues</button></div>',
  setup() {
    for (const button of document.querySelectorAll('.wave-preset')) {
      button.addEventListener('click', () => {
        $('E').value = button.dataset.potential;
        pages.vagues.render();
      });
    }
  },
  render() {
    const E = value('E');
    const parts = $('components').checked;
    read('E', format(E, 3) + ' V / ESH');
    const curves = [[sumWaves, C.ink]];
    if (parts) curves.unshift([iodateWave, C.green, '7 5'], [iodineWave, C.red, '7 5']);
    legend([...(parts ? [[C.green, 'IO₃⁻ / I₂', true], [C.red, 'I₂ / I⁻', true]] : []), [C.ink, 'Courant total']]);
    plot(curves, {
      xmin:-.10, xmax:1.50, ymin:-8, ymax:1,
      vlines:[[E, gray, '']],
      marks:[[E, sumWaves(E), C.ink, ''], ...(parts ? [
        [E, iodateWave(E), C.green, ''], [E, iodineWave(E), C.red, '']
      ] : [])],
      reactions:[
        {curve:sumWaves, direction:-1, color:C.green, left:'I₂', right:'IO₃⁻', reference:iodateWave},
        {curve:parts ? iodineWave : sumWaves, direction:-1, color:C.red, left:'I⁻', right:'I₂', reference:iodineWave}
      ]
    });
    stats([
      ['Courant total', format(sumWaves(E), 2) + ' mA'],
      ...(parts ? [['Réduction de IO₃⁻', format(iodateWave(E), 2) + ' mA'],
        ['Réduction de I₂', format(iodineWave(E), 2) + ' mA']] : [])
    ]);
    $('status').textContent = E > 1.18 ? 'Les deux contributions sont faibles.' :
      E > .69 ? 'La réduction de l’iodate domine. En descendant encore en potentiel, la seconde vague apparaît.' :
        'La réduction du diiode s’ajoute à celle de l’iodate, déjà à son palier.';
  }
};

