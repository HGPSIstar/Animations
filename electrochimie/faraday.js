const resistance = 15;
const shiftA = .85;
const shiftC = -.65;
const voltageShift = shiftA - shiftC;
const zincMolarMass = 65.38;
const minU = 2;
const maxU = 4.7;
const reactionThreshold = Ea0 - Ec0 + voltageShift;
let frame;
let previousTick;
let sweepVoltage;
const productionRate = current => current * zincMolarMass * 3600 / (2 * F);
const efficiency = (zinc, total) => total ? 100 * zinc / total : null;
const sweepSpeed = () => 10 ** value('speed');

function zincOperatingPoint(U) {
  const point = operatingPoint(U - voltageShift, resistance);
  if (!point) return {zinc:0, hydrogen:0, total:0};
  return {zinc:useful(point.Ec), hydrogen:parasitic(point.Ec), total:point.I,
    Ea:point.Ea + shiftA, Ec:point.Ec + shiftC};
}

const performanceSamples = Array.from({length:271}, (_, i) => {
  const U = minU + (maxU - minU) * i / 270;
  return [U, zincOperatingPoint(U)];
});
const rateSamples = performanceSamples.map(([U,p]) => [U,productionRate(p.zinc)]);
const yieldSamples = [[reactionThreshold,100], ...performanceSamples
  .filter(([,p]) => p.total > 0).map(([U,p]) => [U,efficiency(p.zinc,p.total)])];

function drawPerformance(U, p) {
  const yieldAtU = efficiency(p.zinc,p.total);
  const rateAtU = productionRate(p.zinc);
  const maxYield = 100;
  const maxRate = productionRate(limit) / .8;
  const scaleRate = rate => rate * maxYield / maxRate;
  $('performance-plot').innerHTML = chart([], {
    xmin:minU,xmax:maxU,xlabel:'U_AC (V)',vlines:[[U,gray,'']],
    ymin:0,ymax:maxYield,ylabel:'Rendement faradique (%)',clipId:'performance-clip',
    axisColor:C.green,rightAxis:{max:maxRate,ticks:[0,2,4,6,8,10,12],label:'Débit de zinc (mg/h)',color:C.blue},
    series:[[yieldSamples,C.green],[rateSamples.map(([u,rate])=>[u,scaleRate(rate)]),C.blue,'7 4']],
    marks:[[U,scaleRate(rateAtU),C.blue,''],...(yieldAtU === null ? [] : [[U,yieldAtU,C.green,'']])]
  });
  $('performance-values').innerHTML =
    '<div class="stat">Rendement faradique<strong>' + (yieldAtU === null ? 'Indéfini' : format(yieldAtU,1)+' %') +
    '</strong></div><div class="stat">Débit de zinc<strong>' + format(rateAtU,2) + ' mg/h</strong></div>';
}

function stopSweep() {
  cancelAnimationFrame(frame);
  frame = undefined;
  previousTick = undefined;
  $('run').textContent = value('U') >= maxU ? 'Recommencer le balayage' : 'Lancer le balayage';
}
function tick(now) {
  const elapsed = Math.min(.05, (now - (previousTick ?? now)) / 1000);
  previousTick = now;
  sweepVoltage = Math.min(maxU, sweepVoltage + .15 * sweepSpeed() * elapsed);
  $('U').value = sweepVoltage.toFixed(3);
  pages.faraday.render();
  if (sweepVoltage < maxU) frame = requestAnimationFrame(tick);
  else stopSweep();
}

pages.faraday = {
  controls: range('U','Tension imposée U<sub>AC</sub>',minU,maxU,.001,minU) +
    range('speed','Vitesse de balayage',Math.log10(.02),Math.log10(2),'any',0) +
    '<div class="actions"><button type="button" class="primary" id="run">Lancer le balayage</button></div>',
  setup() {
    $('run').addEventListener('click', () => {
      if (frame !== undefined) return stopSweep();
      sweepVoltage = value('U') >= maxU ? minU : value('U');
      $('U').value = sweepVoltage;
      $('run').textContent = 'Mettre en pause';
      pages.faraday.render();
      frame = requestAnimationFrame(tick);
    });
    $('U').addEventListener('input', stopSweep);
  },
  render() {
    const U = value('U');
    const p = zincOperatingPoint(U);
    const yieldAtU = efficiency(p.zinc,p.total);
    read('U', format(U,3)+' V');
    read('speed', '× '+format(sweepSpeed(),3));
    legend([[C.red,'Oxydation anodique'],[C.blue,'Réduction de Zn²⁺'],
      [C.orange,'Courant cathodique total avec H₂',true]]);
    const zincCurve = E => -useful(E - shiftC);
    const totalCurve = E => -cathodic(E - shiftC);
    const hydrogenCurve = E => -parasitic(E - shiftC);
    const anodeCurve = E => anodic(E - shiftA);
    const anodeThreshold = Ea0 + shiftA;
    const cathodeThreshold = Ec0 + shiftC;
    const Ea = p.total ? p.Ea : (anodeThreshold + cathodeThreshold + U) / 2;
    const Ec = p.total ? p.Ec : Ea - U;
    const operatingMarks = [[Ea,p.total,C.red,'A'],[Ec,-p.total,p.hydrogen ? C.orange : C.blue,'C']];
    if (p.hydrogen) operatingMarks.push([Ec,-p.zinc,C.blue,'Zn']);
    plot([[anodeCurve,C.red],
      [totalCurve,C.orange,'7 5'],[zincCurve,C.blue]], {
      xmin:-2.7,xmax:2.7,ymin:-20,ymax:20,
      vlines:[[Ea,C.red,''],[Ec,C.blue,'']], marks:operatingMarks,
      zeroIntervals:p.total ? [] :
        [[cathodeThreshold+U,anodeThreshold,C.red,-9],[cathodeThreshold,anodeThreshold-U,C.blue,9]],
      reactions:[
        {curve:anodeCurve,direction:1,color:C.red,left:'H₂O',right:'O₂'},
        {curve:zincCurve,direction:-1,color:C.blue,left:'Zn',right:'Zn²⁺'},
        {curve:totalCurve,reference:hydrogenCurve,direction:-1,color:C.orange,left:'H₂',right:'H⁺'}
      ]
    });
    stats([['Courant total',format(p.total)+' mA'],['Courant de dépôt du zinc',format(p.zinc)+' mA'],
      ['Courant de formation de H₂',format(p.hydrogen)+' mA'],
      ['Rendement à cette tension',yieldAtU === null ? 'Indéfini' : format(yieldAtU,1)+' %']]);
    $('status').textContent = p.hydrogen ? 'Le zinc est au palier. Le courant supplémentaire forme du dihydrogène.' :
      p.total ? 'Le courant cathodique sert au dépôt de zinc dans ce modèle.' :
        'Courant nul. A et C montrent un choix compatible avec la tension imposée. Les intervalles en tirets indiquent les autres positions possibles.';
    drawPerformance(U, p);
  }
};


