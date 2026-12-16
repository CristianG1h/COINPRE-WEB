/* Interacciones exclusivas de la página del CEA. El envío y la medición siguen
   a cargo de coinpre.js y coinpre-tracking.js. */
(() => {
  'use strict';
  const siteRoot = document.documentElement.dataset.root || '/';
  const { courses, combinedRates, officeHours, spaces, journeys } = window.COINPRE_CEA;
  const $ = (selector) => document.querySelector(selector);
  const all = (selector) => [...document.querySelectorAll(selector)];
  // Una única lista de medios para la ficha, el comparador y la sección de pagos.
  const paymentList = $('.cea-methods ul');
  const methods = [...paymentList.children].map(
    (item) => item.querySelector('img')?.alt || item.textContent.trim().replace(/\s+/g, ' ')
  );
  $('.cea-payment-preview').prepend(paymentList.cloneNode(true));
  const byCode = Object.fromEntries(courses.map((course) => [course.code, course]));
  const board = $('.cea-board');
  const knob = $('.cea-knob');
  const gears = all('.cea-gear input');
  const tabs = all('.cea-tabs button');
  const selectors = all('.cea-select');
  const dialog = $('#cp-enrollment');
  const service = dialog.querySelector('[name=service]');
  const form = dialog.querySelector('form');
  const wa = $('.cp-wa-bubble');
  const phoneUrl = wa.href.split('?')[0];
  const reduced = matchMedia('(prefers-reduced-motion:reduce)');
  // Los toques breves también tienen respuesta. Un desplazamiento cancela el toque.
  const motionTargets = [
    '.cea-product',
    '.cea-choice',
    '.cea-media',
    '.cea-showroom button',
    '.cea-route-stop',
    '.cea-methods li',
    '.cea-payment-preview li',
    '#cea-poster',
  ];
  for (const card of all(motionTargets.join(','))) {
    let timer;
    const highlight = (active) => card.classList.toggle('cea-active', active);
    card.addEventListener('pointerenter', (event) => {
      if (event.pointerType === 'mouse') {
        clearTimeout(timer);
        highlight(true);
      }
    });
    card.addEventListener('pointerleave', (event) => {
      if (event.pointerType === 'mouse') highlight(false);
    });
    card.addEventListener('pointerup', (event) => {
      if (!event.isPrimary || event.pointerType === 'mouse') return;
      clearTimeout(timer);
      highlight(true);
      timer = setTimeout(() => highlight(false), 650);
    });
  }
  const currency = new Intl.NumberFormat('es-CO', { style: 'currency', currency: 'COP', maximumFractionDigits: 0 });
  // Enlaces anteriores para vehículos pesados abren la orientación de recategorización.
  const aliases = { AUTOS: 'B1', MOTOS: 'A2', REFUERZO: 'RF', PRUEBA: 'P', B2: 'R', C2: 'R' };
  const serviceSlugs = { RF: 'refuerzo', P: 'prueba' };
  const combos = { 'carro-y-moto': 'B1', 'moto-y-carro': 'A2', 'c1-a2': 'C1' };
  const comboCode = () => combos[location.hash.slice(1).toLowerCase()];
  const dual = $('#cea-dual');
  const neutral = $('#cea-neutral');
  const details = $('.cea-details');
  const restore = $('#cea-restore');
  let lastChoice;
  let combined = false;
  const carCode = () => (current.code === 'C1' ? 'C1' : 'B1');
  const pairLabel = () => carCode() + ' + A2';
  // Dejar que la franja de contacto se desplace con la página sin retirar su espacio.
  const topbar = $('.cp-topbar');
  if (topbar && 'ResizeObserver' in window) {
    new ResizeObserver(() => {
      topbar.parentElement.style.setProperty('--cea-bar-height', topbar.offsetHeight + 'px');
    }).observe(topbar);
  }
  const categoryHash = () => {
    const hash = location.hash.slice(1).toUpperCase();
    return byCode[hash]?.code || aliases[hash] || comboCode();
  };
  let current;
  let animation;
  function textNode(tag, value, css) {
    const el = document.createElement(tag);
    if (css) el.className = css;
    el.textContent = value;
    return el;
  }
  const bogota = new Intl.DateTimeFormat('sv-SE', { timeZone: 'America/Bogota' });
  function validUntil(day) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(day) || day < bogota.format(new Date())) return false;
    const date = new Date(day + 'T00:00:00Z');
    return !isNaN(date) && date.toISOString().startsWith(day);
  }
  const formatDate = (day) => day.split('-').reverse().join('/');
  function price(course) {
    if (!Number.isSafeInteger(course.price) || course.price <= 0) return '';
    if (course.validThrough && !validUntil(course.validThrough)) return '';
    return currency.format(course.price);
  }
  function costDetails(course) {
    const details = [];
    if (price(course)) {
      if (course.validThrough) details.push('Tarifa vigente hasta el ' + formatDate(course.validThrough) + '.');
      if (Number.isSafeInteger(course.tuition) && course.tuition >= 0)
        details.push('La matrícula cuesta ' + currency.format(course.tuition) + '.');
      if (course.includes.length) details.push('Incluye ' + course.includes.join(', ') + '.');
      if (course.excludes.length) details.push('El valor excluye ' + course.excludes.join(', ') + '.');
      if (Number.isSafeInteger(course.deposit) && course.deposit > 0)
        details.push('El abono inicial es de ' + currency.format(course.deposit) + '.');
      if (course.installments) details.push(course.installments);
      if (course.paymentTerms) details.push(course.paymentTerms);
      const offer = course.promotion;
      if (offer?.text && validUntil(offer.validThrough)) {
        details.push(offer.text + ' Vigente hasta el ' + formatDate(offer.validThrough) + '.');
      }
    }
    return details.join(' ') || 'Consulta el valor total y lo que incluye.';
  }
  const lessons = [
    ['theory', 'Teoría', 'book'],
    ['practice', 'Práctica', 'wheel'],
    ['workshop', 'Taller', 'workshop'],
  ];
  const duration = (value) =>
    value === 0
      ? 'No aplica'
      : Number.isFinite(value) && value > 0
        ? value.toLocaleString('es-CO') + ' h'
        : 'Por confirmar';
  function loadSummary(selected) {
    const pane = $('#cea-hours');
    pane.replaceChildren();
    for (const c of selected) {
      if (selected.length > 1 || c.duration) {
        const info = selected.length > 1 ? c.code + ' · ' + (price(c) || 'Consultar tarifa') : '';
        pane.append(textNode('strong', [info, c.duration].filter(Boolean).join(' · ')));
      }
      const row = document.createElement('dl');
      for (const [key, title, symbol] of lessons) {
        const cell = document.createElement('div');
        const dt = textNode('dt', title);
        dt.prepend(icon(symbol));
        cell.append(dt, textNode('dd', duration(c.hours[key])));
        row.append(cell);
      }
      pane.append(row);
    }
    $('#cea-loads').replaceChildren(...Array.from(pane.children, (n) => n.cloneNode(true)));
  }
  function renderFees(course) {
    const pair = combined ? [byCode[carCode()], byCode.A2] : [course];
    const value = price(combined ? combinedRates[carCode()] : course);
    const info = combined
      ? 'Confirma con el asesor los horarios y el valor conjunto de las dos categorías.'
      : costDetails(course);
    const med = course.medical
      ? course.code === 'R'
        ? 'Examen médico incluido para ascenso. '
        : 'Examen médico incluido. '
      : '';
    const title = course.label === 'Categoría' ? course.code : course.name.toLowerCase();
    $('#cea-pay-title').textContent = combined
      ? 'Carro y moto · ' + pairLabel()
      : course.label === 'Categoría'
        ? 'Valor del curso ' + course.code
        : course.code + ' · ' + course.name;
    $('#cea-price').textContent = value || (combined ? 'Cotizar ' + pairLabel() : 'Consultar tarifa de ' + title);
    $('#cea-tariff').textContent = value || 'Tarifa por confirmar';
    $('#cea-tariff').classList.toggle('is-price', !!value);
    $('#cea-quote').textContent = $('#cea-cost-detail').textContent = med + info;
    loadSummary(pair);
  }
  function ageLabel(course) {
    if (course.age) return 'Desde ' + course.age + ' años';
    return course.label === 'Servicio' ? 'No aplica' : 'Según destino';
  }
  function entry(course) {
    if (course.documents.length) return course.documents.join(' · ');
    if (course.code === 'R') return 'Licencia actual y categoría de destino';
    if (course.label === 'Servicio') return 'Consulta los requisitos del servicio';
    return 'Consulta los documentos de matrícula';
  }
  function activateTab(tab) {
    tabs.forEach((button) => {
      const active = button === tab;
      button.tabIndex = active ? 0 : -1;
      button.setAttribute('aria-selected', String(active));
      document.getElementById(button.getAttribute('aria-controls')).hidden = !active;
    });
  }
  tabs.forEach((tab, index) => {
    tab.addEventListener('click', () => activateTab(tab));
    tab.addEventListener('keydown', (e) => {
      const next = { ArrowLeft: (index + 2) % 3, ArrowRight: (index + 1) % 3, Home: 0, End: 2 }[e.key];
      if (next === undefined) return;
      e.preventDefault();
      activateTab(tabs[next]);
      tabs[next].focus();
    });
  });

  // El formulario y todos los enlaces reflejan la misma solicitud.
  function chatUrl(intent) {
    const question = {
      precio: '¿Cuál es el valor total, qué incluye y qué medios de pago aceptan?',
      horario: '¿Qué horarios de teoría y práctica tienen disponibles?',
      curso: 'Quisiera conocer los requisitos, los horarios y el proceso de inscripción.',
    }[intent || 'curso'];
    if (!current)
      return (
        phoneUrl +
        '?text=' +
        encodeURIComponent('Hola, COINPRE. ¿Me ayudan a elegir una categoría de conducción? ' + question)
      );
    if (combined)
      return (
        phoneUrl +
        '?text=' +
        encodeURIComponent(
          'Hola, COINPRE. Me interesa hacer los dos cursos de carro y moto (' + pairLabel() + '). ' + question
        )
      );
    const topic =
      current.label === 'Servicio'
        ? (current.code === 'P' ? 'hacer la ' : 'tomar ') + current.name.toLowerCase() + ' (' + current.code + ')'
        : current.code === 'R'
          ? 'la recategorización (R)'
          : 'el curso ' + current.code + ' de ' + current.name.toLowerCase();
    return phoneUrl + '?text=' + encodeURIComponent('Hola, COINPRE. Me interesa ' + topic + '. ' + question);
  }
  const syncChat = () => {
    const href = chatUrl();
    if (wa.href !== href) wa.href = href;
  };
  new MutationObserver(syncChat).observe(wa, { attributes: true, attributeFilter: ['href'] });
  function syncRequest() {
    service.value = !current
      ? 'CEA · Orientación para elegir categoría'
      : combined
        ? 'CEA · ' + pairLabel() + ' · Carro y moto'
        : 'CEA · ' + current.code + ' · ' + current.name;
    dialog.querySelector('[data-whatsapp]').href = chatUrl();
  }
  all('[data-enroll]').forEach((link) => link.addEventListener('click', syncRequest));
  form.addEventListener('reset', () => queueMicrotask(syncRequest));

  const optionLabel = (course) => (course.label === 'Categoría' ? course.code : course.short.toLowerCase());
  const nextQuestions = {
    B1: '¿Quieres aprender a manejar carro?',
    C1: '¿Te gustaría conducir un vehículo de servicio público?',
    A2: '¿Quieres aprender a manejar moto?',
    RF: '¿Quieres ganar confianza al volante?',
    P: '¿Quieres evaluar tu manejo?',
    R: '¿Quieres subir de categoría?',
  };
  function updateContacts() {
    const extra = current?.label === 'Servicio';
    const label = combined
      ? pairLabel()
      : extra || current?.code === 'R'
        ? current.name.toLowerCase()
        : current?.code;
    all('[data-code]').forEach((el) => {
      el.textContent = label || '';
    });
    $('#cea-next-name').textContent = combined
      ? pairLabel() + ' · Carro y moto'
      : current
        ? current.code + ' · ' + current.name
        : 'Orientación personalizada';
    $('#cea-next-question').textContent = combined
      ? '¿Quieres aprender a manejar carro y moto?'
      : current
        ? nextQuestions[current.code]
        : '¿Te ayudamos a elegir tu curso?';
    $('.cea-end [data-enroll]').firstChild.textContent = !current
      ? 'Solicitar orientación '
      : extra
        ? 'Solicitar servicio '
        : 'Solicitar inscripción ';
    const serviceRequest = extra || current?.code === 'R';
    $('.cea-actions .cea-wide').textContent = serviceRequest ? 'Solicitar' : 'Solicitar inscripción';
    $('.cea-actions .cea-small').textContent = serviceRequest ? 'Solicitar' : 'Inscribirme';
    all('[data-chat]').forEach((link) => {
      link.href = chatUrl(link.dataset.chat);
    });
    wa.setAttribute(
      'aria-label',
      label ? 'Consultar ' + label + ' por WhatsApp' : 'Pedir orientación por WhatsApp'
    );
    syncChat();
    syncRequest();
  }
  function setNeutralPanel(active) {
    if (active === !neutral.hidden) return;
    neutral.hidden = !active;
    details.hidden = active;
    board.classList.toggle('is-neutral', active);
    const hints = all('#cea-hint > span');
    hints[0].hidden = active;
    hints[1].hidden = !active;
    if (!active) activateTab(tabs[0]);
  }
  // Neutro es una pausa del selector, nunca una categoría de matrícula.
  function enterNeutral() {
    moveKnob(-1, true);
    if (!current) return;
    lastChoice = { code: current.code, both: combined };
    restore.querySelector('span').textContent = 'Volver a ' + (combined ? pairLabel() : optionLabel(current));
    neutral.style.setProperty('--cea-detail-height', details.offsetHeight + 'px');
    gears.forEach((radio) => (radio.checked = false));
    current = null;
    combined = false;
    setNeutralPanel(true);
    $('#cea-pay-title').textContent = 'Tarifas de conducción';
    $('#cea-tariff').textContent = '';
    $('#cea-loads').replaceChildren();
    all('[data-extra]').forEach((b) => b.setAttribute('aria-pressed', 'false'));
    $('#cea-quote').textContent = 'Consulta los precios y horarios de los cursos que te interesan.';
    updateContacts();
    // Al recargar se recupera la última elección válida.
    history.replaceState(
      { ...history.state, ceaCourse: lastChoice.code, combined: lastChoice.both },
      '',
      '#categorias'
    );
  }
  function selectFromNeutral(code, both = false) {
    showCourse(code, { both });
    $('#tab-curso').focus({ preventScroll: true });
    if (details.getBoundingClientRect().top < 0) details.scrollIntoView({ block: 'start' });
  }
  restore.addEventListener('click', () => selectFromNeutral(lastChoice.code, lastChoice.both));

  function showCourse(code, { updateUrl = true, scroll = false, behavior = 'auto', both = false } = {}) {
    if (!byCode[code]) return;
    const course = byCode[code];
    const changed = current !== undefined && current?.code !== code;
    setNeutralPanel(false);
    current = course;
    dual.hidden = !['A2', 'B1', 'C1'].includes(code);
    combined = !dual.hidden && both;
    dual.setAttribute('aria-checked', String(combined));
    $('#cea-dual-code').textContent = pairLabel();
    $('#cea-dual-text').textContent = combined
      ? 'Dos cursos seleccionados. Cada uno tiene sus requisitos.'
      : code === 'A2'
        ? 'Agregar carro particular a mi solicitud'
        : 'Agregar moto a mi solicitud';
    const index = gears.findIndex((radio) => radio.value === code);
    gears[index].checked = true;
    $('#cea-code').textContent = code;
    $('#cea-name').textContent = course.name;
    const extra = course.label === 'Servicio';
    $('#cea-use').textContent = extra
      ? course.use
      : code === 'R'
        ? 'Cambio de categoría'
        : 'Servicio ' + course.use.toLowerCase();
    $('#cea-age').parentElement.hidden = extra;
    $('#tab-curso').textContent = extra ? 'El servicio' : 'El curso';
    $('#cea-medical').hidden = !course.medical;
    $('#cea-medical span').textContent =
      code === 'R' ? 'Examen médico incluido en ascenso' : 'Examen médico incluido';
    all('[data-extra]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.extra === code)));
    $('#cea-age').textContent = ageLabel(course);
    $('#cea-summary').textContent = course.summary;
    $('#cea-highlights').replaceChildren(...course.topics.map((topic) => textNode('li', topic)));
    $('#cea-photo').src = siteRoot + 'assets/images/' + course.image;
    $('#cea-photo').alt = course.alt;
    const view = $('.cea-view-model');
    view.hidden = !course.model;
    view.dataset.model = code;
    $('#cea-advice').textContent = course.guidance;
    $('#cea-requirements').textContent = course.documents.length
      ? course.documents.join(' · ')
      : 'Confirma con el asesor los requisitos y la programación antes de ir a la sede.';
    renderFees(course);
    updateContacts();
    const upgrade = code === 'R';
    const guideLink = $('#cea-guide-link');
    guideLink.href = extra ? '#horarios' : upgrade ? '#recategorizacion' : '#inscripcion';
    guideLink.firstChild.textContent = extra
      ? 'Consultar horarios de atención '
      : upgrade
        ? 'Ver pasos para subir de categoría '
        : 'Ver pasos para tu primera licencia ';
    if (!currentPath || changed || scroll || combined) showPath(upgrade ? 'upgrade' : 'first');
    moveKnob(index, changed);
    if (changed && !reduced.matches) {
      $('.cea-id').animate(
        [
          { opacity: 0.45, transform: 'translateX(7px)' },
          { opacity: 1, transform: 'none' },
        ],
        { duration: 220 }
      );
      $('#cea-photo').animate(
        [
          { opacity: 0, transform: 'translateX(16px)' },
          { opacity: 1, transform: 'none' },
        ],
        { duration: 300 }
      );
    }
    if (updateUrl) {
      const slug = combined
        ? Object.keys(combos).find((key) => combos[key] === code)
        : serviceSlugs[code] || code.toLowerCase();
      if (location.hash !== '#' + slug)
        history.replaceState({ ...history.state, ceaCourse: code, combined }, '', '#' + slug);
    }
    if (scroll) {
      activateTab(tabs[0]);
      $('#categorias').scrollIntoView({ block: 'start', behavior });
      gears[index].focus({ preventScroll: true });
    }
  }
  all('[data-extra]').forEach((button) => button.addEventListener('click', () => showCourse(button.dataset.extra)));
  dual.addEventListener('click', () => showCourse(current.code, { both: !combined }));

  // Los centros corresponden al dibujo SVG. El pomo se desplaza por las ranuras de la H.
  const cols = [22.5, 50, 77.5];
  const rows = [25, 75];
  function moveKnob(index, animate) {
    const x = index < 0 ? '50%' : cols[Math.floor(index / 2)] + '%',
      y = index < 0 ? '50%' : rows[index % 2] + '%';
    const from = { left: knob.style.left || x, top: knob.style.top || y };
    const to = { left: x, top: y };
    animation?.cancel();
    Object.assign(knob.style, to);
    knob.firstElementChild.textContent = gears[index]?.value || 'N';
    if (animate && !reduced.matches) {
      const bends = from.left !== x;
      const frames = [from];
      if (bends && from.top !== '50%') frames.push({ left: from.left, top: '50%' });
      if (bends && y !== '50%') frames.push({ left: x, top: '50%' });
      frames.push(to);
      animation = knob.animate(frames, { duration: 140 + 65 * (frames.length - 1), easing: 'ease-in-out' });
    }
  }
  gears.forEach((radio, index) => {
    radio.addEventListener('change', () => showCourse(radio.value));
    radio.addEventListener('keydown', (event) => {
      const go = {
        ArrowRight: (index + 2) % 6,
        ArrowLeft: (index + 4) % 6,
        ArrowUp: index ^ 1,
        ArrowDown: index ^ 1,
        Home: 0,
        End: 5,
      };
      if (!(event.key in go)) return;
      event.preventDefault();
      const next = gears[go[event.key]];
      showCourse(next.value);
      next.focus({ preventScroll: true });
    });
  });
  let drag = null;
  knob.addEventListener('pointerdown', (event) => {
    if (drag || event.button !== 0 || !event.isPrimary) return;
    event.preventDefault();
    animation?.cancel();
    drag = {
      id: event.pointerId,
      rect: board.getBoundingClientRect(),
      x: event.clientX,
      y: event.clientY,
      moved: false,
    };
    knob.setPointerCapture(event.pointerId);
    board.classList.add('is-dragging');
  });
  function followPointer(event) {
    if (!drag.moved && Math.hypot(event.clientX - drag.x, event.clientY - drag.y) < 5) return;
    drag.moved = true;
    const { rect } = drag;
    const rawX = ((event.clientX - rect.left) / rect.width) * 100;
    const rawY = ((event.clientY - rect.top) / rect.height) * 100;
    const x = Math.min(77.5, Math.max(22.5, rawX));
    const y = Math.min(75, Math.max(25, rawY));
    const col = Math.round((x - cols[0]) / 27.5);
    const aligned = Math.abs(cols[col] - rawX) <= 11;
    const onCrossbar = Math.abs(y - 50) < 7 || !aligned;
    knob.style.left = (onCrossbar ? x : cols[col]) + '%';
    knob.style.top = (onCrossbar ? 50 : y) + '%';
    const index = col * 2 + Number(y > 50);
    const inSlot = aligned && rawY >= 0 && rawY <= 100 && Math.abs(y - 50) >= 13;
    drag.code = inSlot ? gears[index].value : null;
    knob.firstElementChild.textContent = drag.code || 'N';
    board.classList.toggle('is-neutral', !inSlot);
    gears.forEach((radio) => radio.parentElement.classList.toggle('is-target', radio.value === drag.code));
  }
  knob.addEventListener('pointermove', (event) => {
    if (event.pointerId === drag?.id) followPointer(event);
  });
  function endDrag(event) {
    if (event.pointerId !== drag?.id) return;
    const released = event.type === 'pointerup';
    if (released) followPointer(event);
    const code = released && drag.moved ? drag.code : current?.code;
    drag = null;
    board.classList.remove('is-dragging');
    board.classList.toggle('is-neutral', !code);
    gears.forEach((radio) => radio.parentElement.classList.remove('is-target'));
    if (!code) return enterNeutral();
    if (code === current?.code)
      return moveKnob(
        gears.findIndex((radio) => radio.value === code),
        true
      );
    showCourse(code);
  }
  ['pointerup', 'pointercancel', 'lostpointercapture'].forEach((type) => knob.addEventListener(type, endDrag));

  // Dos listas sincronizadas. La otra selección se desactiva para evitar duplicados.
  const comparisonFields = [
    ['Vehículo', (c) => c.vehicle],
    ['Servicio', (c) => c.use],
    ['Edad para la licencia', (c) => ageLabel(c)],
    ['Requisitos de ingreso', entry],
    ['Duración', (c) => c.duration],
    ['Teoría', (c) => duration(c.hours.theory)],
    ['Práctica', (c) => duration(c.hours.practice)],
    ['Taller', (c) => duration(c.hours.workshop)],
    ['Examen médico', (c) => (c.medical ? (c.code === 'R' ? 'Incluido en ascenso' : 'Incluido') : 'No aplica')],
    ['Tarifa', (c) => price(c) || 'Por confirmar'],
    ['Medios de pago', () => methods.join(' · ')],
  ];
  function distinction(a, b) {
    const pair = [a.code, b.code].sort().join('/');
    if (pair === 'B1/C1')
      return 'B1 es para uso particular. C1 también permite conducir vehículos livianos de servicio público.';
    if (pair === 'P/RF')
      return 'En refuerzo practicas maniobras con un instructor. En la prueba evalúas tu manejo e identificas qué mejorar.';
    const explain = (c) => c.code + ' · ' + c.summary;
    return explain(a) + ' ' + explain(b);
  }
  function compare(left = selectors[0].value, right = selectors[1].value) {
    const pair = [byCode[left], byCode[right]];
    if (left === right || !pair.every(Boolean)) return;
    selectors.forEach((select, i) => {
      const course = pair[i];
      select.value = course.code;
      const list = select.nextElementSibling;
      for (const option of list.children) {
        option.setAttribute('aria-disabled', String(option.dataset.course === pair[1 - i].code));
        option.setAttribute('aria-selected', String(option.dataset.course === course.code));
      }
      select
        .querySelector('.cea-selected')
        .replaceChildren(textNode('b', course.code), textNode('span', course.short));
      select.parentElement.nextElementSibling.src = siteRoot + 'assets/images/' + course.image;
      $('[data-pick="' + i + '"]').firstChild.textContent = 'Ver ' + optionLabel(course) + ' ';
    });
    const car = [left, right].find((c) => c === 'B1' || c === 'C1');
    const bothButton = $('#cea-both');
    bothButton.hidden = !(car && [left, right].includes('A2'));
    if (!bothButton.hidden) {
      bothButton.textContent = 'Elegir carro y moto · ' + car + ' + A2';
      bothButton.dataset.car = car;
    }
    $('#cea-pair').textContent = pair.map(optionLabel).join(' y ');
    if (location.hash === '#comparar') {
      history.replaceState({ ...history.state, comparison: [left, right] }, '');
    }
    $('#cea-distinction').textContent = distinction(...pair);
    const list = $('#cea-results');
    const onlyDiff = $('#cea-diff').checked;
    list.replaceChildren();
    for (const [label, field] of comparisonFields) {
      const [one, two] = pair.map(field);
      if ((onlyDiff && one === two) || (!one && !two)) continue;
      const row = document.createElement('div');
      row.className = 'cea-row';
      row.append(textNode('h3', label));
      if (one === two) {
        row.append(textNode('p', one, 'cea-shared'));
      } else {
        [one, two].forEach((value, i) => {
          const cell = textNode('p', value || 'Consultar');
          cell.prepend(textNode('strong', pair[i].code + ' ', 'cea-sr'));
          row.append(cell);
        });
      }
      list.append(row);
    }
    if (!onlyDiff && pair.some((c) => !price(c) || !c.duration || Object.values(c.hours).some((h) => h == null))) {
      const note = textNode(
        'div',
        '¿Necesitas las tarifas y las horas de teoría, práctica y taller? ',
        'cea-pair-question'
      );
      const ask = textNode('a', 'Consultar ' + left + ' y ' + right + ' por WhatsApp');
      ask.href =
        phoneUrl +
        '?text=' +
        encodeURIComponent(
          'Hola, COINPRE. Quisiera comparar ' +
            left +
            ' (' +
            pair[0].name +
            ') y ' +
            right +
            ' (' +
            pair[1].name +
            '). ¿Me confirman precios, requisitos, duración y horas de teoría, práctica y taller de cada opción?'
        );
      ask.target = '_blank';
      ask.rel = 'noopener noreferrer';
      ask.addEventListener('click', () =>
        window.dispatchEvent(
          new CustomEvent('coinpre:lead', {
            detail: { event: 'whatsapp_click', page: document.documentElement.dataset.page },
          })
        )
      );
      note.append(ask);
      list.append(note);
    }
    if (!reduced.matches) list.animate([{ opacity: 0.35 }, { opacity: 1 }], { duration: 200 });
  }
  $('#cea-both').addEventListener('click', (e) =>
    showCourse(e.currentTarget.dataset.car, { scroll: true, both: true })
  );

  // Los dos listados exponen opciones, selección y disponibilidad al lector de pantalla.
  let activeList = null;
  function closeList(restore = false) {
    if (!activeList) return;
    const trigger = activeList;
    activeList = null;
    trigger.nextElementSibling.hidden = true;
    trigger.setAttribute('aria-expanded', 'false');
    if (restore) trigger.focus({ preventScroll: true });
  }
  const iconFor = {
    A2: 'bike',
    B1: 'car',
    C1: 'car',
    RF: 'wheel',
    P: 'test',
    R: 'up',
    auto: 'car',
    pair: 'route',
    B1A2: 'car',
    C1A2: 'car',
  };
  function icon(name) {
    const el = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    el.setAttribute('class', 'cea-ico');
    el.setAttribute('aria-hidden', 'true');
    const use = document.createElementNS(el.namespaceURI, 'use');
    use.setAttribute('href', '#cea-' + name);
    el.append(use);
    return el;
  }
  selectors.forEach((select) => {
    const list = select.nextElementSibling;
    for (const course of courses) {
      const option = document.createElement('li');
      option.dataset.course = course.code;
      option.setAttribute('role', 'option');
      option.tabIndex = -1;
      option.append(
        icon(iconFor[course.code]),
        textNode('b', course.code),
        textNode('span', course.short),
        icon('check')
      );
      list.append(option);
    }
    const enabled = () => [...list.querySelectorAll('[aria-disabled=false]')];
    function open() {
      closeList();
      activeList = select;
      select.setAttribute('aria-expanded', 'true');
      list.hidden = false;
      const anchor = select.getBoundingClientRect();
      const above = anchor.top - $('.cp-header').getBoundingClientRect().bottom;
      const below = innerHeight - anchor.bottom;
      const flip = below < 345 && above > below;
      list.classList.toggle('above', flip);
      list.style.maxHeight = Math.max(145, Math.min(376, (flip ? above : below) - 18)) + 'px';
      list.querySelector('[aria-selected=true]').focus({ preventScroll: true });
      document.activeElement.scrollIntoView({ block: 'nearest', behavior: 'instant' });
    }
    function choose(option) {
      if (!option || option.getAttribute('aria-disabled') === 'true') return;
      select.value = option.dataset.course;
      closeList(true);
      compare();
    }
    select.addEventListener('click', () => (activeList === select ? closeList() : open()));
    select.addEventListener('keydown', (e) => {
      if (['ArrowDown', 'ArrowUp'].includes(e.key)) {
        e.preventDefault();
        open();
      }
    });
    list.addEventListener('click', (e) => choose(e.target.closest('[role=option]')));
    list.addEventListener('keydown', (e) => {
      const items = enabled(),
        index = items.indexOf(e.target);
      if (e.key === 'Tab') {
        closeList(true);
        return;
      }
      if (e.key === 'Escape') {
        e.preventDefault();
        closeList(true);
        return;
      }
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        choose(e.target);
        return;
      }
      const next = {
        ArrowDown: (index + 1) % items.length,
        ArrowUp: (index + items.length - 1) % items.length,
        Home: 0,
        End: items.length - 1,
      }[e.key];
      if (next !== undefined) {
        e.preventDefault();
        items[next].focus();
      }
    });
  });
  for (const event of ['pointerdown', 'focusin'])
    document.addEventListener(event, (e) => {
      if (activeList && !activeList.parentElement.contains(e.target)) closeList();
    });
  window.addEventListener('resize', () => closeList(true));
  $('.cea-swap').addEventListener('click', () => compare(selectors[1].value, selectors[0].value));
  $('#cea-diff').addEventListener('change', () => compare());
  $('[data-compare]').addEventListener('click', () => {
    if (!current) return;
    const alternative = { A2: 'B1', B1: 'C1', C1: 'B1', RF: 'P', P: 'RF', R: 'C1' };
    if (combined) return compare(carCode(), 'A2');
    if (!selectors.some((select) => select.value === current.code))
      compare(current.code, alternative[current.code]);
  });
  all('[data-pick]').forEach((button) =>
    button.addEventListener('click', () => showCourse(selectors[button.dataset.pick].value, { scroll: true }))
  );

  // Orientador. No solicita datos personales.
  for (const course of courses) {
    const button = document.createElement('button');
    button.type = 'button';
    const picture = document.createElement('img');
    picture.src = siteRoot + 'assets/images/' + course.image;
    picture.alt = '';
    picture.loading = 'lazy';
    const label = textNode('span', course.short);
    label.prepend(textNode('strong', course.code));
    button.append(picture, label, icon('right'));
    button.addEventListener('click', () => selectFromNeutral(course.code));
    $('.cea-destinations').append(button);
  }
  const guide = $('#cea-guide');
  const question = $('#cea-question');
  const answers = $('#cea-options');
  const steps = {
    start: [
      '¿Qué quieres hacer?',
      [
        ['Carro y moto', 'pair'],
        ['Conducir una moto', 'A2'],
        ['Conducir un automóvil', 'auto'],
        ['Reforzar mi manejo', 'RF'],
        ['Evaluar mi manejo en carro', 'P'],
        ['Cambiar mi categoría actual', 'R'],
      ],
    ],
    pair: [
      '¿Para qué usarás el carro?',
      [
        ['Particular y moto · B1 + A2', 'B1A2'],
        ['Servicio público y moto · C1 + A2', 'C1A2'],
      ],
    ],
    auto: [
      '¿Qué uso tendrá el automóvil?',
      [
        ['Particular', 'B1'],
        ['Servicio público', 'C1'],
      ],
    ],
  };
  function showStep(step) {
    answers.replaceChildren();
    $('#cea-prev').hidden = step === 'start';
    const both = ['B1A2', 'C1A2'].includes(step);
    const result = byCode[both ? step.slice(0, 2) : step];
    if (result) {
      question.textContent = both ? result.code + ' + A2 · Carro y moto' : result.code + ' · ' + result.name;
      const button = textNode(
        'button',
        'Explorar ' + optionLabel(result) + (both ? ' + A2' : ''),
        'cea-btn cea-solid'
      );
      button.type = 'button';
      button.addEventListener('click', () => {
        guide.close();
        showCourse(result.code, { scroll: true, both });
      });
      answers.append(
        textNode(
          'p',
          both
            ? 'Solicita los dos cursos juntos. Cada categoría tiene sus propias evaluaciones y requisitos.'
            : result.guidance
        ),
        button
      );
    } else {
      question.textContent = steps[step][0];
      for (const [label, next] of steps[step][1]) {
        const button = textNode('button', label, 'cea-btn cea-outline');
        button.type = 'button';
        button.prepend(icon(iconFor[next]));
        button.addEventListener('click', () => showStep(next));
        answers.append(button);
      }
    }
    if (guide.open) question.focus();
  }
  all('[data-guide]').forEach((button) =>
    button.addEventListener('click', () => {
      showStep('start');
      guide.showModal();
    })
  );
  $('#cea-prev').addEventListener('click', () => showStep('start'));
  all('.cea-modal').forEach((modal) => {
    modal.querySelector('.cea-close').addEventListener('click', () => modal.close());
    modal.addEventListener('click', (e) => {
      if (e.target !== modal) return;
      const r = modal.getBoundingClientRect();
      if (e.clientX < r.left || e.clientY < r.top || e.clientX > r.right || e.clientY > r.bottom) modal.close();
    });
  });
  // Horario local de atención, incluso si el visitante está en otra zona horaria.
  const help = {
    cita: 'Hola, COINPRE. Necesito ayuda para agendar mi cita en la Ventanilla Única de Servicios de Bogotá para el RUNT o la licencia.',
    sede: 'Hola, COINPRE. Quiero confirmar los horarios y cómo llegar a la sede de Fontibón.',
  };
  all('[data-help]').forEach((link) => {
    link.href = phoneUrl + '?text=' + encodeURIComponent(help[link.dataset.help]);
  });
  const schedule = officeHours.map(({ label, time }) => {
    const row = document.createElement('div');
    const day = textNode('dt', label);
    day.append(textNode('span', 'Hoy'));
    row.append(day, textNode('dd', time));
    $('#cea-office-hours').append(row);
    return row;
  });
  function highlightToday() {
    const day = new Date(bogota.format(new Date()) + 'T12:00:00Z').getUTCDay();
    schedule.forEach((row, i) => row.classList.toggle('is-today', officeHours[i].days.includes(day)));
  }
  highlightToday();
  document.addEventListener('visibilitychange', highlightToday);

  // Las fotos y sus miniaturas comparten la información de la sede.
  const gallery = $('#cea-gallery');
  const full = $('#cea-full-photo');
  const photoUrl = (space) => siteRoot + 'assets/images/' + space.image;
  let slide = 0;
  function showSpace(index) {
    slide = (index + spaces.length) % spaces.length;
    const space = spaces[slide];
    full.src = photoUrl(space);
    full.alt = space.alt;
    $('#cea-space-title').textContent = space.title + (space.illustrative ? ' · Imagen ilustrativa' : '');
    $('#cea-counter').textContent =
      String(slide + 1).padStart(2, '0') + ' / ' + String(spaces.length).padStart(2, '0');
    all('.cea-thumbs button').forEach((thumb, i) => thumb.setAttribute('aria-pressed', String(i === slide)));
  }
  spaces.forEach((space, i) => {
    const tile = i === 0 ? $('.cea-cover') : document.createElement('button');
    const image = i === 0 ? tile.querySelector('img') : document.createElement('img');
    image.loading = 'lazy';
    image.alt = '';
    image.src = photoUrl(space);
    tile.type = 'button';
    tile.dataset.space = i;
    tile.setAttribute('aria-haspopup', 'dialog');
    const name = space.title.toLocaleLowerCase('es');
    tile.setAttribute('aria-label', 'Ver ' + name + (space.illustrative ? ', imagen ilustrativa' : ''));
    if (i === 0) {
      tile.querySelector('span span').textContent = 'Ver ' + name;
      if (space.illustrative) tile.append(textNode('small', 'Imagen ilustrativa'));
    } else {
      const caption = textNode('span', space.title + (space.illustrative ? ' *' : ''));
      caption.append(icon('expand'));
      tile.append(image, caption);
      $('.cea-space-grid').append(tile);
    }
    tile.addEventListener('click', () => {
      showSpace(i);
      gallery.showModal();
    });
    const thumb = document.createElement('button');
    thumb.type = 'button';
    thumb.setAttribute('aria-label', 'Mostrar ' + name);
    thumb.append(image.cloneNode());
    thumb.addEventListener('click', () => showSpace(i));
    $('.cea-thumbs').append(thumb);
  });
  const illustrations = spaces
    .slice(1)
    .filter((space) => space.illustrative)
    .map((space) => space.title.toLocaleLowerCase('es'));
  const note = $('#cea-illustrations');
  note.hidden = !illustrations.length;
  if (illustrations.length)
    note.textContent =
      '* ' +
      (illustrations.length === 1 ? 'Imagen ilustrativa' : 'Imágenes ilustrativas') +
      ' de ' +
      new Intl.ListFormat('es').format(illustrations) +
      '.';
  all('[data-slide]').forEach((button) =>
    button.addEventListener('click', () => showSpace(slide + Number(button.dataset.slide)))
  );
  gallery.addEventListener('keydown', (e) => {
    if (!['ArrowRight', 'ArrowLeft'].includes(e.key)) return;
    e.preventDefault();
    showSpace(slide + (e.key === 'ArrowRight' ? 1 : -1));
  });
  let swipe;
  full.addEventListener(
    'touchstart',
    (e) => {
      swipe = e.touches.length === 1 ? e.touches[0] : null;
    },
    { passive: true }
  );
  full.addEventListener(
    'touchend',
    (e) => {
      if (!swipe) return;
      const end = e.changedTouches[0],
        dx = end.clientX - swipe.clientX;
      if (Math.abs(dx) > 48 && Math.abs(dx) > Math.abs(end.clientY - swipe.clientY))
        showSpace(slide + (dx < 0 ? 1 : -1));
      swipe = null;
    },
    { passive: true }
  );

  let currentPath;
  function showPath(path) {
    if (currentPath === path) return;
    currentPath = path;
    all('[data-path]').forEach((btn) => btn.setAttribute('aria-pressed', String(btn.dataset.path === path)));
    $('#cea-road').setAttribute(
      'aria-label',
      path === 'first' ? 'Pasos para tu primera licencia' : 'Pasos para subir de categoría'
    );
    all('.cea-route-stop').forEach((stop, i) => {
      const [title, body, label, url] = journeys[path][i];
      stop.querySelector('h3').textContent = title;
      stop.querySelector('p').textContent = body;
      const link = stop.querySelector('a');
      link.replaceChildren(label, icon('right'));
      link.href = url;
      link.target = url.startsWith('#') ? '_self' : '_blank';
      link.rel = 'noopener noreferrer';
    });
    if (!reduced.matches && $('#cea-road').getBoundingClientRect().top < innerHeight)
      all('.cea-route-stop').forEach((stop, i) =>
        stop.animate(
          [
            { opacity: 0.35, translate: '0 10px' },
            { opacity: 1, translate: '0 0' },
          ],
          { duration: 340, delay: i * 60, easing: 'ease-out', fill: 'backwards' }
        )
      );
  }
  all('[data-path]').forEach((btn) =>
    btn.addEventListener('click', () => {
      const path = btn.dataset.path;
      showPath(path);
      history.replaceState(history.state, '', path === 'upgrade' ? '#recategorizacion' : '#inscripcion');
    })
  );

  // Solo después de una acción explícita se descarga Three.js y se crea el modelo.
  const viewer = $('#cea-viewer');
  const poster = $('#cea-poster');
  const loading = $('#cea-load');
  const controls = $('.cea-view-controls');
  const instructions = $('#cea-instruction');
  let engine,
    activeView,
    ticket = 0;
  function loadLocal(src) {
    return new Promise((resolve, reject) => {
      const script = document.createElement('script');
      script.src = siteRoot + 'assets/js/' + src;
      script.onload = resolve;
      script.onerror = () => reject(new Error('No se pudo cargar ' + src));
      document.head.appendChild(script);
    });
  }
  const fallback = $('#cea-fallback');
  const modes = all('[data-view]');
  let vehicle;
  function renderMode(mode) {
    const photo = mode === 'photo';
    modes.forEach((button) => button.setAttribute('aria-pressed', String(button.dataset.view === mode)));
    const canvas = $('#cea-stage canvas');
    if (canvas) canvas.hidden = photo;
    poster.hidden = !photo && !!activeView;
    controls.hidden = instructions.hidden = photo || !activeView;
    loading.hidden = photo || !!activeView;
    fallback.hidden = true;
    if (!photo) activeView?.resize();
  }
  async function switchView(mode) {
    const token = ++ticket;
    renderMode(mode);
    if (mode === 'photo' || activeView) return;
    try {
      engine ||= Promise.all([loadLocal('vendor/cea-three.min.js'), loadLocal('conduccion-3d.js?v=2')]).catch(
        (error) => {
          engine = null;
          throw error;
        }
      );
      await engine;
      if (!viewer.open || token !== ticket) return;
      activeView = window.ceaVehicle($('#cea-stage'), vehicle.model);
      renderMode('3d');
      $('#cea-stage canvas').addEventListener(
        'webglcontextlost',
        (event) => {
          if (viewer.open && activeView && event.target.isConnected) {
            releaseModel();
            showFallback();
          }
        },
        { once: true }
      );
    } catch (error) {
      if (token !== ticket) return;
      releaseModel();
      showFallback();
      console.warn('CEA 3D', error);
    }
  }
  function showFallback() {
    renderMode('photo');
    fallback.textContent =
      'Mostramos la foto real porque el visor 3D no pudo iniciarse. Para reintentar, selecciona Modelo 3D.';
    fallback.hidden = false;
  }
  function releaseModel() {
    const previous = activeView;
    activeView = null;
    previous?.dispose();
  }
  function openModel(course) {
    if (!course.model) return;
    vehicle = course;
    $('#cea-model-title').textContent = course.code + ' · ' + course.name;
    poster.src = siteRoot + 'assets/images/' + course.image;
    poster.alt = course.alt;
    viewer.showModal();
    switchView('3d');
  }
  modes.forEach((button) => button.addEventListener('click', () => switchView(button.dataset.view)));
  all('[data-model]').forEach((button) =>
    button.addEventListener('click', () => openModel(byCode[button.dataset.model]))
  );
  controls.addEventListener('click', (e) => {
    const button = e.target.closest('[data-orbit]');
    if (!button || !activeView) return;
    if (button.dataset.orbit === 'expand') {
      const expanded = viewer.classList.toggle('cea-expanded');
      button.setAttribute('aria-pressed', String(expanded));
      button.setAttribute('aria-label', expanded ? 'Reducir visor' : 'Ampliar visor');
      activeView.resize();
    } else activeView.action(button.dataset.orbit);
  });
  viewer.addEventListener('close', () => {
    ticket++;
    releaseModel();
    viewer.classList.remove('cea-expanded');
    $('[data-orbit="expand"]').setAttribute('aria-pressed', 'false');
    $('[data-orbit="expand"]').setAttribute('aria-label', 'Ampliar visor');
  });
  // Conservar la elección al recargar una sección sin guardar información del visitante.
  function route(initial = false) {
    const code = categoryHash();
    if (code)
      showCourse(code, {
        scroll: true,
        both: !!comboCode(),
        updateUrl: false,
        behavior: initial ? 'instant' : 'auto',
      });
    else if (location.hash) {
      const previous = history.state?.ceaCourse;
      if (current && byCode[previous]) showCourse(previous, { updateUrl: false, both: history.state.combined });
      else
        history.replaceState(
          {
            ...history.state,
            ceaCourse: current?.code || lastChoice.code,
            combined: current ? combined : lastChoice.both,
          },
          ''
        );
    }
    if (location.hash === '#inscripcion') showPath('first');
    if (location.hash === '#recategorizacion') showPath('upgrade');
    if (location.hash === '#comparar') {
      const pair = history.state?.comparison;
      if (pair) compare(...pair);
      else compare();
    }
    if (location.hash === '#requisitos') $('#requisitos').open = true;
    if (initial && !code) {
      const section = document.getElementById(location.hash.slice(1));
      if (section?.closest('#cea')) section.scrollIntoView({ block: 'start', behavior: 'instant' });
    }
  }
  window.addEventListener('hashchange', () => route());
  const courseMenu = $('.cp-courses-list').parentElement;
  // Al elegir un destino dentro de esta página, cerrar incluso si el ratón sigue sobre el enlace.
  for (const child of courseMenu.querySelectorAll(':scope > a, :scope > button')) {
    for (const event of ['pointerenter', 'focus', 'click']) {
      child.addEventListener(event, () => courseMenu.classList.remove('cea-dismissed'));
    }
  }
  all('.cp-header a[href*="/conduccion#"], .cp-header a[href*="/conduccion/#"]').forEach((link) =>
    link.addEventListener('click', () => {
      const branch = link.closest('.cp-dropdown');
      branch?.classList.remove('is-open');
      branch?.classList.add('cea-dismissed');
      branch?.querySelector('.cp-submenu-toggle')?.setAttribute('aria-expanded', 'false');
      if (link.hash === '#inscripcion') showPath('first');
      if ($('#cp-nav').classList.contains('is-open')) $('.cp-menu-toggle').click();
      if (link.hash === location.hash) route();
    })
  );
  const savedCourse = location.hash && byCode[history.state?.ceaCourse];
  // Los enlaces a una sección pueden llevar una selección inicial, por ejemplo ?curso=R#solicitud.
  const initialCode = new URLSearchParams(location.search).get('curso')?.toUpperCase();
  showCourse(categoryHash() || savedCourse?.code || byCode[initialCode]?.code || 'B1', {
    updateUrl: false,
    both: categoryHash() ? !!comboCode() : history.state?.combined,
  });
  const savedPair = location.hash === '#comparar' && history.state?.comparison;
  if (savedPair) compare(...savedPair);
  else if (combined) compare(carCode(), 'A2');
  else compare('B1', 'C1');

  const initialHash = location.hash;
  if (initialHash) {
    window.addEventListener(
      'load',
      async () => {
        await document.fonts.ready;
        if (location.hash === initialHash) route(true);
      },
      { once: true }
    );
  }
})();
