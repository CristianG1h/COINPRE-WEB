// Simulación sin red. JSDOM no carga recursos externos. Las etiquetas solo escriben en la cola local.
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const { JSDOM } = require('jsdom');
const site = path.resolve(__dirname, '../../public_html');
const read = (name) => fs.readFileSync(path.join(site, name), 'utf8');
const page = 'coinpre-cursos-conduccion.html';
for (const consent of ['none', 'analytics', 'all']) {
  const dom = new JSDOM(read(page), { url: 'https://local.invalid/conduccion', runScripts: 'outside-only' });
  const win = dom.window;
  const doc = win.document;
  const $ = (s) => doc.querySelector(s);
  win.matchMedia = () => ({ matches: true, addEventListener() {} });
  win.Element.prototype.scrollIntoView = function () {};
  win.fetch = () => {
    throw Error('Red bloqueada');
  };
  win.Date = class extends Date {
    constructor(...args) {
      super(...(args.length ? args : ['2027-01-01T04:59:55Z']));
    }
  };
  for (const name of ['coinpre-tracking', 'coinpre', 'refinements', 'conduccion-datos', 'conduccion'])
    win.eval(read('assets/js/' + name + '.js'));
  assert.equal($('[data-cp-year]').textContent, '2026');
  win.Date = class extends Date {
    constructor(...args) {
      super(...(args.length ? args : ['2027-01-01T05:00:01Z']));
    }
  };
  win.dispatchEvent(new win.Event('pageshow'));
  assert.equal($('[data-cp-year]').textContent, '2027');
  doc.dispatchEvent(new win.Event('DOMContentLoaded'));
  assert.equal(doc.querySelectorAll('script[src*="googletagmanager"]').length, 0);
  $('[data-cp-choice="' + consent + '"]').click();
  assert.equal(doc.querySelectorAll('script[src*="googletagmanager"]').length, consent === 'none' ? 0 : 1);
  doc.addEventListener('click', (e) => e.preventDefault(), true);
  $('#cea-dual').click();
  $('.cea-details [data-whatsapp]').click();
  $('.cea-pair-question a').click();
  for (let i = 0; i < 2; i++)
    win.dispatchEvent(
      new win.CustomEvent('coinpre:lead', {
        detail: {
          event: 'form_success',
          page,
          service: 'dato-de-prueba',
          request_id: 'prueba-local',
        },
      })
    );
  const events = win.dataLayer.filter((args) => args[0] === 'event');
  assert.equal(events.filter((args) => args[1] === 'whatsapp_click').length, consent === 'none' ? 0 : 2);
  assert.equal(events.filter((args) => args[1] === 'generate_lead').length, consent === 'none' ? 0 : 1);
  assert.equal(events.filter((args) => args[1] === 'conversion').length, consent === 'all' ? 3 : 0);
  assert.doesNotMatch(JSON.stringify(events), /dato-de-prueba|B1|wa\.me/);
  console.log('OK. Año en Bogotá y eventos locales con consentimiento', consent);
  dom.window.close();
}
