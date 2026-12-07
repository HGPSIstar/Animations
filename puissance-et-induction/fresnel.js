'use strict';
const voltage = 400 / Math.sqrt(3);
const omega = 2 * Math.PI * 50;
const coneSlope = Math.tan(Math.acos(.9));
let playing = false;
let frame = 0;
let previousTime;
let animationRequest;
let diagramRange = 16;
let phaseAngle = 0;

function compensation(resistance, inductance, capacity) {
  const xl = omega * inductance / 1000;
  const c = capacity * 1e-6;
  const enabled = c > 0;
  const z2 = resistance**2 + xl**2;
  const real = voltage*resistance/z2;
  const loadY = -voltage*xl/z2;
  const capY = enabled ? voltage*omega*c : 0;
  const reactive = loadY+capY;
  const current = Math.hypot(real,reactive);
  return {enabled, current, factor:real/current, angle:-Math.atan2(reactive,real),
    power:voltage*real, real, loadY, capY};
}

function drawFixed(model, zoom) {
  const {ctx,width,height} = surface('vectors');
  const origin = [31,height*.5];
  const totalY = model.loadY+model.capY;
  const peak = Math.max(Math.abs(model.loadY),Math.abs(totalY),model.real);
  if (peak > diagramRange) diagramRange *= 2**Math.ceil(Math.log2(peak/diagramRange));
  const scale = zoom*Math.min(width-origin[0]-57,height*.5-30)/diagramRange;
  const xy = (x,y) => [origin[0]+x*scale,origin[1]-y*scale];
  const coneX = Math.min(width-origin[0]-20,(origin[1]-35)/coneSlope)/scale;
  const upper = xy(coneX,coneSlope*coneX);
  const lower = xy(coneX,-coneSlope*coneX);
  ctx.beginPath();
  ctx.moveTo(...origin);
  ctx.lineTo(...upper);
  ctx.lineTo(...lower);
  ctx.closePath();
  ctx.fillStyle = '#e7f4eb';
  ctx.fill();
  ctx.setLineDash([5,4]);
  line(ctx,origin,upper,colors.green);
  line(ctx,origin,lower,colors.green);
  ctx.setLineDash([]);
  const limit = fr(Math.atan(coneSlope)*180/Math.PI,2)+'°';
  label(ctx,'−'+limit,upper[0]-51,upper[1]-8,colors.green);
  label(ctx,'+'+limit,lower[0]-51,lower[1]+16,colors.green);
  label(ctx,'cos φ ≥ 0,90',upper[0]-98,origin[1]-18,colors.green);
  line(ctx,[origin[0],14],[origin[0],height-18],colors.grid);
  line(ctx,[12,origin[1]],[width-15,origin[1]],colors.grid);
  const unit = 'A';
  const ruler = diagramRange/(2*zoom);
  const rulerX = 14, rulerY = height-22, rulerEnd = rulerX+ruler*scale;
  line(ctx,[rulerX,rulerY],[rulerEnd,rulerY],colors.ink,1.5);
  for (const x of [rulerX,rulerEnd]) line(ctx,[x,rulerY-3],[x,rulerY+3],colors.ink);
  label(ctx,fr(ruler,2)+' '+unit,rulerX,rulerY+16);
  arrow(ctx,origin,[origin[0]+56,origin[1]],colors.ink);
  label(ctx,'U (réf.)',origin[0]+5,origin[1]-11);
  const load = xy(model.real,model.loadY);
  const tip = xy(model.real,totalY);
  arrow(ctx,origin,load,colors.blue,3);
  label(ctx,'Iᴿᴸ',load[0]+7,load[1]+12,colors.blue);
  if (model.enabled) {
    arrow(ctx,load,tip,colors.orange,3);
    label(ctx,'Iᶜ',tip[0]+7,(load[1]+tip[1])/2,colors.orange);
  }
  if (!model.enabled) ctx.setLineDash([5,4]);
  arrow(ctx,origin,tip,colors.green,model.enabled ? 3 : 2);
  ctx.setLineDash([]);
  label(ctx,'I',tip[0]+7,tip[1]-7,colors.green);
  const angle = Math.atan2(-totalY,model.real);
  ctx.beginPath();
  ctx.strokeStyle = colors.green;
  ctx.lineWidth = 1.5;
  ctx.arc(...origin,29,0,angle,angle<0);
  ctx.stroke();
  if (Math.abs(angle) > .1) label(ctx,'φ',origin[0]+34,origin[1]+(angle>0?16:-9),colors.green);
}

function drawCircuit(model, resistance, inductance, capacity) {
  const {ctx,width,height} = surface('circuit');
  const x0 = 29, x1 = width-48, top = height*.27, bottom = height*.73;
  const mid = (top+bottom)/2;
  const wire = (a,b,color=colors.ink) => line(ctx,a,b,color,2);
  wire([x0,top],[x0,mid-13]);
  wire([x0,mid+13],[x0,bottom]);
  wire([x0,bottom],[x1,bottom]);
  ctx.beginPath();
  ctx.arc(x0,mid,13,0,2*Math.PI);
  ctx.strokeStyle=colors.ink;
  ctx.stroke();
  label(ctx,'~',x0-5,mid+4);
  arrow(ctx,[x0-17,mid+16],[x0-17,mid-16],colors.ink);
  label(ctx,'U',x0-23,mid-22);
  label(ctx,'231 V par phase · 50 Hz',12,bottom+25);
  label(ctx,'R = '+fr(resistance)+' Ω  ·  L = '+fr(inductance,2)+' mH',12,bottom+48);
  if(model.enabled) label(ctx,'C = '+fr(capacity)+' µF',12,bottom+69,colors.orange);
  const capX=(x0+x1)/2, ry=mid-24, ly=mid+23;
  wire([x0,top],[x1,top]);
  const arrowX = x0 + (x1-x0)*.26;
  arrow(ctx,[arrowX-14,top],[arrowX+14,top],colors.green,2.5);
  label(ctx,'I',arrowX-3,top-10,colors.green);
  wire([x1,top],[x1,ry-11]);
  ctx.strokeStyle=colors.blue;
  ctx.strokeRect(x1-7,ry-11,14,22);
  wire([x1,ry+11],[x1,ly-16]);
  wire([x1,ly+16],[x1,bottom]);
  ctx.beginPath();
  ctx.strokeStyle=colors.blue;
  for(let i=0;i<4;i++) ctx.arc(x1,ly-12+i*8,4,-Math.PI/2,Math.PI/2);
  ctx.stroke();
  label(ctx,'R',x1+12,ry+4,colors.blue);
  label(ctx,'L',x1+12,ly+4,colors.blue);
  if (model.enabled) {
    wire([capX,top],[capX,mid-5]);
    wire([capX-10,mid-5],[capX+10,mid-5],colors.orange);
    wire([capX-10,mid+5],[capX+10,mid+5],colors.orange);
    wire([capX,mid+5],[capX,bottom]);
    label(ctx,'C',capX+15,mid+4,colors.orange);
  }
}

function drawRotation() {
  const degrees = Number(byId('time').value);
  byId('time-val').textContent = fr(20*degrees/360,1)+' ms';
  const {ctx,width,height} = surface('signals');
  const center = [width*.22,height*.52];
  const radius = Math.min(width*.18,height*.32);
  const angle = degrees*Math.PI/180;
  const left = width*.43, right = width-46;
  const baseline = center[1];
  line(ctx,[center[0]-radius,baseline],[center[0]+radius,baseline],colors.grid);
  line(ctx,[center[0],baseline-radius],[center[0],baseline+radius],colors.grid);
  line(ctx,[left,baseline],[right,baseline],colors.grid);
  line(ctx,[left,baseline-radius],[left,baseline+radius],colors.grid);
  label(ctx,'Vecteurs tournants',14,20);
  label(ctx,'Signaux en fonction du temps',left,20);
  label(ctx,'0',left,baseline+radius+19);
  label(ctx,'10', (left+right)/2-7,baseline+radius+19);
  label(ctx,'20 ms',right-10,baseline+radius+19);
  const cursor = left+(right-left)*degrees/360;
  line(ctx,[cursor,baseline-radius],[cursor,baseline+radius],colors.grid);
  for (const [shift,color,vector,signal] of [[0,colors.ink,'U','u(t)'],[phaseAngle,colors.green,'I','i(t)']]) {
    const phase = angle-shift;
    const tip = [center[0]+radius*Math.cos(phase),baseline-radius*Math.sin(phase)];
    arrow(ctx,center,tip,color,2.5);
    label(ctx,vector,tip[0]+4,tip[1]+(vector==='U'?-6:15),color);
    ctx.setLineDash([4,4]);
    line(ctx,tip,[tip[0],baseline],color);
    ctx.setLineDash([]);
    for(let i=1;i<=100;i++) {
      const point = j => [left+(right-left)*j/100,baseline-radius*Math.cos(j*2*Math.PI/100-shift)];
      line(ctx,point(i-1),point(i),color,1.6);
    }
    label(ctx,signal,right+6,baseline-radius*Math.cos(shift)+(vector==='U'?-5:13),color);
    ctx.beginPath();
    ctx.arc(cursor,baseline-radius*Math.cos(phase),4,0,2*Math.PI);
    ctx.fillStyle=color;
    ctx.fill();
  }
}

function update() {
  const capacity = Number(byId('cap').value);
  const resistance = Number(byId('resistance').value);
  const inductance = Number(byId('inductance').value);
  const model = compensation(resistance,inductance,capacity);
  phaseAngle = model.angle;
  const zoom = Number(byId('zoom').value);
  const phase = model.angle*180/Math.PI;
  byId('zoom-val').textContent = '×'+fr(zoom);
  byId('legend-cap').hidden = !model.enabled;
  byId('resistance-val').textContent = fr(resistance,2)+' Ω';
  byId('inductance-val').textContent = fr(inductance)+' mH';
  byId('cap-val').textContent = model.enabled ? fr(capacity)+' µF' : 'Sans condensateur';
  byId('factor').textContent = fr(model.factor,4);
  byId('phase').textContent = fr(phase)+'°';
  byId('current').textContent = fr(model.current,2)+' A';
  byId('loss').textContent = fr(3*.5*model.current**2)+' W';
  byId('active-power').textContent = fr(3*model.power)+' W';
  byId('reactive-power').textContent = fr(3*voltage*model.capY/1000,2)+' kvar';
  const status = model.factor >= .9 ? 'Dans le cône' : 'Hors du cône';
  const regime = Math.abs(phase)<.05 ? 'courant et tension en phase à la résolution du curseur' :
    phase>0 ? 'courant en retard' : 'courant en avance';
  byId('status').textContent = status+' · '+regime;
  drawCircuit(model,resistance,inductance,capacity);
  drawFixed(model,zoom);
  drawRotation();
}

function animate(now) {
  if (previousTime !== undefined) {
    const time = byId('time');
    frame = (frame + (now-previousTime)*.09) % 360;
    time.value = Math.round(frame);
    drawRotation();
  }
  previousTime = now;
  if (playing) animationRequest = requestAnimationFrame(animate);
}

function setPlaying(value) {
  const wasPlaying = playing;
  playing = value;
  byId('play').textContent = playing ? 'Pause' : 'Lecture';
  byId('play').setAttribute('aria-pressed',String(playing));
  if (playing && !wasPlaying) {
    previousTime = undefined;
    frame = Number(byId('time').value);
    animationRequest = requestAnimationFrame(animate);
  }
  if (!playing && wasPlaying) cancelAnimationFrame(animationRequest);
}

for(const id of ['cap','inductance','resistance','zoom']) byId(id).addEventListener('input',update);
byId('time').addEventListener('input',()=>{setPlaying(false);drawRotation();});
byId('play').addEventListener('click',()=>setPlaying(!playing));
byId('reset').addEventListener('click',()=>{
  byId('cap').value=25.7;
  byId('resistance').value=17.84;
  byId('inductance').value=39.64;
  byId('zoom').value=1;
  diagramRange=16;
  update();
});
new ResizeObserver(update).observe(byId('vectors'));
update();
