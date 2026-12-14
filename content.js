/*!
 * Reels Speed - Instagram icin oynatma hizi kontrolu
 * Varsayilan: 2x | Aralik: 0.25x - 3x
 */
(() => {
  'use strict';

  // Ayni sayfaya iki kez enjekte edilirse ikinci kez calismasin
  if (window.__reelsSpeedInjected) return;
  window.__reelsSpeedInjected = true;

  const DEFAULTS = { enabled: true, speed: 2, pos: null };
  const MIN_SPEED = 0.25;
  const MAX_SPEED = 3;
  const STEP = 0.25;
  const PRESETS = [1, 1.25, 1.5, 2, 2.5, 3];

  const state = {
    enabled: DEFAULTS.enabled,
    speed: DEFAULTS.speed,
    pos: null
  };

  const videos = new Set();
  let hostEl = null;
  let ui = null;
  let panelOpen = false;
  let drag = null;
  let savePosTimer = 0;
  let scanTimer = 0;

  /* ---------------------------------------------------------------- utils */

  const round2 = (n) => Math.round(n * 100) / 100;

  function clampSpeed(n) {
    const v = Number(n);
    if (!Number.isFinite(v)) return DEFAULTS.speed;
    return Math.min(MAX_SPEED, Math.max(MIN_SPEED, round2(v)));
  }

  function formatSpeed(n) {
    const s = Number.isInteger(n)
      ? String(n)
      : n.toFixed(2).replace(/0+$/, '').replace(/\.$/, '');
    return s + 'x';
  }

  function targetRate() {
    return state.enabled ? state.speed : 1;
  }

  /* --------------------------------------------------------------- video */

  function applyRate(video) {
    const rate = targetRate();
    try {
      // defaultPlaybackRate, kaynak degisiminde hizin korunmasini saglar
      if (video.defaultPlaybackRate !== rate) video.defaultPlaybackRate = rate;
      if (video.playbackRate !== rate) video.playbackRate = rate;
      video.preservesPitch = true;
    } catch (_) {
      /* bazi videolarda kilitli olabilir, sessizce gec */
    }
  }

  function watchVideo(video) {
    if (!(video instanceof HTMLVideoElement) || videos.has(video)) return;
    videos.add(video);

    const enforce = () => applyRate(video);

    // Instagram bazi durumlarda hizi 1'e geri alir; tekrar uygula
    ['loadstart', 'loadedmetadata', 'canplay', 'play', 'playing', 'ratechange', 'seeked'].forEach(
      (ev) => video.addEventListener(ev, enforce, true)
    );

    applyRate(video);
  }

  function scan() {
    document.querySelectorAll('video').forEach(watchVideo);
    for (const v of videos) {
      if (!v.isConnected) videos.delete(v);
    }
  }

  function scheduleScan() {
    if (scanTimer) return;
    scanTimer = window.setTimeout(() => {
      scanTimer = 0;
      scan();
    }, 120);
  }

  function syncAll() {
    scan();
    for (const v of videos) applyRate(v);
    updateUI();
  }

  /* --------------------------------------------------------------- storage */

  function storageGet(defaults, cb) {
    try {
      chrome.storage.local.get(defaults, (res) => {
        if (chrome.runtime && chrome.runtime.lastError) {
          cb(null);
          return;
        }
        cb(res || null);
      });
    } catch (_) {
      cb(null);
    }
  }

  function storageSet(obj) {
    try {
      chrome.storage.local.set(obj);
    } catch (_) {
      /* eklenti guncellenince context gecersiz olabilir */
    }
  }

  function saveSettings() {
    storageSet({ enabled: state.enabled, speed: state.speed });
  }

  function loadSettings() {
    storageGet(DEFAULTS, (res) => {
      if (!res) return;
      state.enabled = res.enabled !== false;
      state.speed = clampSpeed(res.speed);
      state.pos =
        res.pos && Number.isFinite(res.pos.left) && Number.isFinite(res.pos.top)
          ? { left: res.pos.left, top: res.pos.top }
          : null;

      applySavedPosition();
      syncAll();
    });
  }

  /* -------------------------------------------------------------- eylemler */

  function setSpeed(value) {
    state.speed = clampSpeed(value);
    state.enabled = true;
    saveSettings();
    syncAll();
  }

  function stepSpeed(dir) {
    setSpeed(state.speed + dir * STEP);
  }

  function toggleEnabled() {
    state.enabled = !state.enabled;
    saveSettings();
    syncAll();
  }

  /* -------------------------------------------------------------- konum/UI */

  function applySavedPosition() {
    if (!hostEl || !state.pos) return;
    const { left, top } = clampPosition(state.pos.left, state.pos.top);
    placeAt(left, top);
  }

  function clampPosition(left, top) {
    const rect = hostEl ? hostEl.getBoundingClientRect() : { width: 60, height: 40 };
    const maxLeft = Math.max(4, window.innerWidth - rect.width - 4);
    const maxTop = Math.max(4, window.innerHeight - rect.height - 4);
    return {
      left: Math.min(Math.max(4, left), maxLeft),
      top: Math.min(Math.max(4, top), maxTop)
    };
  }

  function placeAt(left, top) {
    hostEl.style.left = left + 'px';
    hostEl.style.top = top + 'px';
    hostEl.style.right = 'auto';
    hostEl.style.bottom = 'auto';
  }

  function savePositionSoon() {
    if (!hostEl) return;
    window.clearTimeout(savePosTimer);
    savePosTimer = window.setTimeout(() => {
      const r = hostEl.getBoundingClientRect();
      state.pos = { left: Math.round(r.left), top: Math.round(r.top) };
      storageSet({ pos: state.pos });
    }, 300);
  }

  function setPanel(open) {
    panelOpen = open;
    if (!ui) return;
    ui.wrap.classList.toggle('open', open);
    ui.panel.setAttribute('aria-hidden', String(!open));
    if (open) positionPanel();
  }

  function positionPanel() {
    if (!hostEl || !ui) return;
    const r = hostEl.getBoundingClientRect();
    ui.wrap.classList.toggle('below', r.top < 320);
    ui.wrap.classList.toggle('align-right', r.left > window.innerWidth - 280);
  }

  function updateUI() {
    if (!ui) return;

    const on = state.enabled;
    ui.wrap.classList.toggle('off', !on);
    ui.badge.textContent = on ? formatSpeed(state.speed) : 'Kapalı';
    ui.badge.title = on
      ? 'Oynatma hızı: ' + formatSpeed(state.speed) + ' (sürükleyerek taşı)'
      : 'Hız kontrolü kapalı';
    ui.value.textContent = formatSpeed(state.speed);
    ui.switch.classList.toggle('on', on);
    ui.switch.setAttribute('aria-checked', String(on));
    ui.chips.forEach((chip) => {
      chip.classList.toggle('active', Number(chip.dataset.speed) === state.speed);
    });
  }

  /* ------------------------------------------------------------------- CSS */

  const CSS = `
    :host { all: initial; }
    * { box-sizing: border-box; }
    .wrap {
      position: relative;
      font: 600 13px/1.2 -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif;
      color: #fff;
      -webkit-font-smoothing: antialiased;
      user-select: none;
    }
    button { font: inherit; color: inherit; border: 0; background: none; cursor: pointer; padding: 0; }

    .badge {
      display: flex; align-items: center; justify-content: center;
      min-width: 46px; height: 40px; padding: 0 12px;
      border: 1px solid rgba(255,255,255,.16);
      border-radius: 999px;
      background: rgba(16,16,16,.72);
      -webkit-backdrop-filter: blur(12px);
      backdrop-filter: blur(12px);
      color: #fff;
      font-weight: 800; font-size: 13px; letter-spacing: .2px;
      box-shadow: 0 6px 20px rgba(0,0,0,.4);
      opacity: .55;
      transition: opacity .15s ease, transform .15s ease, background .15s ease;
      touch-action: none;
    }
    .badge:hover { opacity: 1; transform: translateY(-1px); background: rgba(26,26,26,.9); }
    .wrap.open .badge { opacity: 1; }
    .wrap.off .badge { color: #ff9c9c; }

    .panel {
      position: absolute;
      left: 0; bottom: calc(100% + 10px);
      width: 240px;
      padding: 12px;
      border: 1px solid rgba(255,255,255,.12);
      border-radius: 16px;
      background: rgba(16,16,16,.94);
      -webkit-backdrop-filter: blur(20px);
      backdrop-filter: blur(20px);
      box-shadow: 0 18px 48px rgba(0,0,0,.55);
      display: none;
    }
    .wrap.open .panel { display: block; animation: rs-pop .14s ease-out both; }
    .wrap.below .panel { bottom: auto; top: calc(100% + 10px); }
    .wrap.align-right .panel { left: auto; right: 0; }
    @keyframes rs-pop {
      from { opacity: 0; transform: translateY(6px) scale(.98); }
      to   { opacity: 1; transform: none; }
    }

    .head {
      display: flex; align-items: center; justify-content: space-between;
      margin: 0 2px 10px;
    }
    .title { font-size: 12px; font-weight: 700; letter-spacing: .2px; color: rgba(255,255,255,.9); }
    .close {
      width: 22px; height: 22px; border-radius: 7px;
      font-size: 11px; line-height: 1; color: rgba(255,255,255,.6);
      display: flex; align-items: center; justify-content: center;
    }
    .close:hover { background: rgba(255,255,255,.1); color: #fff; }

    .grid { display: grid; grid-template-columns: repeat(3, 1fr); gap: 6px; }
    .chip {
      height: 32px; border-radius: 9px;
      background: rgba(255,255,255,.07);
      border: 1px solid rgba(255,255,255,.08);
      color: rgba(255,255,255,.85);
      font-size: 12px; font-weight: 700;
      transition: background .12s ease, color .12s ease, border-color .12s ease;
    }
    .chip:hover { background: rgba(255,255,255,.14); color: #fff; }
    .chip.active { background: #fff; border-color: #fff; color: #111; }

    .stepper {
      display: flex; align-items: center; gap: 8px;
      margin-top: 10px; padding: 4px;
      border-radius: 11px;
      background: rgba(255,255,255,.05);
      border: 1px solid rgba(255,255,255,.08);
    }
    .step {
      width: 30px; height: 28px; border-radius: 8px;
      background: rgba(255,255,255,.09);
      font-size: 16px; font-weight: 700; line-height: 1;
      display: flex; align-items: center; justify-content: center;
    }
    .step:hover { background: rgba(255,255,255,.18); }
    .value {
      flex: 1; text-align: center;
      font-size: 15px; font-weight: 800; font-variant-numeric: tabular-nums;
    }

    .row {
      display: flex; align-items: center; justify-content: space-between;
      margin-top: 10px; padding: 0 2px;
    }
    .lbl { font-size: 12px; font-weight: 600; color: rgba(255,255,255,.75); }
    .switch {
      width: 38px; height: 22px; border-radius: 999px;
      background: rgba(255,255,255,.16);
      position: relative;
      transition: background .15s ease;
    }
    .switch i {
      position: absolute; top: 3px; left: 3px;
      width: 16px; height: 16px; border-radius: 50%;
      background: #fff;
      transition: transform .15s ease;
    }
    .switch.on { background: #3b82f6; }
    .switch.on i { transform: translateX(16px); }

    .hint {
      margin-top: 11px;
      font-size: 10.5px; font-weight: 500;
      color: rgba(255,255,255,.4);
      text-align: center;
      letter-spacing: .1px;
    }
  `;

  /* -------------------------------------------------------------------- UI */

  function buildUI() {
    if (hostEl || !document.body) return;

    hostEl = document.createElement('div');
    hostEl.id = 'reels-speed-root';
    hostEl.style.cssText =
      'position:fixed;right:16px;bottom:16px;z-index:2147483647;';

    const root = hostEl.attachShadow({ mode: 'open' });
    root.innerHTML =
      '<style>' + CSS + '</style>' +
      '<div class="wrap">' +
      '  <div class="panel" role="dialog" aria-label="Oynatma hızı" aria-hidden="true">' +
      '    <div class="head">' +
      '      <span class="title">Oynatma hızı</span>' +
      '      <button class="close" type="button" aria-label="Kapat" title="Kapat">✕</button>' +
      '    </div>' +
      '    <div class="grid">' +
      PRESETS.map((p) => '<button class="chip" type="button" data-speed="' + p + '">' + formatSpeed(p) + '</button>').join('') +
      '    </div>' +
      '    <div class="stepper">' +
      '      <button class="step" type="button" data-step="-1" aria-label="Yavaşlat" title="Yavaşlat">−</button>' +
      '      <span class="value">' + formatSpeed(state.speed) + '</span>' +
      '      <button class="step" type="button" data-step="1" aria-label="Hızlandır" title="Hızlandır">+</button>' +
      '    </div>' +
      '    <div class="row">' +
      '      <span class="lbl">Etkin</span>' +
      '      <button class="switch on" type="button" role="switch" aria-checked="true" aria-label="Etkinleştir / kapat"><i></i></button>' +
      '    </div>' +
      '    <div class="hint">Alt + ↑ / ↓ · Alt + 0 → 1x</div>' +
      '  </div>' +
      '  <button class="badge" type="button" title="Oynatma hızı">' + formatSpeed(state.speed) + '</button>' +
      '</div>';

    document.documentElement.appendChild(hostEl);

    const wrap = root.querySelector('.wrap');
    const panel = root.querySelector('.panel');
    const badge = root.querySelector('.badge');
    const value = root.querySelector('.value');
    const sw = root.querySelector('.switch');
    const closeBtn = root.querySelector('.close');
    const chips = Array.prototype.slice.call(root.querySelectorAll('.chip'));

    ui = { wrap, panel, badge, value, switch: sw, chips };

    // Instagram'in kendi klavye/tiklayici dinleyicilerine olaylari sizdirma
    ['pointerdown', 'pointerup', 'mousedown', 'mouseup', 'click', 'dblclick', 'keydown', 'keyup', 'keypress'].forEach(
      (ev) => hostEl.addEventListener(ev, (e) => e.stopPropagation())
    );

    /* --- panel ac/kapa (surukleme ile birlikte) --- */

    badge.addEventListener('click', (e) => {
      if (e.detail === 0) setPanel(!panelOpen); // klavye ile tetiklenen click
    });

    badge.addEventListener('pointerdown', (e) => {
      if (e.button !== 0) return;
      const r = hostEl.getBoundingClientRect();
      drag = {
        id: e.pointerId,
        x: e.clientX,
        y: e.clientY,
        left: r.left,
        top: r.top,
        moved: false
      };
      try {
        badge.setPointerCapture(e.pointerId);
      } catch (_) {}
    });

    badge.addEventListener('pointermove', (e) => {
      if (!drag || drag.id !== e.pointerId) return;
      const dx = e.clientX - drag.x;
      const dy = e.clientY - drag.y;

      if (!drag.moved && Math.abs(dx) + Math.abs(dy) < 6) return;
      drag.moved = true;

      const next = clampPosition(drag.left + dx, drag.top + dy);
      placeAt(next.left, next.top);
      if (panelOpen) positionPanel();
    });

    badge.addEventListener('pointerup', (e) => {
      if (!drag || drag.id !== e.pointerId) return;
      const moved = drag.moved;
      drag = null;
      try {
        badge.releasePointerCapture(e.pointerId);
      } catch (_) {}

      if (moved) {
        savePositionSoon();
      } else {
        setPanel(!panelOpen);
      }
    });

    badge.addEventListener('pointercancel', () => {
      drag = null;
    });

    /* --- panel icindeki kontroller --- */

    closeBtn.addEventListener('click', () => setPanel(false));

    chips.forEach((chip) => {
      chip.addEventListener('click', () => setSpeed(Number(chip.dataset.speed)));
    });

    root.querySelectorAll('.step').forEach((btn) => {
      btn.addEventListener('click', () => stepSpeed(Number(btn.dataset.step)));
    });

    sw.addEventListener('click', toggleEnabled);

    // Panel acikken disariya tiklayinca kapat
    document.addEventListener(
      'click',
      (e) => {
        if (!panelOpen) return;
        const path = typeof e.composedPath === 'function' ? e.composedPath() : [];
        if (path.indexOf(hostEl) !== -1) return;
        setPanel(false);
      },
      true
    );

    updateUI();
  }

  /* ----------------------------------------------------------------- klavye */

  function isTyping() {
    const el = document.activeElement;
    if (!el || !el.tagName) return false;
    const tag = el.tagName;
    return (
      tag === 'INPUT' ||
      tag === 'TEXTAREA' ||
      tag === 'SELECT' ||
      el.isContentEditable === true
    );
  }

  function onKeyDown(e) {
    if (!e.altKey || e.ctrlKey || e.metaKey || e.shiftKey) return;
    if (isTyping()) return;

    if (e.code === 'ArrowUp' || e.code === 'NumpadAdd') {
      stepSpeed(1);
    } else if (e.code === 'ArrowDown' || e.code === 'NumpadSubtract') {
      stepSpeed(-1);
    } else if (e.code === 'Digit0') {
      setSpeed(1);
    } else if (e.code === 'Digit2') {
      setSpeed(2);
    } else {
      return;
    }

    e.preventDefault();
    e.stopPropagation();
  }

  /* ------------------------------------------------------------------ baslat */

  function boot() {
    buildUI();
    loadSettings();
    scan();

    const mo = new MutationObserver(scheduleScan);
    mo.observe(document.documentElement, { childList: true, subtree: true });

    // Emniyet agi: bazi video degisimleri mutation uretmez
    window.setInterval(scan, 2000);

    document.addEventListener('keydown', onKeyDown, true);

    window.addEventListener('resize', () => {
      if (state.pos) applySavedPosition();
      if (panelOpen) positionPanel();
    });

    document.addEventListener('visibilitychange', () => {
      if (!document.hidden) syncAll();
    });
  }

  if (document.body) {
    boot();
  } else {
    document.addEventListener(
      'DOMContentLoaded',
      () => {
        boot();
      },
      { once: true }
    );
  }
})();
