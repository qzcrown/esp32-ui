import { ApiError } from './api.js';

/**
 * In-browser simulator that follows the same contract as the ESP32 API.
 * Used only when the UI is opened from Cloudflare Pages / jsDelivr without a device.
 */
export function createDemoApi() {
  const clone = (value) => JSON.parse(JSON.stringify(value));
  const config = {
    system: { device_id: 'esp32-demo', port: 80 },
    wifi: {
      mode: 'sta',
      ap: { ssid: 'ESP32', password: '12345678', channel: 1 },
      sta: { ssid: 'PINLAB-Demo', password: '' },
    },
    gpio: { led: { pin: 2, mode: 'out', initial_state: false } },
    mqtt: {
      enabled: false, server: '', port: 1883, client_id: '', username: '', password: '',
      topic_prefix: 'esp32', interval: 30, tls: false,
    },
  };

  let values = { led: 0 };
  let pwms = {};
  let started = Date.now() - 197000;
  let rebootAt = null;
  let nextWifiIp = null;

  const delay = (ms = 70) => new Promise((resolve) => setTimeout(resolve, ms + Math.random() * 50));

  function finishRestart() {
    if (nextWifiIp) {
      nextWifiIp = null;
    }
    values = {};
    pwms = {};
    for (const [name, cfg] of Object.entries(config.gpio || {})) {
      values[name] = cfg.mode === 'in' ? 0 : (cfg.initial_state ? 1 : 0);
    }
    started = Date.now();
    rebootAt = null;
  }

  function guard() {
    if (rebootAt !== null) {
      if (Date.now() >= rebootAt) {
        finishRestart();
      } else {
        throw new ApiError('设备正在重启', 503);
      }
    }
  }

  async function enter() {
    await delay();
    guard();
  }

  function wifiStatus() {
    if (config.wifi.mode === 'ap') return { mode: 'ap', ip: null };
    return { mode: 'sta', ip: nextWifiIp ? '192.168.4.1' : (wifiDemoIp || '192.168.4.1'), rssi: -47 };
  }
  let wifiDemoIp = '192.168.4.1';

  function setDotted(key, value) {
    const parts = key.split('.');
    let cur = config;
    for (const part of parts.slice(0, -1)) {
      if (!cur[part] || typeof cur[part] !== 'object') cur[part] = {};
      cur = cur[part];
    }
    cur[parts[parts.length - 1]] = value;
  }

  function writable(key) {
    return key === 'system.device_id'
      || ['wifi.', 'gpio.', 'mqtt.'].some((prefix) => key.startsWith(prefix));
  }

  return {
    base: 'demo://esp32',
    mode: 'demo',
    async getStatus() {
      await enter();
      for (const name of Object.keys(config.gpio || {})) {
        if (!(name in values)) values[name] = 0;
      }
      return {
        device_id: config.system.device_id || 'esp32-demo',
        fw: 'MicroPython v1.29.0 (demo)',
        uptime_s: Math.floor((Date.now() - started) / 1000),
        heap_free: 112368 - ((Math.floor(Date.now() / 1000)) % 7) * 64,
        wifi: wifiStatus(),
        gpio: { ...values },
      };
    },
    async getConfig() {
      await enter();
      return clone(config);
    },
    async gpio(name, payload = {}) {
      await enter();
      const cfg = config.gpio[name];
      if (!cfg) throw new ApiError(`unknown pin: ${name}`, 404);
      const action = payload.action || 'get';
      const current = values[name] ? 1 : 0;
      if (action === 'get') {
        return { name, value: current };
      }
      if (cfg.mode === 'in' && action !== 'get') {
        throw new ApiError('pin is configured as input', 400);
      }
      if (!['set', 'toggle', 'pwm'].includes(action)) {
        throw new ApiError('unknown gpio action', 400);
      }
      if (action === 'set') {
        values[name] = payload.value ? 1 : 0;
        delete pwms[name];
      } else if (action === 'toggle') {
        values[name] = current ? 0 : 1;
        delete pwms[name];
      } else if (action === 'pwm') {
        const freq = Math.min(40000000, Math.max(10, Math.round(Number(payload.freq) || 1000)));
        const duty = Math.max(0, Math.min(1023, Math.round(Number(payload.duty) || 0)));
        pwms[name] = { freq, duty };
      }
      return { name, value: values[name] ? 1 : 0 };
    },
    async setConfig(values) {
      await enter();
      let needsReboot = false;
      const entries = Object.entries(values || {});
      for (const [key] of entries) {
        if (!writable(key)) throw new ApiError(`key not writable: ${key}`, 403);
      }
      for (const [key, value] of entries) {
        setDotted(key, clone(value));
        if (key.startsWith('wifi') || key.startsWith('mqtt')) needsReboot = true;
      }
      if (!values || !entries.some(([k]) => k.startsWith('wifi') || k.startsWith('mqtt'))) {
        // Registering gpio.* takes effect immediately, just like the device controller.
      } else {
        needsReboot = true;
        rebootAt = Date.now() + 900;
      }
      return { ok: true, needs_reboot: needsReboot };
    },
    async provision(ssid, password) {
      await enter();
      if (!ssid) throw new ApiError('ssid required', 400);
      config.wifi.sta.ssid = ssid;
      config.wifi.sta.password = password || '';
      config.wifi.mode = 'sta';
      nextWifiIp = true;
      wifiDemoIp = '192.168.4.88';
      rebootAt = Date.now() + 950;
      return { ok: true };
    },
    async reboot() {
      await enter();
      rebootAt = Date.now() + 900;
      return { ok: true };
    },
    async updateBegin(payload) {
      await enter();
      const allowed = ['/main.py', '/core/config.py', '/core/web.py', '/core/mqtt.py', '/core/controller.py'];
      if (!allowed.includes(payload.path)) throw new ApiError('path not allowed', 403);
      if (!(payload.size > 0) || payload.size > 200000 || !/^[0-9a-f]{64}$/.test(payload.sha256 || '')) {
        throw new ApiError('bad size or sha256', 400);
      }
      this._pending = { size: payload.size, written: 0 };
      return { ok: true };
    },
    async updateChunk(offset, bytes) {
      await enter();
      if (!this._pending) throw new ApiError('no update in progress', 400);
      if (offset !== this._pending.written) throw new ApiError('bad offset', 400);
      this._pending.written += bytes.length;
      if (this._pending.written > this._pending.size) throw new ApiError('update too large', 400);
      return { written: this._pending.written };
    },
    async updateCommit() {
      await enter();
      if (!this._pending || this._pending.written !== this._pending.size) {
        this._pending = null;
        throw new ApiError('incomplete update', 400);
      }
      this._pending = null;
      rebootAt = Date.now() + 950;
      return { ok: true };
    },
  };
}
