'use strict';
const fr = (value, digits = 1) => value.toLocaleString('fr-FR', {maximumFractionDigits: digits});
const byId = id => document.getElementById(id);
const colors = {ink:'#182b3d', grid:'#cbd9e5', blue:'#236aa0', purple:'#784d9c', green:'#217650', orange:'#a65418'};

function surface(id) {
  const canvas = byId(id);
  const {width, height} = canvas.getBoundingClientRect();
  const scale = devicePixelRatio || 1;
  canvas.width = Math.round(width * scale);
  canvas.height = Math.round(height * scale);
  const ctx = canvas.getContext('2d');
  ctx.scale(scale, scale);
  ctx.font = '13px system-ui';
  ctx.lineJoin = 'round';
  return {ctx, width, height};
}

function line(ctx, a, b, color, width = 1) {
  ctx.beginPath();
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.moveTo(...a);
  ctx.lineTo(...b);
  ctx.stroke();
}

function arrow(ctx, a, b, color, width = 2) {
  const angle = Math.atan2(b[1] - a[1], b[0] - a[0]);
  if (Math.hypot(b[0] - a[0], b[1] - a[1]) < 2) return;
  line(ctx, a, b, color, width);
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(...b);
  for (const side of [-1, 1]) {
    ctx.lineTo(b[0] - 9 * Math.cos(angle + side * .45), b[1] - 9 * Math.sin(angle + side * .45));
  }
  ctx.fill();
}

function label(ctx, text, x, y, color = colors.ink) {
  ctx.fillStyle = color;
  ctx.fillText(text, x, y);
}
