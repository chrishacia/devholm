// devholm.com only; see docs/devholm-com-privacy.md. This file loads the studio script and the Umami tag itself,
// so if it fails to load, nothing is sent.
(function () {
  'use strict';
  if (!/^(www\.)?devholm\.com$/.test(window.location.hostname)) return;
  var nav = window.navigator;
  if (nav.globalPrivacyControl === true || nav.doNotTrack === '1' || nav.doNotTrack === 'yes')
    return;
  var root = document.documentElement;
  // The 404 page has no address of its own, so its mark on <html> follows what is on screen.
  function markMissing() {
    if (document.querySelector('[data-not-found]'))
      root.setAttribute('data-track-page', 'not_found');
    else root.removeAttribute('data-track-page');
  }
  markMissing();
  // Admin pages and invitation links are never sent: their addresses and titles are private.
  window.devholmTrackFilter = function (type, payload) {
    if (/^\/+(admin|invite)(\/|$)/i.test(window.location.pathname)) return null;
    if (/\/(admin|invite)(\/|$)/.test(payload.url || '')) return null;
    if (typeof window.studioTrackFilter !== 'function') return null;
    if (/\/(admin|invite)(\/|$|\?)/.test(payload.referrer || '')) payload.referrer = '';
    markMissing();
    return window.studioTrackFilter(type, payload);
  };
  // Capture, so the mark is there before studio-track.js looks for it.
  document.addEventListener(
    'focusin',
    function (event) {
      var form = event.target && event.target.closest && event.target.closest('form');
      if (form && window.location.pathname === '/contact')
        form.setAttribute('data-track-form', 'contact');
    },
    true
  );

  var tag = {
    'data-website-id': 'ba97839f-24ba-4b4a-9bb3-facee2a890b0',
    'data-tag': 'main',
    'data-domains': 'devholm.com,www.devholm.com',
    'data-do-not-track': 'true',
    'data-performance': 'true',
    'data-before-send': 'devholmTrackFilter',
  };
  function load(src, attributes) {
    var script = document.createElement('script');
    script.async = false; // Keep the order: studio script first, then the tag.
    script.src = src;
    Object.keys(attributes).forEach(function (name) {
      script.setAttribute(name, attributes[name]);
    });
    document.head.appendChild(script);
  }
  load('/studio-track.js', {});
  load('https://stats.hacia.net/script.js', tag);
})();
