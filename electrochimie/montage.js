
const measuredPoints = new Map();
const montageMin = -1.2;
const montageMax = 2;
const referencePotential = .24;
const referenceNotation = 'E<tspan baseline-shift="sub" font-size="75%">/ECS</tspan>';
let sweepTimer;
let sweepComplete = false;

function simulatedCurrent(U) {
  const redox = .1 * electrode(U + referencePotential).j;
  const water = 3 * (Math.max(0, U - 1.6) / .4) ** 2 -
    3 * (Math.max(0, -.95 - U) / .25) ** 2;
  return redox + water;
}
const peakCurrent = Math.max(Math.abs(simulatedCurrent(montageMin)), Math.abs(simulatedCurrent(montageMax)));

function drawMontage(U, current) {
  const centered = (x,y,label,color=C.ink) =>
    text(x,y,label,color,'small').replace('<text','<text text-anchor="middle"');
  const currentHead = (x,y,down,color) =>
    `<path d="M${x},${y}l-5,${down ? -9 : 9}h10z" fill="${color}"/>`;
  let scene = '<path d="M155 247H685V323H155Z" fill="#edf4f9"/>' +
    '<path d="M155 225V323H685V225" fill="none" stroke="#687e91" stroke-width="2"/>' +
    line(155,247,685,247,'#a5bacb','5 5');
  for (const [x,label] of [[220,'ECS'],[420,'ET'],[620,'CE']]) {
    scene += `<rect x="${x-8}" y="215" width="16" height="84" fill="#ccd8e0" stroke="#284155"/>` +
      centered(x,347,label);
  }
  // The reference connects to ET through V. The generator and A close ET–CE.
  scene += line(220,215,220,140)+line(220,140,308,140)+circle(320,140,'')+centered(320,146,'V')+
    line(332,140,420,140)+line(420,215,420,66)+line(420,66,505,66)+circle(520,66,'')+
    line(510,66,530,66)+line(535,66,620,66)+line(620,66,620,150)+circle(620,162,'')+
    centered(620,168,'A')+line(620,174,620,215);

  scene += arrow(228,112,413,112,C.green)+
    centered(320,100,referenceNotation+' = E − E_ECS = '+format(U,3)+' V',C.green)+
    arrow(607,39,433,39,C.blue)+centered(520,26,'U ajustée par le potentiostat',C.blue)+
    currentHead(220,192,true,gray)+text(117,185,'i_ref = 0',gray,'small')+
    currentHead(620,133,false,C.orange)+text(639,168,'i = '+format(current,3)+' mA',C.orange,'small')+
    currentHead(420,191,true,C.orange)+text(434,189,'i',C.orange,'small');
  if (Math.abs(current) >= .0005) {
    const length = 148 * Math.abs(current) / peakCurrent;
    const direction = Math.sign(current);
    const start = 520 - direction * length / 2;
    const tip = 520 + direction * length / 2;
    const head = Math.min(10, length / 2);
    const back = tip - direction * head;
    scene += line(start,279,tip,279,C.orange) +
      `<path d="M${back},${279-head*.4}L${tip},279L${back},${279+head*.4}" fill="none" stroke="${C.orange}" stroke-width="2"/>` +
      centered(520,269,'Courant dans la solution',C.orange);
  }
  $('scene').innerHTML = scene;
}

pages.montage = {
  controls: range('U','Consigne E<sub>/ECS</sub> = E − E<sub>ECS</sub>',montageMin,montageMax,.005,-1.2) +
    '<div class="actions"><button type="button" class="primary" id="sweep">Balayage automatique</button>' +
    '</div><label class="check"><input type="checkbox" id="show-curve"> Afficher la courbe de référence</label>',
  setup() {
    const stopSweep = () => {
      clearInterval(sweepTimer);
      sweepTimer = undefined;
      $('U').disabled = false;
      $('sweep').textContent = sweepComplete ? 'Recommencer le balayage' : 'Balayage automatique';
    };
    const record = () => {
      const U = value('U');
      measuredPoints.set(U, simulatedCurrent(U));
    };
    $('sweep').addEventListener('click', () => {
      const wasRunning = sweepTimer !== undefined;
      sweepComplete = false;
      measuredPoints.clear();
      $('U').value = montageMin;
      if (wasRunning) {
        stopSweep();
        pages.montage.render();
        return;
      }
      $('U').disabled = true;
      $('sweep').textContent = 'Arrêter et remettre à zéro';
      sweepTimer = setInterval(() => {
        $('U').value = Math.min(montageMax, Math.round((value('U') + .05) * 1000) / 1000);
        record();
        if (value('U') >= montageMax) {
          sweepComplete = true;
          stopSweep();
        }
        pages.montage.render();
      }, 300);
      record();
      pages.montage.render();
    });
  },
  render() {
    const U = value('U');
    const current = simulatedCurrent(U);
    const show = $('show-curve').checked;
    read('U',format(U,3)+' V');
    drawMontage(U,current);
    plot(show ? [[simulatedCurrent,gray,'5 5']] : [], {
      xmin:montageMin, xmax:montageMax, ymin:-5.5, ymax:5.5,
      xlabel:referenceNotation+' = E − E_ECS (V)',
      marks:[[U,current,C.orange,'']], points:[...measuredPoints]
    });
    legend([[C.orange,'Mesure en cours'],[C.ink,'Points relevés'],...(show ? [[gray,'Courbe de référence',true]] : [])]);
    stats([
      ['Potentiel E<sub>/ECS</sub>',format(U,3)+' V'],
      ['Courant à ET',format(current,3)+' mA'],
      ['Points relevés',measuredPoints.size]
    ]);
    $('status').innerHTML = 'E désigne le potentiel de l’électrode de travail. Le potentiostat mesure E<sub>/ECS</sub> = E − E<sub>ECS</sub> et ajuste la tension U du générateur dans le circuit ET–CE pour atteindre la consigne. Les flèches orange indiquent le sens positif de i, vers ET et de CE vers l’ampèremètre.';
  }
};

