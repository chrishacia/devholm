/*! studio-track 1.0.0 | Studio Umami floor. Source: chrishacia/studio-deploy templates/analytics.
 *
 * Copy this file into the project unchanged and load it BEFORE the Umami tag:
 *
 *   <script defer src="/studio-track.js"></script>
 *   <script defer src="https://stats.hacia.net/script.js" data-website-id="ID" data-tag="main"
 *     data-domains="example.com" data-do-not-track="true" data-performance="true"
 *     data-before-send="studioTrackFilter"></script>
 *
 * With no other work it sends: session_exit, scroll_depth, outbound_link, form_start, client_error
 * and not_found. Pageviews and page speed come from the Umami tag itself.
 *
 * In the page:  <a data-track="cta_click" data-track-placement="hero">
 *               <form data-track-form="contact">   <html data-track-page="not_found">
 * From code:    studioTrack('level_start', { level: 'w1-l3' })
 *               studioTrack.screen('settings')     studioTrack.allow({ my_event: ['key'] })
 *
 * Names and keys outside the list are dropped. Values are short lower-case codes, never personal data.
 */
(function (win, doc) {
  'use strict';
  if (win.studioTrack) return;

  var events = {
    // Every property
    session_exit: ['engaged_seconds', 'last_screen'],
    outbound_link: ['host'],
    client_error: ['kind'],
    not_found: [],
    web_vital: ['metric', 'rating'],
    scroll_depth: ['percent'],
    // Sites
    cta_click: ['placement'],
    play_click: ['placement', 'target'],
    form_start: ['form'],
    contact_submit: ['result'],
    newsletter_submit: ['result'],
    social_link: ['host'],
    share: ['target'],
    video_play: ['video'],
    faq_open: ['item'],
    game_card_click: ['game'],
    merch_click: ['destination'],
    rookie_link: ['game'],
    // Games
    landing_viewed: [],
    game_loaded: ['load_bucket'],
    play_start: ['mode'],
    level_start: ['level'],
    level_complete: ['level', 'seconds_bucket'],
    death: ['level', 'cause'],
    retry: ['level'],
    run_end: ['result', 'seconds_bucket'],
    pause_open: [],
    settings_change: ['setting'],
    mute_toggle: ['state'],
    tutorial_step: ['step'],
    input_mode: ['mode'],
    store_click: [],
    sign_in: [],
    sign_in_result: ['result'],
    signup: [],
    match_start: ['mode'],
    match_end: ['mode', 'outcome'],
    socket_disconnect: ['reason'],
    ad_offer: ['placement'],
    ad_result: ['result'],
    // Apps and stores
    app_open: [],
    signup_start: [],
    registration_complete: [],
    onboarding_step: ['step'],
    onboarding_complete: [],
    feature_use: ['feature'],
    import_start: [],
    import_complete: ['result'],
    export_complete: ['result'],
    upgrade_click: ['placement'],
    product_view: ['sku'],
    add_to_cart: ['sku'],
    remove_from_cart: ['sku'],
    filter_change: ['filter'],
    checkout_handoff: [],
    purchase_start: [],
    purchase_complete: ['value_bucket'],
  };
  var okValue = /^[a-z0-9_.:-]{1,64}$/;
  var okName = /^[a-z][a-z0-9_]{0,39}$/;
  var has = function (o, k) {
    return Object.prototype.hasOwnProperty.call(o, k);
  };
  var queue = [];
  var lastScreen = '';

  function optedOut() {
    var nav = win.navigator || {};
    if (nav.globalPrivacyControl === true) return true;
    if (nav.doNotTrack === '1' || nav.doNotTrack === 'yes' || win.doNotTrack === '1') return true;
    try {
      return !!win.localStorage.getItem('umami.disabled');
    } catch (e) {
      return false;
    }
  }

  function clean(name, data) {
    if (!has(events, name)) return null;
    var out = {};
    Object.keys(data || {}).forEach(function (key) {
      var raw = data[key];
      if (events[name].indexOf(key) < 0) return;
      if (typeof raw !== 'string' && !(typeof raw === 'number' && isFinite(raw))) return;
      if (okValue.test(String(raw))) out[key] = String(raw);
    });
    return out;
  }

  function send(call) {
    if (win.umami && typeof win.umami.track === 'function') {
      call(win.umami);
      return;
    }
    if (queue.length < 20) queue.push(call); // The tag is still loading.
  }
  function flush() {
    if (!win.umami || typeof win.umami.track !== 'function') return;
    queue.splice(0).forEach(function (call) {
      call(win.umami);
    });
  }

  function track(name, data) {
    var props = clean(name, data);
    if (!props || optedOut()) return false;
    send(function (umami) {
      umami.track(name, props);
    });
    return true;
  }
  // Add a project's own events. Shared names keep their keys.
  track.allow = function (more) {
    Object.keys(more).forEach(function (name) {
      if (okName.test(name) && !has(events, name) && Array.isArray(more[name]))
        events[name] = more[name].slice(0, 6);
    });
  };
  // A screen change inside a game or app that has no address of its own: counts as a page.
  track.screen = function (name) {
    if (!okValue.test(name) || optedOut()) return false;
    lastScreen = name;
    send(function (umami) {
      umami.track(function (base) {
        return Object.assign({}, base, { url: '/screen/' + name, title: name });
      });
    });
    return true;
  };
  win.studioTrack = track;

  // Umami calls this before every send. It honours Global Privacy Control, and keeps campaign codes
  // while dropping every other query value and the hash, which can hold tokens or email addresses.
  function strip(address) {
    if (!address) return address;
    try {
      var url = new URL(address, win.location.href);
      var keep = new URLSearchParams();
      url.searchParams.forEach(function (value, key) {
        if (
          /^(utm_(source|medium|campaign|content|term)|ref)$/.test(key) &&
          /^[\w.~-]{1,64}$/.test(value)
        )
          keep.set(key, value);
      });
      url.search = keep.toString();
      url.hash = '';
      return address.charAt(0) === '/' ? url.pathname + url.search : url.toString();
    } catch (e) {
      return '';
    }
  }
  win.studioTrackFilter = function (type, payload) {
    if (optedOut()) return null;
    var missing = doc.documentElement.getAttribute('data-track-page') === 'not_found';
    var next = Object.assign({}, payload, { url: missing ? '/404' : strip(payload.url) });
    if (payload.referrer) next.referrer = strip(payload.referrer);
    return next;
  };

  // Clicks. data-track on a link or button names the event; links that leave the site are automatic.
  function onClick(event) {
    if (event.type === 'auxclick' && event.button !== 1) return;
    var target = event.target && event.target.closest ? event.target : null;
    var marked = target && target.closest('[data-track]');
    if (marked) {
      var props = {};
      Array.prototype.forEach.call(marked.attributes, function (attr) {
        if (attr.name.indexOf('data-track-') === 0)
          props[attr.name.slice(11).replace(/-/g, '_')] = attr.value;
      });
      track(marked.getAttribute('data-track'), props);
    }
    var link = target && target.closest('a[href]');
    if (link && /^https?:$/.test(link.protocol) && link.hostname !== win.location.hostname) {
      track('outbound_link', { host: link.hostname });
    }
  }
  doc.addEventListener('click', onClick, true);
  doc.addEventListener('auxclick', onClick, true);

  var formsStarted = {};
  doc.addEventListener('focusin', function (event) {
    var form =
      event.target && event.target.closest && event.target.closest('form[data-track-form]');
    var name = form && form.getAttribute('data-track-form');
    if (!name || has(formsStarted, name)) return;
    formsStarted[name] = 1;
    track('form_start', { form: name });
  });

  // Scroll depth: each step once per address, and only once the visitor scrolls.
  var depths = {},
    depthPath = win.location.pathname;
  win.addEventListener(
    'scroll',
    function () {
      if (depthPath !== win.location.pathname) {
        depths = {};
        depthPath = win.location.pathname;
      }
      var total = doc.documentElement.scrollHeight;
      var seen = total ? ((win.scrollY + win.innerHeight) / total) * 100 : 100;
      [25, 50, 75, 100].forEach(function (percent) {
        if (seen + 0.5 >= percent && !depths[percent]) {
          depths[percent] = 1;
          track('scroll_depth', { percent: percent });
        }
      });
    },
    { passive: true }
  );

  // Errors: one per kind per page load. Only the kind is sent, never the message.
  var kinds = {};
  function fail(kind) {
    if (!kinds[kind]) {
      kinds[kind] = 1;
      track('client_error', { kind: kind });
    }
  }
  win.addEventListener(
    'error',
    function (event) {
      var from = event.target;
      var address = from && from !== win && (from.src || from.href);
      if (!address) {
        fail('js');
        return;
      }
      // An ad blocker stopping the tracker is not a fault in the page.
      if (String(address).indexOf('stats.hacia.net') < 0) fail('asset');
    },
    true
  );
  win.addEventListener('unhandledrejection', function () {
    fail('js');
  });

  // Exit: once, the first time the page is hidden. "unload" is not reliable on phones.
  var now = function () {
    return win.performance.now();
  };
  var since = doc.visibilityState === 'hidden' ? null : now(),
    engaged = 0,
    exited = false;
  function bucket(seconds) {
    var out = '0';
    [5, 15, 30, 60, 120, 300, 600].forEach(function (step) {
      if (seconds >= step) out = String(step);
    });
    return out;
  }
  function leave() {
    if (since !== null) engaged += now() - since;
    since = null;
    if (exited) return;
    exited = true;
    var props = { engaged_seconds: bucket(engaged / 1000) };
    if (lastScreen) props.last_screen = lastScreen;
    track('session_exit', props);
  }
  doc.addEventListener('visibilitychange', function () {
    if (doc.visibilityState === 'hidden') leave();
    else if (since === null) since = now();
  });
  win.addEventListener('pagehide', leave);

  if (doc.documentElement.getAttribute('data-track-page') === 'not_found') track('not_found');
  doc.addEventListener('DOMContentLoaded', flush);
  win.addEventListener('load', flush);
  // Umami loads with the page or after a consent or age gate, so keep looking for a while.
  var tries = 0,
    timer = win.setInterval(function () {
      flush();
      if (win.umami || ++tries > 120) win.clearInterval(timer);
    }, 500);
  if (timer && timer.unref) timer.unref();
})(window, document);
