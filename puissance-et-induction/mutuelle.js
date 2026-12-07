'use strict';
const radians = Math.PI / 180;
const turns = 200;
const radius1 = .04;
const quadrature = Array.from({length: 64}, (_, i) => {
  const t = i * 2 * Math.PI / 64;
  return [Math.cos(t), Math.sin(t)];
});

function mutualInductance(z, x, r, theta) {
  const c = Math.cos(theta);
  const s = Math.sin(theta);
  let sum = 0;
  for (const [cu, su] of quadrature) {
    for (const [cv, sv] of quadrature) {
      const dx = x + r * c * cv - radius1 * cu;
      const dy = r * sv - radius1 * su;
      const dz = z - r * s * cv;
      sum += (su * sv * c + cu * cv) / Math.sqrt(dx*dx + dy*dy + dz*dz + 1e-6);
    }
  }
  // Intégrale de Neumann, avec 200 tours superposés par bobine.
  return 1e-7 * turns ** 2 * radius1 * r * (2 * Math.PI / quadrature.length) ** 2 * sum;
}

const curveCache = new Map();
const fieldColor = '#5798ae';

function fieldDirection(z, h) {
  let axial = 0, vertical = 0;
  for (const [cosine] of quadrature) {
    const distanceSquared = z*z + h*h + radius1*radius1 - 2*h*radius1*cosine + 1e-6;
    const weight = 1/(distanceSquared*Math.sqrt(distanceSquared));
    axial += (radius1-h*cosine)*weight;
    vertical += z*cosine*weight;
  }
  const norm = Math.hypot(axial,vertical);
  return [axial/norm,vertical/norm];
}

function traceFieldLine(seed) {
  const step = .001;
  let z = 0, h = seed;
  const half = [[z,h]];
  for (let i=0; i<1800; i++) {
    const [dz,dh] = fieldDirection(z,h);
    const [mz,mh] = fieldDirection(z+step*dz/2,h+step*dh/2);
    const nextZ = z+step*mz;
    const nextH = h+step*mh;
    if (nextZ <= 0) {
      half.push([0,h+(nextH-h)*z/(z-nextZ)]);
      break;
    }
    z = nextZ;
    h = nextH;
    half.push([z,h]);
    if (z>.35 || h>.27) break;
  }
  return [...half.slice(1).reverse().map(([z,h])=>[-z,h]),...half];
}

const fieldLines = [.004,.009,.014,.020,.026,.031,.035].map(traceFieldLine);

function drawField(ctx, project) {
  for (const side of [-1,1]) {
    for (const points of fieldLines) {
      const screen = points.map(([z,h])=>project(side*h,0,z));
      ctx.beginPath();
      ctx.moveTo(...screen[0]);
      for (const point of screen.slice(1)) ctx.lineTo(...point);
      ctx.strokeStyle = fieldColor;
      ctx.lineWidth = 1;
      ctx.stroke();
      const mid = Math.floor(screen.length/2);
      const index = mid + Math.min(Math.floor(mid/3),35);
      const tip = screen[index];
      const previous = screen[index-1];
      const angle = Math.atan2(tip[1]-previous[1],tip[0]-previous[0]);
      for (const sign of [-1,1]) {
        line(ctx,tip,[tip[0]-5*Math.cos(angle+sign*.55),tip[1]-5*Math.sin(angle+sign*.55)],fieldColor);
      }
    }
  }
}

function drawCoils(z, x, r, theta) {
  const {ctx, width, height} = surface('coils');
  const scale = Math.min((width - 32) / .54, (height-32) / .29);
  const project = (a, b, c) => [width * .5 + scale * c, height * .49 - scale * a];
  const fixed = project(0,0,0);
  const foot = project(0,0,z);
  const moving = project(x,0,z);
  drawField(ctx,project);
  ctx.setLineDash([5,4]);
  line(ctx,[14,fixed[1]],[width-14,fixed[1]],colors.grid,1.5);
  line(ctx,foot,moving,colors.orange);
  ctx.setLineDash([]);
  label(ctx,'Axe fixe',14,fixed[1]-8);
  const dimension = Math.min(height-24,Math.max(fixed[1],moving[1])+scale*.055);
  line(ctx,[fixed[0],dimension],[foot[0],dimension],colors.ink);
  for(const p of [fixed,foot]) line(ctx,[p[0],dimension-4],[p[0],dimension+4],colors.ink);
  const dimensionText = 'x = '+fr(z*100)+' cm';
  label(ctx,dimensionText,(fixed[0]+foot[0]-ctx.measureText(dimensionText).width)/2,dimension+17);
  if(Math.abs(x) > .006) label(ctx,'Δh = '+fr(x*100)+' cm',Math.min(foot[0]+8,width-99),(foot[1]+moving[1])/2+4,colors.orange);

  function coil(center, radius, angle, color, number) {
    const [ox, oy, oz] = center;
    const c = Math.cos(angle), s = Math.sin(angle);
    for (const shift of [-.004, 0, .004]) {
      line(ctx,project(ox-radius*c+shift*s,oy,oz+radius*s+shift*c),
        project(ox+radius*c+shift*s,oy,oz-radius*s+shift*c),color,shift === 0 ? 4 : 2);
    }
    const start = project(...center);
    arrow(ctx, start, project(ox + .035*s, oy, oz + .035*c), color, 2.5);
    label(ctx, String(number), start[0] - 5, start[1] - Math.max(19, scale * radius * .86), color);
  }
  coil([0,0,0], radius1, 0, colors.blue, 1);
  coil([x,0,z], r, theta, colors.orange, 2);
}

function drawCurve(id, bounds, unit, fixed, evaluate, current, value) {
  const [min,max] = bounds;
  const key = fixed.join(',');
  if (curveCache.get(id)?.key !== key) {
    const values = Array.from({length: 81}, (_, i) => evaluate(min+(max-min)*i/80)*1000);
    curveCache.set(id,{key,values});
  }
  const {values} = curveCache.get(id);
  const {ctx,width,height} = surface(id);
  const low = Math.min(0,value,...values);
  const high = Math.max(0,value,...values);
  const padding = Math.max(1e-7,(high-low)*.1);
  const left = 57, right = width - 22;
  const px = x => left+(x-min)/(max-min)*(right-left);
  const py = m => 25+(high+padding-m)/(high-low+2*padding)*(height-52);
  line(ctx,[left,py(0)],[right,py(0)],colors.grid);
  line(ctx,[left,17],[left,height-23],colors.grid);
  for (const tick of [min,0,max]) {
    const text = tick+(unit === '°' ? unit : ' '+unit);
    label(ctx,text,Math.max(0,Math.min(px(tick)-ctx.measureText(text).width/2,width-ctx.measureText(text).width)),height-5);
  }
  label(ctx,'M (mH)',0,13);
  if (high > padding) label(ctx,fr(high,5),1,py(high)+4);
  if (low < -padding) label(ctx,fr(low,5),1,py(low)+4);
  label(ctx,'0',left-14,py(0)+4);
  ctx.beginPath();
  ctx.moveTo(px(min),py(values[0]));
  values.slice(1).forEach((m,i)=>ctx.lineTo(px(min+(max-min)*(i+1)/80),py(m)));
  ctx.strokeStyle = colors.blue;
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(px(current),py(value),5,0,2*Math.PI);
  ctx.fillStyle = colors.orange;
  ctx.fill();
}

function update() {
  const distance = Number(byId('distance').value);
  const offset = Number(byId('offset').value);
  const tilt = Number(byId('tilt').value);
  const diameter = Number(byId('diameter').value);
  const radius = diameter / 2000;
  const M = mutualInductance(distance/100,offset/100,radius,tilt*radians);
  byId('distance-val').textContent = fr(distance)+' cm';
  byId('offset-val').textContent = fr(offset)+' cm';
  byId('tilt-val').textContent = tilt+'°';
  byId('diameter-val').textContent = diameter+' mm';
  byId('mutual').textContent = fr(M*1000,5)+' mH';
  byId('flux').textContent = fr(M*1e6,3)+' µWb';
  drawCoils(distance/100,offset/100,radius,tilt*radians);
  const z=distance/100, h=offset/100, t=tilt*radians;
  drawCurve('curve-distance',[-20,20],'cm',[h,radius,t],d=>mutualInductance(d/100,h,radius,t),distance,M*1000);
  drawCurve('curve-offset',[-10,10],'cm',[z,radius,t],y=>mutualInductance(z,y/100,radius,t),offset,M*1000);
  drawCurve('curve-tilt',[-180,180],'°',[z,h,radius],a=>mutualInductance(z,h,radius,a*radians),tilt,M*1000);
}

for (const id of ['distance','offset','tilt','diameter']) byId(id).addEventListener('input',update);
byId('reset').addEventListener('click',()=>{
  byId('distance').value=5;
  byId('offset').value=0;
  byId('tilt').value=0;
  byId('diameter').value=10;
  update();
});
new ResizeObserver(update).observe(byId('coils'));
update();
