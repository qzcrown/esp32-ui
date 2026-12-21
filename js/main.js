import { createLiveApi } from './api.js';
import { createDemoApi } from './demo.js';
import { createStore } from './store.js';
import { createUI } from './ui.js';
import { esc, withTimeout } from './util.js';

function removeBoot() {
  const boot = document.getElementById('boot');
  if (boot) boot.remove();
  const fallback = document.getElementById('fallback') || document.getElementById('panel');
  if (fallback) fallback.hidden = true;
}

function showFatal(error) {
  removeBoot();
  const message = error && error.message ? error.message : String(error);
  const wrap = document.createElement('div');
  wrap.className = 'fatal';
  wrap.innerHTML = `<div class="fatal-card">
    <span class="eyebrow">CONNECTION ERROR</span>
    <h1>无法连接 ESP32</h1>
    <p>页面已经加载，但设备 API 没有响应。请确认手机或电脑仍连接到设备热点（ESP32）或与设备处于同一局域网，然后重试。</p>
    <pre>${esc(message)}</pre>
    <button type="button" class="btn btn-primary" id="fatal-retry">重新连接</button>
  </div>`;
  document.body.appendChild(wrap);
  wrap.querySelector('#fatal-retry').addEventListener('click', () => location.reload());
}

async function chooseApi() {
  const params = new URLSearchParams(location.search);
  if (params.has('demo')) return { api: createDemoApi(), mode: 'demo' };
  const explicit = window.DEVICE_API_BASE;
  if (explicit) return { api: createLiveApi(explicit), mode: 'live' };
  // Hosted build (Pages / jsDelivr preview): use the real device when the same origin
  // answers like an ESP32, otherwise fall back to the in-browser simulator.
  const live = createLiveApi('/api');
  try {
    await withTimeout(live.getStatus(), 2600, 'probe timeout');
    return { api: live, mode: 'live' };
  } catch (err) {
    return { api: createDemoApi(), mode: 'demo' };
  }
}

async function boot() {
  let root = document.getElementById('app');
  if (!root) {
    root = document.createElement('div');
    root.id = 'app';
    document.body.appendChild(root);
  }
  try {
    const { api, mode } = await chooseApi();
    const store = createStore(api, mode);
    const ui = createUI({ root, store });
    await store.init();
    ui.render();
    removeBoot();
    document.documentElement.classList.add('pinlab-ready');
    window.__PINLAB_READY = true;
    window.PINLAB_MODE = mode;
    ui.schedulePreload();
  } catch (err) {
    console.error('[pinlab] boot failed', err);
    showFatal(err);
  }
}

if (!window.__PINLAB_BOOTING__) {
  window.__PINLAB_BOOTING__ = true;
  boot();
}
