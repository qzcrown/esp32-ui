import { PINOUT, PIN_BY_GPIO, canPwm, pinState } from './pins.js';
import { clamp, dutyToRaw, fmtFreq, PWM_FREQ_MIN, PWM_FREQ_MAX } from './util.js';

const POLL_MS = 3000;
const MAX_LOG = 7;

function blankPin(base) {
  return {
    ...base,
    name: null,
    registered: false,
    mode: null,
    pullUp: false,
    value: null,
    pwm: { active: false, freq: 1000, dutyPercent: 50, dutyRaw: 512 },
    pending: 0,
    _regPromise: null,
  };
}

export function createStore(api, mode) {
  const listeners = new Set();
  const eventListeners = new Map();
  const queues = new Map();
  const initialPin = 'gpio2';

  const state = {
    mode,
    api,
    ready: false,
    connection: 'connecting',
    rebooting: false,
    status: null,
    statusAt: 0,
    config: { gpio: {} },
    pins: {},
    selectedKey: initialPin,
    view: '2d',
    logs: [],
    logSeq: 0,
    _watch: 0,
  };
  for (const base of PINOUT) state.pins[base.key] = blankPin(base);

  function emit() {
    for (const fn of [...listeners]) {
      try {
        fn(state);
      } catch (err) {
        console.error('[pinlab] listener error', err);
      }
    }
  }

  function subscribe(fn) {
    listeners.add(fn);
    return () => listeners.delete(fn);
  }

  function on(event, fn) {
    if (!eventListeners.has(event)) eventListeners.set(event, new Set());
    eventListeners.get(event).add(fn);
    return () => eventListeners.get(event)?.delete(fn);
  }

  function emitEvent(event, payload) {
    for (const fn of [...(eventListeners.get(event) || [])]) {
      try {
        fn(payload);
      } catch (err) {
        console.error('[pinlab] event handler error', err);
      }
    }
  }

  let lastErrorToast = { key: '', at: 0 };

  function toast(message, tone = 'info') {
    const now = Date.now();
    if (tone === 'error') {
      // A reboot / WiFi hiccup usually fails several queued actions at once; show one toast.
      if (lastErrorToast.key === message && now - lastErrorToast.at < 3500) return;
      lastErrorToast = { key: message, at: now };
    }
    emitEvent('toast', { message, tone });
  }

  function log(text, tone = 'ok') {
    state.logSeq += 1;
    state.logs.unshift({ id: state.logSeq, ts: Date.now(), text, tone });
    if (state.logs.length > MAX_LOG) state.logs.length = MAX_LOG;
  }

  /**
   * Merge device config + status into live pin state objects.
   * Existing pin objects are mutated so views can keep references.
   */
  function syncPins({ resetPwm = false } = {}) {
    const cfgGpio = (state.config && state.config.gpio) || {};
    for (const pin of Object.values(state.pins)) {
      pin.name = null;
      pin.registered = false;
      pin.mode = null;
      pin.pullUp = false;
      if (pin.kind !== 'power') pin.value = null;
      if (resetPwm) pin.pwm = { active: false, freq: 1000, dutyPercent: 50, dutyRaw: 512 };
    }
    for (const [name, cfg] of Object.entries(cfgGpio)) {
      if (!cfg || typeof cfg !== 'object') continue;
      const meta = PIN_BY_GPIO.get(Number(cfg.pin));
      if (!meta) continue;
      const pin = state.pins[meta.key];
      if (pin.registered) continue; // first config entry for a pin wins
      pin.name = name;
      pin.registered = true;
      pin.mode = cfg.mode === 'in' ? 'in' : 'out';
      pin.pullUp = !!cfg.pull_up;
    }
    const gpios = (state.status && state.status.gpio) || {};
    for (const pin of Object.values(state.pins)) {
      if (pin.kind === 'power' || !pin.registered) continue;
      if (Object.prototype.hasOwnProperty.call(gpios, pin.name)) {
        const raw = gpios[pin.name];
        pin.value = raw === null || raw === undefined ? null : (Number(raw) ? 1 : 0);
      }
    }
  }

  function uniqueName(gpio) {
    const gpioCfg = (state.config && state.config.gpio) || {};
    let name = `io${gpio}`;
    let n = 2;
    while (Object.prototype.hasOwnProperty.call(gpioCfg, name) && Number(gpioCfg[name]?.pin) !== gpio) {
      name = `io${gpio}_${n}`;
      n += 1;
    }
    return name;
  }

  function ensureRegistered(pin, wantedMode) {
    if (pin.kind === 'power') return Promise.reject(new Error('电源引脚不支持 GPIO 控制'));
    if (pin.registered) {
      if (pin.mode !== wantedMode) {
        const current = pin.mode === 'in' ? '输入' : '输出';
        return Promise.reject(new Error(`GPIO${pin.gpio} 在配置中已注册为${current}模式`));
      }
      return Promise.resolve(pin.name);
    }
    if (pin._regPromise) return pin._regPromise;
    const name = uniqueName(pin.gpio);
    const cfg = wantedMode === 'in'
      ? { pin: pin.gpio, mode: 'in', pull_up: true }
      : { pin: pin.gpio, mode: 'out', initial_state: false };
    pin._regPromise = (async () => {
      await api.setConfig({ [`gpio.${name}`]: cfg });
      if (!state.config.gpio || typeof state.config.gpio !== 'object') state.config.gpio = {};
      state.config.gpio[name] = cfg;
      pin.name = name;
      pin.registered = true;
      pin.mode = wantedMode;
      pin.pullUp = wantedMode === 'in';
      if (wantedMode === 'out' && pin.value === null) pin.value = 0;
      log(`注册 ${name} → GPIO${pin.gpio} (${wantedMode === 'in' ? '输入' : '输出'})`, 'info');
      emit();
      return name;
    })().finally(() => {
      pin._regPromise = null;
    });
    return pin._regPromise;
  }

  function enqueue(key, task) {
    const prev = queues.get(key) || Promise.resolve();
    const run = prev.catch(() => {}).then(task);
    queues.set(key, run);
    run.catch(() => {}).finally(() => {
      if (queues.get(key) === run) queues.delete(key);
    });
    return run;
  }

  async function pinAction(pin, label, task) {
    pin.pending += 1;
    emit();
    try {
      return await task();
    } catch (err) {
      const message = err && err.message ? err.message : String(err);
      log(`${label} 失败：${message}`, 'err');
      toast(message, 'error');
      return undefined;
    } finally {
      pin.pending = Math.max(0, pin.pending - 1);
      emit();
    }
  }

  let pollTimer = null;
  let polling = false;

  async function refreshStatus() {
    if (polling || state.rebooting) return;
    polling = true;
    try {
      const status = await api.getStatus();
      const wasOffline = state.connection === 'offline';
      state.status = status;
      state.statusAt = Date.now();
      state.connection = 'online';
      if (wasOffline) {
        // The device may have rebooted while we could not reach it: resync everything.
        try {
          const cfg = await api.getConfig();
          state.config = cfg || state.config;
        } catch (err) { /* keep previous config */ }
        syncPins({ resetPwm: true });
        log('连接已恢复，状态已重新同步', 'info');
      } else {
        syncPins({ resetPwm: false });
      }
      emit();
    } catch (err) {
      if (state.connection !== 'offline') {
        state.connection = 'offline';
        emit();
      }
    } finally {
      polling = false;
    }
  }

  function startPolling() {
    if (pollTimer) return;
    pollTimer = setInterval(() => {
      if (!document.hidden) refreshStatus();
    }, POLL_MS);
    document.addEventListener('visibilitychange', () => {
      if (!document.hidden) refreshStatus();
    });
  }

  async function init() {
    state.connection = 'connecting';
    emit();
    const [status, config] = await Promise.all([api.getStatus(), api.getConfig()]);
    state.status = status;
    state.statusAt = Date.now();
    state.config = config || { gpio: {} };
    state.connection = 'online';
    syncPins({ resetPwm: true });
    state.ready = true;
    if (!state.selectedKey || !state.pins[state.selectedKey]) state.selectedKey = 'gpio2';
    emit();
    startPolling();
  }

  // ---- UI actions (selection / view) ----
  function select(key) {
    if (!state.pins[key] || state.selectedKey === key) return;
    state.selectedKey = key;
    emit();
  }

  function deselect() {
    if (state.selectedKey === null) return;
    state.selectedKey = null;
    emit();
  }

  function setView(view) {
    if (view !== '2d' && view !== '3d') return;
    if (state.view === view) return;
    state.view = view;
    emit();
  }

  // ---- GPIO actions ----
  function pinByGpio(gpio) {
    const pin = PIN_BY_GPIO.get(Number(gpio));
    return pin ? state.pins[pin.key] : null;
  }

  function setLevel(gpio, value) {
    const pin = pinByGpio(gpio);
    if (!pin || !canPwm(pin)) return Promise.resolve();
    return enqueue(pin.key, () => pinAction(pin, `设置 GPIO${gpio}`, async () => {
      const wasPwm = !!pin.pwm.active;
      const name = await ensureRegistered(pin, 'out');
      const res = await api.gpio(name, { action: 'set', value: value ? 1 : 0 });
      const actual = res && res.value !== undefined && res.value !== null ? (Number(res.value) ? 1 : 0) : (value ? 1 : 0);
      // The backend detaches LEDC and re-inits the pin as plain GPIO on any digital set.
      if (wasPwm) pin.pwm = { ...pin.pwm, active: false };
      pin.value = actual;
      const stateText = actual ? '开 (ON) · 3.3 V' : '关 (OFF) · 0 V';
      log(wasPwm ? `退出 PWM · ${name} · GPIO${gpio} → ${stateText}` : `${name} · GPIO${gpio} → ${stateText}`, 'ok');
    }));
  }

  function toggle(gpio) {
    const pin = pinByGpio(gpio);
    if (!pin || !canPwm(pin)) return Promise.resolve();
    // Double-click / space-toggle while PWM is active: leave PWM and turn the output ON.
    if (pin.pwm.active) return setLevel(gpio, 1);
    return enqueue(pin.key, () => pinAction(pin, `翻转 GPIO${gpio}`, async () => {
      const name = await ensureRegistered(pin, 'out');
      const res = await api.gpio(name, { action: 'toggle' });
      const actual = res && res.value !== undefined && res.value !== null ? (Number(res.value) ? 1 : 0) : (pin.value ? 0 : 1);
      pin.value = actual;
      log(`${name} · GPIO${gpio} 翻转 → ${actual ? '开 (ON) · 3.3 V' : '关 (OFF) · 0 V'}`, 'ok');
    }));
  }

  function applyPwm(gpio, { freq, dutyPercent }) {
    const pin = pinByGpio(gpio);
    if (!pin || !canPwm(pin)) return Promise.resolve();
    const f = clamp(Math.round(Number(freq) || 1000), PWM_FREQ_MIN, PWM_FREQ_MAX);
    const d = clamp(Math.round(Number(dutyPercent) || 0), 0, 100);
    const raw = dutyToRaw(d);
    return enqueue(pin.key, () => pinAction(pin, `PWM GPIO${gpio}`, async () => {
      const name = await ensureRegistered(pin, 'out');
      await api.gpio(name, { action: 'pwm', freq: f, duty: raw });
      pin.pwm = { active: true, freq: f, dutyPercent: d, dutyRaw: raw };
      log(`${name} · GPIO${gpio} PWM ${d}% @ ${fmtFreq(f)}`, d > 0 ? 'ok' : 'info');
    }));
  }

  function enableInput(gpio) {
    const pin = pinByGpio(gpio);
    if (!pin || pin.kind !== 'input') return Promise.resolve();
    if (pin.registered && pin.mode === 'out') {
      toast('该引脚在配置中被设为输出模式，无法启用输入', 'error');
      return Promise.resolve();
    }
    return enqueue(pin.key, () => pinAction(pin, `启用 GPIO${gpio} 输入`, async () => {
      await ensureRegistered(pin, 'in');
      try {
        const status = await api.getStatus();
        state.status = status;
        state.statusAt = Date.now();
        state.connection = 'online';
        syncPins({ resetPwm: false });
      } catch (err) { /* polling will refresh the level */ }
      log(`GPIO${gpio} · 输入读取已启用`, 'ok');
      toast(`GPIO${gpio} 输入读取已启用`, 'ok');
    }));
  }

  // ---- device lifecycle ----
  async function beginRebootWatch(firstDelay = 1000, maxWaitMs = 32000) {
    state._watch += 1;
    const token = state._watch;
    state.rebooting = true;
    emit();
    const started = Date.now();
    const attempt = async () => {
      if (state._watch !== token) return;
      try {
        const [status, config] = await Promise.all([api.getStatus(), api.getConfig()]);
        if (state._watch !== token) return;
        state.status = status;
        state.statusAt = Date.now();
        state.config = config || state.config;
        state.connection = 'online';
        state.rebooting = false;
        syncPins({ resetPwm: true });
        log('设备已重新上线', 'ok');
        toast('设备已重新上线', 'ok');
        emit();
      } catch (err) {
        if (Date.now() - started > maxWaitMs) {
          if (state._watch !== token) return;
          state.rebooting = false;
          state.connection = 'offline';
          log('等待设备重启超时', 'err');
          toast('设备未按时返回，请检查网络或刷新页面', 'error');
          emit();
          return;
        }
        setTimeout(attempt, 1100);
      }
    };
    setTimeout(attempt, firstDelay);
  }

  async function reboot() {
    try {
      await api.reboot();
      log('已发送重启命令', 'info');
      toast('设备正在重启…', 'info');
      beginRebootWatch(1000);
    } catch (err) {
      const message = err && err.message ? err.message : String(err);
      log(`重启失败：${message}`, 'err');
      toast(message, 'error');
      throw err;
    }
  }

  async function provision(ssid, password) {
    try {
      await api.provision(ssid, password);
      log(`已提交 WiFi 配网：${ssid}`, 'ok');
      toast('凭证已保存，设备正在重启并连接 WiFi', 'ok');
      beginRebootWatch(1400, 32000);
      return true;
    } catch (err) {
      const message = err && err.message ? err.message : String(err);
      log(`配网失败：${message}`, 'err');
      toast(message, 'error');
      throw err;
    }
  }

  return {
    get state() { return state; },
    subscribe,
    on,
    init,
    refreshStatus,
    select,
    deselect,
    setView,
    setLevel,
    toggle,
    applyPwm,
    enableInput,
    reboot,
    provision,
    beginRebootWatch,
    log,
    toast,
    pinState,
  };
}
