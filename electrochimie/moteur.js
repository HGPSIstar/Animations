'use strict';
const F=96485.33212,R=8.314462618,T=298.15,RTF=R*T/F;
const C={red:'#b94b4b',blue:'#286db3',green:'#198754',ink:'#284155',orange:'#d48225',purple:'#983f9f'};
const $=id=>document.getElementById(id),clamp=(x,a,b)=>Math.max(a,Math.min(b,x)),exp=x=>Math.exp(clamp(x,-100,100));
const fmt=(v,n=2)=>Number.isFinite(v)?(Math.abs(v)<.5*10**-n?0:v).toFixed(n).replace('.',','):'—';
const num=v=>Math.abs(v)<.001&&v!==0?v.toExponential(2).replace('.',','):fmt(v,3);
function electrode(E,{E0=.4,n=1,cO=25,cR=25,k=2e-4,D=7e-10,delta=1e-4}={}){
 const ko=k*exp(.5*n*(E-E0)/RTF),kc=k*exp(-.5*n*(E-E0)/RTF);
 const flux=(ko*cR-kc*cO)/(1+(ko+kc)*delta/D),Rs=Math.max(0,cR-flux*delta/D),Os=Math.max(0,cO+flux*delta/D);
 return {j:n*F*flux,ja:n*F*ko*Rs,jc:-n*F*kc*Os,Rs,Os,flux,eq:E0+RTF/n*Math.log(cO/cR),limA:n*F*D*cR/delta,limC:-n*F*D*cO/delta};
}
function text(x,y,s,color=C.ink,cls=''){s=String(s).replace(/_([A-Za-z]+)/g,'<tspan baseline-shift="sub" font-size="75%">$1</tspan>');return `<text x="${x}" y="${y}" fill="${color}" style="fill:${color}" class="${cls}">${s}</text>`}
function line(x,y,X,Y,color=C.ink,dash=''){return `<path d="M${x},${y}L${X},${Y}" fill="none" stroke="${color}" stroke-width="2" ${dash?`stroke-dasharray="${dash}"`:''}/>`}
function arrow(x,y,X,Y,color=C.ink){let dx=X-x,dy=Y-y,L=Math.hypot(dx,dy);if(L<1)return '';let ux=dx/L,uy=dy/L;return line(x,y,X,Y,color)+`<path d="M${X-10*ux+4*uy},${Y-10*uy-4*ux}L${X},${Y}L${X-10*ux-4*uy},${Y-10*uy+4*ux}" fill="none" stroke="${color}" stroke-width="2"/>`}
function circle(x,y,s,color=C.blue){return `<circle cx="${x}" cy="${y}" r="12" fill="white" stroke="${color}" stroke-width="2"/>`+text(x,y+6,s,color,'small')}
function path(points,color,dash=''){return `<path class="curve" stroke="${color}" ${dash?`stroke-dasharray="${dash}"`:''} d="${points.map(([x,y],i)=>(i?'L':'M')+x.toFixed(2)+','+y.toFixed(2)).join('')}"/>`}
function chart(curves,{xmin=-1,xmax=1,ymin=-1,ymax=1,xlabel='E (V / ESH)',ylabel='i (mA)',xdigits=2,marks=[],vlines=[],points=[],zeroIntervals=[],reactions=[],series=[],clipId='plotclip',axisColor=C.ink,rightAxis}={}){
 const X=x=>75+(x-xmin)/(xmax-xmin)*690,Y=y=>355-(y-ymin)/(ymax-ymin)*300;
 let s=`<defs><clipPath id="${clipId}"><rect x="75" y="${rightAxis ? 50 : 55}" width="690" height="${rightAxis ? 305 : 300}"/></clipPath></defs>`;
 for(let j=0;j<=5;j++){let x=xmin+(xmax-xmin)*j/5,y=ymin+(ymax-ymin)*j/5;s+=line(X(x),55,X(x),355,'#e5ecf1')+line(75,Y(y),765,Y(y),'#e5ecf1')+text(X(x),382,fmt(x,xdigits),C.ink,'small').replace('<text','<text text-anchor="middle"')+text(7,Y(y)+5,fmt(y,rightAxis ? 0 : 2),axisColor,'small')}
 s+=line(75,355,765,355)+line(75,55,75,355,axisColor)+text(765,415,xlabel).replace('<text','<text text-anchor="end"')+text(12,25,ylabel,axisColor);
 if(rightAxis){
   s+=line(765,55,765,355,rightAxis.color)+
     text(807,25,rightAxis.label,rightAxis.color).replace('<text','<text text-anchor="end"');
   for(const tick of rightAxis.ticks){
     const y=355-300*tick/rightAxis.max;
     s+=line(765,y,773,y,rightAxis.color)+text(779,y+5,fmt(tick,0),rightAxis.color,'small');
   }
 }
 if(ymin<0&&ymax>0)s+=line(75,Y(0),765,Y(0),'#8699a9');
 s+=`<g clip-path="url(#${clipId})">`;
 for(const [fn,col,dash,from=xmin,to=xmax] of curves){let pts=[];for(let k=0;k<=500;k++){let x=from+(to-from)*k/500;pts.push([X(x),Y(clamp(fn(x),ymin-10*(ymax-ymin),ymax+10*(ymax-ymin)))])}s+=path(pts,col,dash)}
 for(const [x,col,lab] of vlines)s+=line(X(x),55,X(x),355,col,'5 5')+text(X(x)+5,75,lab,col,'small label');
 for(const [start,end,color,offset] of zeroIntervals){
   const y=Y(0)+offset;
   s+=line(X(start),y,X(end),y,color,'4 3')+
     line(X(start),y-4,X(start),y+4,color)+line(X(end),y-4,X(end),y+4,color);
 }
 for(const [x,y,col,lab] of marks)s+=`<circle cx="${X(x)}" cy="${Y(y)}" r="5" fill="${col}"/>`+text(X(x)+10,Y(y)-10,lab,col,'small label');
 for(const [x,y] of points)s+=`<circle cx="${X(x)}" cy="${Y(y)}" r="3" fill="${C.ink}"/>`;
 for(const [samples,color,dash] of series){
   if(samples.length>1)s+=path(samples.map(([x,y])=>[X(x),Y(y)]),color,dash);
   const last=samples.at(-1);
   if(last)s+=`<circle cx="${X(last[0])}" cy="${Y(last[1])}" r="4" fill="${color}"/>`;
 }
 s+='</g>';
 for(const {curve,direction,left,right,color,reference=curve,at} of reactions){
   const bound=direction<0?Math.max(ymin,reference(xmin)):Math.min(ymax,reference(xmax));
   const level=bound*.46;
   if(Math.sign(level)!==direction)continue;
   let lo=xmin,hi=xmax;
   for(let i=0;i<32;i++){
     const x=(lo+hi)/2;
     if(reference(x)<level)lo=x;else hi=x;
   }
   const potential=at ?? (lo+hi)/2;
   const crossing=X(potential),y=Y(curve(potential));
   const start=Math.max(22,crossing-29),end=Math.min(798,crossing+29);
   s+=direction<0?arrow(end,y,start,y,color):arrow(start,y,end,y,color);
   s+=text(start-5,y,left,color,'small label').replace('<text','<text text-anchor="end" dominant-baseline="central"');
   s+=text(end+5,y,right,color,'small label').replace('<text','<text dominant-baseline="central"');
 }
 return s;
}

