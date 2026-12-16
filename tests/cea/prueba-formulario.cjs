// Prueba aislada del formulario y del catálogo. No carga recursos del sitio ni contacta al servidor.
const fs = require('node:fs'),
  path = require('node:path'),
  assert = require('node:assert/strict');
const { JSDOM } = require('jsdom');
const htmlName = 'coinpre-cursos-conduccion.html';
const site = process.argv[2] || path.resolve(__dirname, '../../public_html');
const read = (name) => fs.readFileSync(path.join(site, name), 'utf8');
const pages = path.basename(site) === '.pages-site';
const dom = new JSDOM(read(pages ? 'conduccion/index.html' : htmlName), {
  url: 'https://test.invalid' + (pages ? '/COINPRE-WEB/conduccion/' : '/conduccion'),
  runScripts: 'outside-only'
});
const win = dom.window,
  $ = (s) => win.document.querySelector(s);
win.matchMedia = () => ({ matches: true, addEventListener() {} });
win.HTMLDialogElement.prototype.showModal = function () {
  this.open = true;
};
win.HTMLDialogElement.prototype.close = function () {
  this.open = false;
  this.dispatchEvent(new win.Event('close'));
};
win.Element.prototype.scrollIntoView = function () {};
const requests = [],
  leads = [];
let accept = false;
win.fetch = async (url, params) => {
  requests.push({ headers:params.headers, url, method: params.method, body: JSON.parse(params.body) });
  return { ok: accept, json: async () => ({ ok: accept, message: accept ? 'OK-local' : 'error-local' }) };
};
win.addEventListener('coinpre:lead', (e) => leads.push(e.detail));
const submit = async (form) => {
  form.dispatchEvent(new win.Event('submit', { cancelable: true, bubbles: true }));
  await new Promise((r) => setImmediate(r));
};
(async () => {
  for (const file of ['mail-config', 'coinpre', 'conduccion-datos', 'conduccion'])
    win.eval(read('assets/js/' + file + '.js'));
  const form = $('#cp-enrollment form'),
    inp = form.elements;
  // El cambio de una a dos categorías no debe reemplazar las opciones de los listados.
  const all = (s) => [...win.document.querySelectorAll(s)];
  // El arrastre se simula sobre una H normalizada de 100 por 100.
  const knob = $('.cea-knob');
  const board = $('.cea-board');
  const pointer = (node, type, x, y, device = 'mouse') => {
    const evt = new win.MouseEvent(type, { bubbles: true, cancelable: true, clientX: x, clientY: y });
    Object.assign(evt, { isPrimary: true, pointerId: 1, pointerType: device });
    node.dispatchEvent(evt);
  };
  board.getBoundingClientRect = () => ({ width: 100, height: 100, top: 0, left: 0 });
  knob.setPointerCapture = () => {};
  const shift = (x, y, release = 'pointerup') => {
    pointer(knob, 'pointerdown', parseFloat(knob.style.left), parseFloat(knob.style.top));
    pointer(knob, 'pointermove', x, y);
    pointer(knob, release, x, y);
    pointer(knob, 'lostpointercapture', x, y);
  };
  const gear = () => $('input[name=licencia]:checked')?.value;
  assert.equal(gear(), 'B1');
  const prefix = pages ? '/COINPRE-WEB/' : '/';
  assert.ok($('#cea-photo').getAttribute('src').startsWith(prefix+'assets/'));
  assert.ok($('.cp-courses-list a').getAttribute('href').startsWith(prefix+'conduccion'));
  assert.equal(all('.cea-methods li').length, 8);
  assert.equal(all('.cea-payment-preview li').length, 8);
  assert.equal(all('#cea-office-hours>div').length, 4);
  assert.equal(all('#cea-office-hours .is-today').length, 1);
  assert.match(decodeURIComponent($('[data-help=cita]').href), /RUNT/);
  assert.equal(all('[data-space]').length, 5);
  $('.cea-cover').click();
  assert.ok($('#cea-gallery').open);
  assert.match($('#cea-space-title').textContent, /ilustrativa/);
  $('[data-slide="-1"]').click();
  assert.equal($('#cea-space-title').textContent, 'Vehículos');
  $('#cea-gallery').dispatchEvent(new win.KeyboardEvent('keydown', { key: 'ArrowRight' }));
  assert.equal($('#cea-counter').textContent, '01 / 05');
  $('#cea-gallery .cea-close').click();
  assert.ok(!$('#cea-gallery').open);
  $('[data-extra=R]').click();
  assert.equal($('#cea-next-question').textContent, '¿Quieres subir de categoría?');
  assert.equal($('#cea-next-name').textContent, 'R · Recategorización');
  console.log('OK. Sede, horario, galería, cita VUS, pagos y cierre de recategorización.');
  shift(50, 75);
  assert.equal(gear(), 'RF');
  shift(50, 50, 'pointercancel');
  assert.equal(gear(), 'RF');
  shift(50, 50);
  assert.equal(gear(), undefined);
  assert.equal(knob.textContent, 'N');
  assert.equal(knob.style.top, '50%');
  assert.equal(knob.style.left, '50%');
  assert.equal($('#cea-neutral').hidden, false);
  assert.equal($('.cea-details').hidden, true);
  assert.match(inp.service.value, /Orientación/);
  assert.ok(!decodeURIComponent($('.cp-wa-bubble').href).includes('RF'));
  assert.equal(all('.cea-destinations button').length, 6);
  $('#cea-restore').click();
  assert.equal(gear(), 'RF');
  shift(36, 75);
  assert.equal(gear(), undefined);
  shift(78, 25);
  assert.equal(gear(), 'P');
  shift(-5, 75);
  assert.equal(gear(), undefined);
  all('.cea-destinations button')[2].click();
  assert.equal(gear(), 'C1');
  $('#cea-dual').click();
  shift(50, 50);
  assert.equal(gear(), undefined);
  assert.ok(!inp.service.value.includes('A2'));
  $('#cea-restore').click();
  assert.equal(gear(), 'C1');
  assert.ok(inp.service.value.includes('C1 + A2'));
  $('#cea-dual').click();
  const logo = $('.cea-methods li');
  pointer(logo, 'pointerup', 3, 4, 'touch');
  assert.ok(logo.classList.contains('cea-active'));
  await new Promise((resolve) => win.setTimeout(resolve, 700));
  assert.ok(!logo.classList.contains('cea-active'));
  console.log('OK. Neutro, cambios válidos, cancelación, selección doble recuperada y toque sin pago.');
  for (const code of ['B1', 'A2', 'C1']) {
    $('input[name=licencia][value="' + code + '"]').click();
    $('[data-path=upgrade]').click();
    assert.equal(win.location.hash, '#recategorizacion');
    $('#cea-dual').click();
    assert.equal($('[data-path=first]').getAttribute('aria-pressed'), 'true');
    const expected = code === 'C1' ? 'C1 + A2' : 'B1 + A2';
    assert.equal($('#cea-dual').getAttribute('aria-checked'), 'true');
    assert.ok($('#cea-pay-title').textContent.includes(expected));
    assert.equal(all('#cea-hours dd').length, 6);
    assert.equal(all('#cea-loads dd').length, 6);
    assert.ok($('#cea-next-name').textContent.includes(expected));
    for (const link of all('[data-chat]')) assert.ok(decodeURIComponent(link.href).includes(expected));
    $('main [data-enroll]').click();
    assert.ok(inp.service.value.includes(expected));
    $('#cp-enrollment').close();
    $('#cea-dual').click();
  }
  const codes = win.COINPRE_CEA.courses.map((c) => c.code);
  const chooseOption = (index, code) => {
    $('#cea-select-' + index).click();
    const list = $('#cea-list-' + index);
    assert.ok(!list.hidden);
    assert.equal(list.querySelectorAll('[aria-disabled=true]').length, 1);
    assert.equal(list.querySelectorAll('li b').length, 6);
    const option = list.querySelector('[data-course="' + code + '"]');
    assert.equal(option.getAttribute('aria-disabled'), 'false');
    option.click();
    assert.ok(list.hidden);
  };
  let comparisons = 0;
  for (let i = 0; i < 5; i++) {
    chooseOption(0, codes[i]);
    for (const right of codes.slice(i + 1)) {
      chooseOption(1, right);
      const names = [codes[i], right].map((code) => {
        const c = win.COINPRE_CEA.courses.find((c) => c.code === code);
        return c.label === 'Categoría' ? c.code : c.short.toLowerCase();
      });
      assert.equal($('#cea-pair').textContent, names.join(' y '));
      assert.equal($('#cea-both').hidden, !(i === 0 && ['B1', 'C1'].includes(right)));
      comparisons++;
    }
  }
  assert.equal(comparisons, 15);
  chooseOption(0, 'B1');
  chooseOption(1, 'C1');
  console.log('OK. Tres selecciones conjuntas, quince parejas y listas sin duplicados.');
  for (const { code, name } of win.COINPRE_CEA.courses) {
    $('input[name=licencia][value="' + code + '"]').click();
    assert.equal(
      $('#cea-guide-link').hash,
      ['RF', 'P'].includes(code) ? '#horarios' : code === 'R' ? '#recategorizacion' : '#inscripcion'
    );
    $('main [data-enroll]').click();
    assert.equal($('#cea-medical').hidden, ['RF', 'P'].includes(code));
    assert.equal($('#cea-next-name').textContent, code + ' · ' + name);
    assert.equal(all('#cea-hours dd').length, 3);
    assert.equal(inp.service.value, 'CEA · ' + code + ' · ' + name);
    assert.equal(inp.source.value, htmlName);
    assert.ok(decodeURIComponent($('#cp-enrollment [data-whatsapp]').href).includes(code));
    $('#cp-enrollment').close();
  }
  $('input[name=licencia][value=C1]').click();
  $('main [data-enroll]').click();
  await submit(form);
  assert.equal(requests.length, 0);
  inp.name.value = 'Prueba Local';
  inp.email.value = 'prueba@example.invalid';
  inp.phone.value = '3000000000';
  await submit(form);
  assert.equal(requests.length, 0);
  inp.privacy.checked = inp.terms.checked = true;
  assert.ok(form.checkValidity());
  await submit(form);
  assert.equal(requests.length, 1);
  const { body, url, method } = requests[0];
  assert.equal(method, 'POST');
  if (path.basename(site) === '.pages-site') {
    assert.match(url, /^https:\/\/[a-z0-9]+\.supabase\.co\/functions\/v1\/contact$/);
    assert.ok(requests[0].headers.apikey);
    assert.ok(requests[0].headers.Authorization === 'Bearer '+requests[0].headers.apikey);
  } else {
    assert.equal(url, '/assets/inc/sendemail.php');
    assert.equal(requests[0].headers.apikey, undefined);
  }
  assert.equal(body.source, htmlName);
  assert.equal(body.privacy, '1');
  assert.equal(body.terms, '1');
  assert.equal(body.service, inp.service.value);
  assert.ok(body.service.includes('C1'));
  assert.ok(body.request_id);
  assert.equal($('.cp-status').textContent, 'error-local');
  assert.equal(inp.name.value, 'Prueba Local');
  accept = true;
  await submit(form);
  assert.equal(requests[1].body.request_id, body.request_id);
  assert.equal($('.cp-status').textContent, 'OK-local');
  assert.equal(inp.name.value, '');
  assert.equal(inp.service.value, body.service);
  assert.equal(leads.filter((l) => l.event === 'form_success' && l.service === body.service).length, 1);
  assert.ok(!JSON.stringify(leads).includes('@example.invalid'));
  console.log(
    'OK. Solicitud de las 6 opciones, bloqueo sin datos y sin consentimientos, error, reintento con el mismo identificador, exito, reinicio y evento sin correo. Sin red.'
  );
  const c = win.COINPRE_CEA.courses.find((c) => c.code === 'B1');
  Object.assign(c, {
    price: 10,
    validThrough: '2000-01-23',
    tuition: 1,
    deposit: 1,
    promotion: { text: 'TEST-OFFER', validThrough: '2000-01-01' },
    paymentTerms: 'TEST-TERMS',
    hours: { practice: 2, theory: 3, workshop: 1 },
  });
  const update = () => {
    $('input[name=licencia][value=C1]').click();
    $('input[name=licencia][value=B1]').click();
  };
  update();
  assert.match($('#cea-price').textContent, /Consultar/);
  assert.ok(!$('#cea-quote').textContent.includes('TEST-'));
  c.validThrough = '2099-02-31';
  update();
  assert.match($('#cea-price').textContent, /Consultar/);
  c.validThrough = '2099-02-28';
  update();
  assert.ok($('#cea-price').textContent.includes('10'));
  assert.deepEqual(
    all('#cea-loads dd')
      .map((e) => e.textContent)
      .join(','),
    '3 h,2 h,1 h'
  );
  assert.equal($('#cea-price').textContent, $('#cea-tariff').textContent);
  win.COINPRE_CEA.combinedRates.B1.price = 20;
  $('#cea-dual').click();
  assert.ok($('#cea-tariff').textContent.includes('20'));
  $('#cea-dual').click();
  assert.ok($('#cea-quote').textContent.includes('TEST-TERMS'));
  assert.ok(!$('#cea-quote').textContent.includes('TEST-OFFER'));
  c.promotion.validThrough = c.validThrough;
  update();
  assert.ok($('#cea-quote').textContent.includes('TEST-OFFER'));
  $('#cea-diff').click();
  assert.ok($('#cea-results').textContent.includes('2 h'));
  console.log(
    'OK. Valores de prueba solo en memoria, vencimiento, fecha invalida, condiciones y horas en el comparador.'
  );
})()
  .catch((e) => {
    console.error(e);
    process.exitCode = 1;
  })
  .finally(() => dom.window.close());
