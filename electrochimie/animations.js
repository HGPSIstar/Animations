
const pages = {};
const Vt = RTF;
const format = (x, digits = 2) => fmt(x, digits).replace('-', '−');
const range = (id, label, min, max, step, value) =>
  `<label for="${id}">${label}</label><output class="value" id="${id}-value" for="${id}"></output><input id="${id}" type="range" min="${min}" max="${max}" step="${step}" value="${value}">`;
const value = id => Number($(id).value);
const read = (id, content) => { $(id + '-value').textContent = content; };
const stats = items => {
  $('stats').innerHTML = items.map(([name, v]) => `<div class="stat">${name}<strong>${v}</strong></div>`).join('');
};
const legend = items => {
  $('legend').innerHTML = items.map(([color, label, dashed]) =>
    `<span><i class="swatch ${dashed ? 'dash' : ''}" style="--c:${color}"></i>${label}</span>`).join('');
};
const plot = (curves, options) => { $('plot').innerHTML = chart(curves, options); };
const gray = '#687e91';

function activate() {
  const page = pages[document.body.dataset.page];
  $('controls').innerHTML = page.controls;
  if (page.setup) page.setup();
  for (const control of $('controls').querySelectorAll('input, select')) {
    control.addEventListener('input', page.render);
  }
  page.render();
}

