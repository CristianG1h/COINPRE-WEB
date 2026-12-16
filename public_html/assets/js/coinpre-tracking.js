/* COINPRE: Google Analytics 4 + Google Ads (consentimiento previo).
 * Las conversiones se envían al producirse la acción correspondiente.
 * No instalar los fragmentos de evento de Ads directamente en el HTML.
 * No se envían nombres, teléfonos, correos ni mensajes de WhatsApp a Google.
 */
(() => {
  'use strict';

  const GA4_ID = 'G-4E51RHPGGT';
  const GOOGLE_ADS_ID = 'AW-11144119266';
  const ADS_CONVERSIONS = Object.freeze({
    whatsapp_click: 'AW-11144119266/-dhVCN-bvLMdEOKH98Ep',
    form_success: 'AW-11144119266/xrB5CNybvLMdEOKH98Ep'
  });
  const CONSENT_KEY = 'coinpre-google-consent-v1';
  const consentValues = choice => ({
    analytics_storage: choice?.analytics ? 'granted' : 'denied',
    ad_storage: choice?.ads ? 'granted' : 'denied',
    ad_user_data: choice?.ads ? 'granted' : 'denied',
    ad_personalization: choice?.ads ? 'granted' : 'denied'
  });

  window.dataLayer = window.dataLayer || [];
  window.gtag = window.gtag || function () { window.dataLayer.push(arguments); };
  const gtag = window.gtag;
  // Consent Mode v2: se define antes de cualquier llamada de configuración.
  gtag('consent', 'default', consentValues(null));
  gtag('js', new Date());

  const readConsent = () => {
    try {
      const saved = JSON.parse(localStorage.getItem(CONSENT_KEY));
      if (saved?.version === 1 && typeof saved.analytics === 'boolean' && typeof saved.ads === 'boolean') {
        return { analytics: saved.analytics, ads: saved.ads };
      }
    } catch (_) { /* El navegador puede bloquear el almacenamiento. */ }
    return null;
  };
  const saveConsent = choice => {
    try { localStorage.setItem(CONSENT_KEY, JSON.stringify({ version: 1, ...choice })); }
    catch (_) { /* Se aplicará durante esta visita. */ }
  };

  let choice = readConsent();
  let googleTagLoaded = false;
  let analyticsConfigured = false;
  let adsConfigured = false;
  const reportedForms = new Set();

  function applyConsent(next) {
    choice = next;
    gtag('consent', 'update', consentValues(choice));
    if (!choice.analytics && !choice.ads) return;

    if (!googleTagLoaded) {
      const tag = document.createElement('script');
      tag.async = true;
      tag.src = 'https://www.googletagmanager.com/gtag/js?id=' + encodeURIComponent(choice.analytics ? GA4_ID : GOOGLE_ADS_ID);
      document.head.appendChild(tag);
      googleTagLoaded = true;
    }
    if (choice.analytics && !analyticsConfigured) {
      gtag('config', GA4_ID);
      analyticsConfigured = true;
    }
    if (choice.ads && !adsConfigured) {
      gtag('config', GOOGLE_ADS_ID);
      adsConfigured = true;
    }
  }

  if (choice) applyConsent(choice);

  // El sitio ya emite este evento desde coinpre.js. Escucharlo evita tocar
  // los enlaces, sus mensajes precargados y el mecanismo de envío del correo.
  window.addEventListener('coinpre:lead', e => {
    const detail = e.detail || {};
    if (!choice || (!choice.analytics && !choice.ads)) return;
    if (detail.event !== 'whatsapp_click' && detail.event !== 'form_success') return;

    const requestId = detail.event === 'form_success' && typeof detail.request_id === 'string'
      ? detail.request_id : '';
    if (requestId && reportedForms.has(requestId)) return;

    // El curso, los textos de WhatsApp y los campos del formulario NO se envían.
    const safePage = typeof detail.page === 'string' && /^[a-zA-Z0-9._-]+\.html$/.test(detail.page)
      ? detail.page : 'index.html';
    if (choice.analytics) {
      gtag('event', detail.event === 'form_success' ? 'generate_lead' : 'whatsapp_click', {
        method: detail.event === 'form_success' ? 'website_form' : 'whatsapp_link',
        page_name: safePage
      });
    }

    const label = ADS_CONVERSIONS[detail.event];
    if (choice.ads && label && /^AW-11144119266\/[\w-]+$/.test(label)) {
      const payload = { send_to: label };
      if (requestId) payload.transaction_id = requestId;
      gtag('event', 'conversion', payload);
    }
    if (requestId) reportedForms.add(requestId);
  });

  const css = `
    .cp-google-consent{position:fixed;z-index:2147483000;left:16px;right:16px;bottom:16px;
      max-width:660px;margin:auto;padding:20px 22px;background:#fff;color:#17223a;
      border:1px solid #dce1e8;border-radius:16px;box-shadow:0 14px 60px #0c1d3f4d;
      font:15px/1.5 Arial,sans-serif}
    .cp-google-consent h2{font:700 19px/1.3 Arial,sans-serif;margin:0 0 8px;color:#17223a}
    .cp-google-consent p{font:14px/1.55 Arial,sans-serif;margin:0 0 16px;color:#33425a}
    .cp-google-consent a{color:#145c95;text-decoration:underline}
    .cp-google-consent-actions{display:flex;flex-wrap:wrap;gap:8px}
    .cp-google-consent button{font:700 13px/1.3 Arial,sans-serif;min-height:42px;padding:10px 14px;
      border:1px solid #243454;background:white;color:#243454;border-radius:8px;cursor:pointer}
    .cp-google-consent button[data-cp-choice="all"]{background:#243454;color:white}
    .cp-google-consent button:focus-visible,.cp-consent-settings:focus-visible{outline:3px solid #f45116;outline-offset:3px}
    .cp-consent-settings{border:0;background:none;color:inherit;font:inherit;cursor:pointer;text-decoration:underline;padding:3px 5px}
    .cp-consent-settings--fixed{position:fixed;left:10px;bottom:8px;z-index:2147482000;background:#fff;
      color:#243454;border:1px solid #dce1e8;border-radius:6px;padding:6px 10px;font:12px Arial,sans-serif}
    @media(max-width:560px){.cp-google-consent{left:9px;right:9px;bottom:9px;padding:16px}
      .cp-google-consent-actions button{flex:1 1 43%}}
  `;

  function showConsentChoices() {
    document.querySelector('.cp-google-consent')?.remove();
    const panel = document.createElement('section');
    panel.className = 'cp-google-consent';
    panel.setAttribute('role', 'dialog');
    panel.setAttribute('aria-label', 'Preferencias de privacidad');
    panel.innerHTML = `<h2>Tu privacidad en COINPRE</h2>
      <p>Utilizamos Google Analytics para conocer el uso del sitio y Google Ads para medir resultados de anuncios, solo con tu autorización. Puedes rechazar, permitir solo analítica o aceptar ambas. <a href="${document.documentElement.dataset.root || '/'}cookies">Conoce la política de cookies</a>.</p>
      <div class="cp-google-consent-actions">
        <button type="button" data-cp-choice="none">Rechazar</button>
        <button type="button" data-cp-choice="analytics">Solo analítica</button>
        <button type="button" data-cp-choice="all">Aceptar ambas</button>
      </div>`;
    document.body.appendChild(panel);
    panel.querySelectorAll('[data-cp-choice]').forEach(button => {
      button.addEventListener('click', () => {
        const old = choice;
        const selected = button.dataset.cpChoice;
        const next = { analytics: selected !== 'none', ads: selected === 'all' };
        saveConsent(next);
        panel.remove();
        // Si se revocó permiso en esta misma página, recargar para no mantener
        // ninguna etiqueta que se hubiera cargado con el permiso anterior.
        if (old && ((old.analytics && !next.analytics) || (old.ads && !next.ads))) {
          location.reload();
          return;
        }
        applyConsent(next);
      });
    });
  }

  function mountPreferences() {
    const style = document.createElement('style');
    style.textContent = css;
    document.head.appendChild(style);
    const footer = document.querySelector('.cp-legal-links');
    const preferenceButton = document.createElement('button');
    preferenceButton.type = 'button';
    preferenceButton.className = 'cp-consent-settings' + (footer ? '' : ' cp-consent-settings--fixed');
    preferenceButton.textContent = 'Preferencias de cookies';
    preferenceButton.addEventListener('click', showConsentChoices);
    (footer || document.body).appendChild(preferenceButton);
    if (!choice) showConsentChoices();
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', mountPreferences, { once: true });
  else mountPreferences();
})();
