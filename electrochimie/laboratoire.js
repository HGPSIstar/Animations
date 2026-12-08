
const couples = [
  {ox: 'F₂(g)', red: 'F⁻(aq)', E0: 2.87, n: 2, forms: ['gas', 'aq'],
    exclusion: 'F₂ réagit avec l’eau. La branche F₂/F⁻ est hors du modèle aqueux, même si son E° figure dans le tableau.'},
  {ox: 'Cl₂(g)', red: 'Cl⁻(aq)', E0: 1.36, n: 2, forms: ['gas', 'aq'],
    D: [1.4e-9, 2e-9], slope: .12, onset: .12, scale: .08,
    basis: 'Surtension illustrative sur platine. La couverture d’oxyde et l’hydrolyse du chlore influencent les mesures.'},
  {ox: 'I₂(s)', red: 'I⁻(aq)', E0: .535, n: 2, forms: ['solid', 'aq'],
    D: [1.3e-9, 2e-9], slope: .12, onset: 0, scale: 400,
    basis: 'Échange rapide sur platine. La densité d’échange standard publiée (400 mA/cm²) sert de repère de cinétique. I₂(s) impose une concentration dissoute à saturation dans le modèle, d’où un palier de réduction d’environ −0,33 mA, peu visible sur l’échelle générale. La spéciation I₃⁻ est omise.'},
  {ox: 'Cu²⁺(aq)', red: 'Cu(s)', E0: .337, n: 2, forms: ['aq', 'metal'],
    D: [.7e-9, 0], slope: .10, onset: .08, scale: .12,
    basis: 'Dépôt schématique sur Pt et dissolution sur Pt recouvert de cuivre. La nucléation et le sous-dépôt observés expérimentalement sont hors du modèle.'},
  {ox: 'H⁺(aq)', red: 'H₂(g)', E0: 0, n: 2, forms: ['aq', 'gas'],
    D: [9.3e-9, 4.5e-9], slope: .06, onset: 0, scale: .1,
    basis: 'Ordre de grandeur de référence issu de mesures sur Pt en milieu acide. Le pH et l’état de surface influencent la cinétique.'},
  {ox: 'Fe²⁺(aq)', red: 'Fe(s)', E0: -.44, n: 2, forms: ['aq', 'metal'],
    D: [.7e-9, 0], slope: .12, onset: .16, scale: .05,
    basis: 'Branche illustrative. Le dépôt et sa dissolution dépendent de la nucléation, de l’état du dépôt et de la compétition avec le dégagement d’hydrogène.'},
  {ox: 'Zn²⁺(aq)', red: 'Zn(s)', E0: -.763, n: 2, forms: ['aq', 'metal'],
    D: [.7e-9, 0], slope: .12, onset: .16, scale: .05,
    basis: 'Branche illustrative. Le dépôt et sa dissolution dépendent de la surface et de la compétition avec le dégagement d’hydrogène.'},
  {ox: 'Al³⁺(aq)', red: 'Al(s)', E0: -1.66, n: 3, forms: ['aq', 'metal'],
    exclusion: 'Le dépôt d’aluminium est hors du modèle aqueux. La dissolution du métal dépend de sa passivation.'}
];
const area = 1e-4;
const layer = 100e-6;
const oxidantTerm = pair => (pair.ox === 'H⁺(aq)' ? '2 ' : '') + pair.ox;
const reductantTerm = pair => (['F⁻(aq)', 'Cl⁻(aq)', 'I⁻(aq)'].includes(pair.red) ? '2 ' : '') + pair.red;
function selectSpecies(id, label, side, chosen) {
  const species = couples.map((pair, index) => ({pair, index}));
  const reducing = side === 'ox';
  species.sort((a, b) => reducing ? b.pair.E0 - a.pair.E0 : a.pair.E0 - b.pair.E0);
  const options = species.map(({pair, index}) => {
    const ox = oxidantTerm(pair);
    const red = reductantTerm(pair);
    const electrons = pair.n + ' e⁻';
    const equation = reducing ? `${ox} + ${electrons} → ${red}` : `${red} → ${ox} + ${electrons}`;
    return `<option value="${index}" ${index === chosen ? 'selected' : ''}>${pair[side]} · ${equation} · E° = ${format(pair.E0, 3)} V</option>`;
  });
  return `<label for="${id}">${label}</label><select id="${id}">${options.join('')}</select><p class="muted" id="${id}-equation"></p>`;
}
function speciesInput(id, form) {
  const control = $(id);
  const usesSlider = form === 'aq' || form === 'gas';
  const unit = form === 'gas' ? 'bar' : 'mmol/L';
  $(id + '-group').hidden = !usesSlider;
  control.disabled = !usesSlider;
  if (control.dataset.form !== form) {
    control.dataset.form = form;
    control.min = form === 'gas' ? .05 : 1;
    control.max = form === 'gas' ? 1 : 50;
    control.step = form === 'gas' ? .05 : 1;
    control.value = form === 'gas' ? 1 : 20;
  }
  read(id, format(+control.value, form === 'gas' ? 2 : 0) + ' ' + unit);
  return +control.value;
}
function branch(pair, side, amount, partnerAmount) {
  const reduction = side === 0;
  const form = pair.forms[side];
  const sign = reduction ? -1 : 1;
  const electronPerReactant = pair.n / (
    (reduction && pair.ox === 'H⁺(aq)') ||
    (!reduction && ['F⁻(aq)', 'Cl⁻(aq)', 'I⁻(aq)'].includes(pair.red)) ? 2 : 1
  );
  const a = form === 'aq' ? amount / 1000 : form === 'gas' ? amount : 1;
  const logActivity = (kind, v) => Math.log(kind === 'aq' ? v / 1000 : kind === 'gas' ? v : 1);
  const other = pair.forms[1 - side];
  const otherStoich = (reduction && pair.n === 2 && ['Cl⁻(aq)', 'I⁻(aq)'].includes(pair.red)) ||
    (!reduction && pair.ox === 'H⁺(aq)') ? 2 : 1;
  const eq = pair.E0 - sign * Vt / pair.n *
    (pair.n / electronPerReactant * Math.log(a) - otherStoich * logActivity(other, partnerAmount));
  const bulk = form === 'gas' ? amount * (reduction ? 45 : .78) : form === 'solid' ? 1.3 : amount;
  const limit = form === 'metal' ? Infinity : 1000 * electronPerReactant * F * area * pair.D[side] * bulk / layer;
  const current = E => {
    const overpotential = sign * (E - eq) - pair.onset;
    const kinetic = pair.scale * Math.expm1(Math.LN10 * Math.max(0, overpotential) / pair.slope);
    return sign * (Number.isFinite(limit) ? kinetic * limit / (kinetic + limit) : kinetic);
  };
  return {current, eq};
}
pages.lab = {
  controls: selectSpecies('ox', 'Oxydant', 'ox', 3) +
    '<div id="oxAmount-group">' + range('oxAmount', 'Concentration ou pression de l’oxydant', 1, 50, 1, 20) + '</div>' +
    selectSpecies('red', 'Réducteur', 'red', 2) +
    '<div id="redAmount-group">' + range('redAmount', 'Concentration ou pression du réducteur', 1, 50, 1, 20) + '</div>' +
    range('E', 'Potentiel de l’électrode de travail', -2, 3.2, .005, .42),
  setup() {
    const diagram = $('redox-diagram');
    const rowPositions = [11.1, 26.6, 42, 50, 58, 66, 74.2, 94.8];
    for (const [index, pair] of couples.entries()) {
      for (const side of ['ox', 'red']) {
        const button = document.createElement('button');
        button.type = 'button';
        button.className = 'diagram-pick ' + side;
        button.style.top = rowPositions[index] + '%';
        button.dataset.side = side;
        button.dataset.index = index;
        button.title = (side === 'ox' ? 'Choisir comme oxydant : ' : 'Choisir comme réducteur : ') + pair[side];
        button.setAttribute('aria-label', button.title);
        button.addEventListener('click', () => {
          $(side).value = index;
          pages.lab.render();
        });
        diagram.append(button);
      }
    }
  },
  render() {
    for (const id of ['ox', 'red']) {
      $(id + '-equation').textContent = $(id).selectedOptions[0].textContent.split(' · ').slice(1).join(' · ');
    }
    for (const button of $('redox-diagram').querySelectorAll('button')) {
      button.setAttribute('aria-pressed', button.dataset.index === $(button.dataset.side).value);
    }
    const ox = couples[value('ox')];
    const red = couples[value('red')];
    const cOx = speciesInput('oxAmount', ox.forms[0]);
    const cRed = speciesInput('redAmount', red.forms[1]);
    const E = value('E');
    read('E', format(E, 3) + ' V / ESH');
    const same = ox === red;
    const cathode = ox.exclusion ? null : branch(ox, 0, cOx, same ? cRed : redoxReference(ox.forms[1]));
    const anode = red.exclusion ? null : branch(red, 1, cRed, same ? cOx : redoxReference(red.forms[0]));
    const contributions = [];
    if (cathode) contributions.push([cathode.current, C.blue, '6 5']);
    if (anode) contributions.push([anode.current, C.red, '6 5']);
    const total = cathode && anode ? x => cathode.current(x) + anode.current(x) : null;
    if (total) contributions.push([total, C.ink]);
    const measured = total && total(E);
    const chartLimit = 12;
    const equilibriumMarks = [];
    if (cathode) equilibriumMarks.push([cathode.eq, 0, C.blue, '']);
    if (anode && (!cathode || Math.abs(cathode.eq-anode.eq) > .001)) equilibriumMarks.push([anode.eq, 0, C.red, '']);
    const reactions = [];
    if (cathode) reactions.push({curve:cathode.current, direction:-1, color:C.blue,
      left:ox.red, right:ox.ox});
    if (anode) reactions.push({curve:anode.current, direction:1, color:C.red,
      left:red.red, right:red.ox});
    plot(contributions, {
      xmin: -2, xmax: 3.2, ymin: -chartLimit, ymax: chartLimit,
      reactions,
      vlines: [[E, gray, '']],
      marks: [...equilibriumMarks, ...(total && Math.abs(measured) <= chartLimit ? [[E, measured, C.ink, '']] : [])]
    });
    legend([
      ...(cathode ? [[C.blue, 'Réduction de ' + ox.ox, true]] : []),
      ...(anode ? [[C.red, 'Oxydation de ' + red.red, true]] : []),
      ...(total ? [[C.ink, 'Somme des deux contributions']] : [])
    ]);
    stats([
      ['Potentiel imposé', format(E, 3) + ' V / ESH'],
      ['Courant des espèces choisies', total ? Math.abs(measured) <= chartLimit ?
        format(measured, 3) + ' mA' : measured > 0 ? '> 12 mA' : '< −12 mA' : 'Indéterminé'],
      ['E° du couple oxydant / réducteur', format(ox.E0, 3) + ' / ' + format(red.E0, 3) + ' V'],
      ['Nernst · couple de l’oxydant (bleu)', cathode ? format(cathode.eq, 3) + ' V / ESH' : '—'],
      ['Nernst · couple du réducteur (rouge)', anode ? format(anode.eq, 3) + ' V / ESH' : '—']
    ]);
    const metal = red.forms[1] === 'metal' && !red.exclusion;
    const messages = [...new Set([ox.exclusion || ox.basis, red.exclusion || red.basis])];
    if (metal) messages.push('Le métal solide est représenté comme un dépôt en contact électrique avec le platine.');
    if (total && Math.abs(measured) > chartLimit) messages.push('Le courant calculé dépasse l’échelle de la figure.');
    $('status').textContent = messages.join(' ');
  }
};
function redoxReference(form) {
  return form === 'aq' ? 1000 : 1;
}

