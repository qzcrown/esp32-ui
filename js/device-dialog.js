import { sha256Hex } from './sha256.js';
import { fmtBytes, fmtHeap, fmtUptime, esc } from './util.js';

const UPDATE_PATHS = [
  ['/main.py', '/main.py — 启动入口'],
  ['/core/controller.py', '/core/controller.py — GPIO 控制器'],
  ['/core/web.py', '/core/web.py — HTTP 服务'],
  ['/core/config.py', '/core/config.py — 配置'],
  ['/core/mqtt.py', '/core/mqtt.py — MQTT 上报'],
];
const MAX_UPDATE_SIZE = 200000;
const CHUNK_SIZE = 16384;

export function createDeviceDialog({ dialog, store }) {
  let openFlag = false;
  let upload = { active: false, progress: 0, message: '', tone: 'info' };
  let otaBusy = false;

  const errText = (err) => (err && err.message ? err.message : String(err));

  function template() {
    return `<div class="dialog-card">
      <header class="dialog-head">
        <div>
          <span class="eyebrow">DEVICE / SETUP</span>
          <h2>设备与网络</h2>
        </div>
        <button type="button" class="icon-btn dialog-close" data-dlg="close" aria-label="关闭设备面板">
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg>
        </button>
      </header>
      <div class="dialog-body">
        <div class="demo-callout" data-dlg="demo-callout" hidden>
          <strong>演示模式</strong>
          <span>当前页面运行在 Cloudflare Pages，没有连接真实硬件；所有操作由浏览器内的模拟器响应。要用真实设备，请通过设备地址打开本页面。</span>
        </div>

        <section class="dlg-section">
          <h3 class="dlg-title">设备概览</h3>
          <div class="info-grid">
            <div class="info-cell"><span>设备 ID</span><strong data-dlg-bind="device">—</strong></div>
            <div class="info-cell"><span>运行模式</span><strong data-dlg-bind="mode">—</strong></div>
            <div class="info-cell"><span>WiFi 状态</span><strong data-dlg-bind="wifi">—</strong></div>
            <div class="info-cell"><span>可用堆</span><strong data-dlg-bind="heap">—</strong></div>
            <div class="info-cell"><span>运行时长</span><strong data-dlg-bind="uptime">—</strong></div>
            <div class="info-cell"><span>接口地址</span><strong data-dlg-bind="api">—</strong></div>
            <div class="info-cell info-cell--wide"><span>固件版本</span><strong data-dlg-bind="fw">—</strong></div>
          </div>
        </section>

        <section class="dlg-section">
          <h3 class="dlg-title">WiFi 配网 <span class="dlg-hint">POST /api/provision</span></h3>
          <form class="form-grid" data-dlg-form="wifi" autocomplete="off">
            <label class="field">
              <span>WiFi 名称（SSID）</span>
              <input name="ssid" maxlength="32" required placeholder="例如 Home-2.4G">
            </label>
            <label class="field">
              <span>WiFi 密码</span>
              <input name="password" type="password" maxlength="64" placeholder="开放网络可留空">
            </label>
            <div class="form-actions span-2">
              <button type="submit" class="btn btn-primary">保存并重启连接</button>
              <span class="form-msg" data-dlg-msg="wifi"></span>
            </div>
          </form>
          <p class="dlg-note">设备只支持 2.4 GHz WiFi。保存后设备会重启；若页面断开，请连接到该 WiFi 后访问设备的新 IP。</p>
        </section>

        <section class="dlg-section">
          <h3 class="dlg-title">固件与文件更新 <span class="dlg-hint">OTA · ≤ 200 KB</span></h3>
          <form class="form-grid" data-dlg-form="ota">
            <label class="field">
              <span>目标文件</span>
              <select name="path">
                ${UPDATE_PATHS.map(([p, label]) => `<option value="${p}">${esc(label)}</option>`).join('')}
              </select>
            </label>
            <label class="field">
              <span>选择本地文件</span>
              <input type="file" name="file" accept=".py,.bin,.txt,text/plain">
            </label>
            <div class="form-actions span-2">
              <button type="submit" class="btn">上传并应用</button>
              <span class="form-msg" data-dlg-msg="ota"></span>
            </div>
            <div class="upload-meter span-2" data-dlg="meter" hidden>
              <div class="upload-bar"><i data-dlg="bar"></i></div>
            </div>
          </form>
          <p class="dlg-note">浏览器本地计算 SHA-256 并分块写入（16 KB / 块），写入完成后设备自动重启。请确认文件与目标路径匹配，错误的文件可能导致设备无法启动。</p>
        </section>

        <section class="dlg-section danger-zone">
          <div>
            <h3 class="dlg-title">重启设备</h3>
            <p class="dlg-note">发送 POST /api/reboot。重启会复位所有 GPIO 输出并停止 PWM。</p>
          </div>
          <button type="button" class="btn btn-danger" data-dlg="reboot">立即重启</button>
        </section>
      </div>
    </div>`;
  }

  function refreshBindings() {
    if (!openFlag) return;
    const s = store.state;
    const status = s.status || {};
    const wifi = status.wifi || {};
    const set = (name, text) => {
      const el = dialog.querySelector(`[data-dlg-bind="${name}"]`);
      if (el) el.textContent = text;
    };
    set('device', status.device_id || '—');
    set('mode', s.mode === 'demo' ? '演示模式（模拟器）' : '真实设备（HTTP API）');
    let wifiText = '—';
    if (wifi.mode === 'sta') wifiText = `STA · ${wifi.ip || '连接中'}${wifi.rssi != null ? ` · ${wifi.rssi} dBm` : ''}`;
    else if (wifi.mode === 'ap') wifiText = 'AP 热点 · 192.168.4.1';
    set('wifi', wifiText);
    set('heap', fmtHeap(status.heap_free));
    set('uptime', status.uptime_s != null ? fmtUptime(status.uptime_s) : '—');
    set('api', s.api && s.api.base ? s.api.base : '/api');
    set('fw', status.fw || '—');
    const callout = dialog.querySelector('[data-dlg="demo-callout"]');
    if (callout) callout.hidden = s.mode !== 'demo';
    const mode = dialog.querySelector('[data-dlg-bind="mode"]');
    if (mode) mode.classList.toggle('is-demo', s.mode === 'demo');

    const meter = dialog.querySelector('[data-dlg="meter"]');
    const bar = dialog.querySelector('[data-dlg="bar"]');
    const otaMsg = dialog.querySelector('[data-dlg-msg="ota"]');
    const otaBtn = dialog.querySelector('[data-dlg-form="ota"] button[type="submit"]');
    if (meter) meter.hidden = !upload.message;
    if (bar) bar.style.width = `${upload.progress}%`;
    if (otaMsg && !otaBusy) {
      otaMsg.textContent = upload.message;
      otaMsg.dataset.tone = upload.tone;
    }
    if (otaBtn) otaBtn.disabled = upload.active;
  }

  function setMsg(kind, text, tone = 'info') {
    const el = dialog.querySelector(`[data-dlg-msg="${kind}"]`);
    if (!el) return;
    el.textContent = text;
    el.dataset.tone = tone;
  }

  function open() {
    openFlag = true;
    if (!upload.active && upload.tone !== 'err') upload = { active: false, progress: 0, message: '', tone: 'info' };
    dialog.innerHTML = template();
    dialog.showModal();
    refreshBindings();
  }

  function close() {
    openFlag = false;
    if (dialog.open) dialog.close();
  }

  async function onWifiSubmit(form) {
    const ssid = form.elements.ssid.value.trim();
    const password = form.elements.password.value;
    if (!ssid) {
      setMsg('wifi', '请填写 WiFi 名称', 'err');
      return;
    }
    const btn = form.querySelector('button[type="submit"]');
    btn.disabled = true;
    setMsg('wifi', '正在保存凭证并重启…');
    try {
      await store.provision(ssid, password);
      setMsg('wifi', `已保存。设备正在重启并连接「${ssid}」`, 'ok');
    } catch (err) {
      setMsg('wifi', `配网失败：${errText(err)}`, 'err');
      btn.disabled = false;
    }
  }

  async function onOtaSubmit(form) {
    const path = form.elements.path.value;
    const file = form.elements.file.files[0];
    if (!file) {
      setMsg('ota', '请先选择要上传的文件', 'err');
      return;
    }
    if (file.size <= 0) {
      setMsg('ota', '文件内容为空', 'err');
      return;
    }
    if (file.size > MAX_UPDATE_SIZE) {
      setMsg('ota', `文件过大：${fmtBytes(file.size)}，上限为 ${fmtBytes(MAX_UPDATE_SIZE)}`, 'err');
      return;
    }
    otaBusy = true;
    upload = { active: true, progress: 2, message: '读取文件并计算 SHA-256…', tone: 'info' };
    refreshBindings();
    try {
      const bytes = new Uint8Array(await file.arrayBuffer());
      const digest = sha256Hex(bytes);
      const api = store.state.api;
      upload = { active: true, progress: 8, message: '校验并开始写入…', tone: 'info' };
      refreshBindings();
      await api.updateBegin({ path, size: bytes.length, sha256: digest });
      let offset = 0;
      while (offset < bytes.length) {
        const slice = bytes.slice(offset, offset + CHUNK_SIZE);
        await api.updateChunk(offset, slice);
        offset += slice.length;
        upload = {
          active: true,
          progress: Math.round(10 + (offset / bytes.length) * 82),
          message: `正在写入 ${path} · ${offset} / ${bytes.length} B`,
          tone: 'info',
        };
        refreshBindings();
      }
      upload = { active: true, progress: 96, message: '提交并校验 SHA-256…', tone: 'info' };
      refreshBindings();
      await api.updateCommit();
      upload = { active: false, progress: 100, message: '写入完成，设备正在重启…', tone: 'ok' };
      otaBusy = false;
      setMsg('ota', upload.message, 'ok');
      store.log(`文件写入完成：${path} (${fmtBytes(bytes.length)})`, 'ok');
      store.toast('写入完成，设备正在重启…', 'ok');
      store.beginRebootWatch(900);
      refreshBindings();
    } catch (err) {
      otaBusy = false;
      upload = { active: false, progress: 0, message: `上传失败：${errText(err)}`, tone: 'err' };
      setMsg('ota', upload.message, 'err');
      store.log(`文件写入失败：${errText(err)}`, 'err');
      store.toast(errText(err), 'error');
      refreshBindings();
    }
  }

  dialog.addEventListener('click', async (event) => {
    const target = event.target instanceof Element ? event.target : null;
    if (!target) return;
    if (target === dialog) {
      close();
      return;
    }
    const actionEl = target.closest('[data-dlg]');
    const action = actionEl ? actionEl.dataset.dlg : null;
    if (action === 'close') {
      close();
    } else if (action === 'reboot') {
      if (!window.confirm('确定要重启 ESP32 吗？正在输出的 GPIO 与 PWM 会被复位。')) return;
      actionEl.disabled = true;
      try {
        await store.reboot();
        store.toast('重启命令已发送，设备正在重启…', 'info');
      } catch (err) {
        store.toast(errText(err), 'error');
      } finally {
        actionEl.disabled = false;
      }
    }
  });

  dialog.addEventListener('submit', (event) => {
    event.preventDefault();
    const form = event.target;
    if (!(form instanceof HTMLFormElement)) return;
    const kind = form.dataset.dlgForm;
    if (kind === 'wifi') onWifiSubmit(form);
    else if (kind === 'ota') onOtaSubmit(form);
  });

  dialog.addEventListener('cancel', () => {
    openFlag = false;
  });

  store.subscribe(() => {
    if (openFlag) refreshBindings();
  });

  // Keep the uptime readout live while the dialog stays open.
  setInterval(() => {
    if (openFlag) refreshBindings();
  }, 1000);

  return { open, close, isOpen: () => openFlag };
}
