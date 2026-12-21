import { PINOUT, pinState, pinTags, statePillClass } from './pins.js';
import {
  clamp, esc, fmtFreq, fmtHeap, fmtTime, fmtUptime, dutyToRaw, waveSvgMarkup,
  freqToSlider, sliderToFreq, pwmEffectiveBits, PWM_FREQ_MIN, PWM_FREQ_MAX,
} from './util.js';
import { createView2D } from './view2d.js';
import { preloadView3D, createView3D } from './view3d.js';
import { createDeviceDialog } from './device-dialog.js';

const ICONS = {
  chip: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="6" y="6" width="12" height="12" rx="2.6"/><rect x="9.3" y="9.3" width="5.4" height="5.4" rx="1"/><path d="M9 3v3M12 3v3M15 3v3M9 18v3M12 18v3M15 18v3M3 9h3M3 12h3M3 15h3M18 9h3M18 12h3M18 15h3"/></svg>',
  chipLg: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="6" y="6" width="12" height="12" rx="2.6"/><rect x="9.3" y="9.3" width="5.4" height="5.4" rx="1"/><path d="M9 3v3M12 3v3M15 3v3M9 18v3M12 18v3M15 18v3M3 9h3M3 12h3M3 15h3M18 9h3M18 12h3M18 15h3"/></svg>',
  pin2d: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="7" y="3" width="10" height="18" rx="2.2"/><path d="M3.5 7h3.5M3.5 12h3.5M3.5 17h3.5M17 7h3.5M17 12h3.5M17 17h3.5"/></svg>',
  cube3d: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2.8 20 7.4v9.2L12 21.2 4 16.6V7.4z"/><path d="M4 7.4 12 12l8-4.6M12 12v9.2"/></svg>',
  gear: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="3.1"/><path d="M19.2 13.6a7.6 7.6 0 0 0 0-3.2l1.8-1.4-1.9-3.3-2.2.9a7.4 7.4 0 0 0-2.8-1.6L13.7 2.6h-3.8L9.5 5a7.4 7.4 0 0 0-2.8 1.6l-2.2-.9L2.6 9l1.8 1.4a7.6 7.6 0 0 0 0 3.2L2.6 15l1.9 3.3 2.2-.9a7.4 7.4 0 0 0 2.8 1.6l.4 2.4h3.8l.4-2.4a7.4 7.4 0 0 0 2.8-1.6l2.2.9 1.9-3.3z"/></svg>',
  wifi: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3.5 9.5a12.5 12.5 0 0 1 17 0M6.5 12.8a8.2 8.2 0 0 1 11 0M9.4 16a3.9 3.9 0 0 1 5.2 0"/><circle cx="12" cy="19" r="1.05" fill="currentColor" stroke="none"/></svg>',
  clock: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 1.8"/></svg>',
  mem: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="6" y="6" width="12" height="12" rx="2"/><path d="M9 2.8V6M12 2.8V6M15 2.8V6M9 18v3.2M12 18v3.2M15 18v3.2M2.8 9H6M2.8 12H6M2.8 15H6M18 9h3.2M18 12h3.2M18 15h3.2"/></svg>',
  close: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg>',
  warn: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3.6 21 19H3z"/><path d="M12 9.6v4.6"/><circle cx="12" cy="16.6" r=".95" fill="currentColor" stroke="none"/></svg>',
};

const FREQ_PRESETS = [
  [50, '50 Hz'], [500, '500 Hz'], [1000, '1 kHz'], [5000, '5 kHz'],
  [20000, '20 kHz'], [200000, '200 kHz'], [1000000, '1 MHz'],
];

// Pending PWM values per GPIO, kept across pin selections and polling updates.
const drafts = new Map();

const POWER_ROWS = {
  en: [['功能', '芯片使能 / 复位'], ['有效电平', '低电平复位'], ['操作', '使用板载 EN 按键']],
  gnd: [['电平', '0 V 参考地'], ['类型', '公共地（GND）'], ['操作', '与外部模块共地']],
  vin: [['标称输入', '5 V（USB 供电约 4.7 V）'], ['类型', '电源输入'], ['操作', '接入板载 3.3 V 稳压器']],
  vcc: [['标称输出', '3.3 V'], ['最大电流', '约 600 mA（含射频余量更小）'], ['注意', '请勿外接 5 V']],
};

function appTemplate() {
  return `<div class="app" data-mode="live">
    <header class="topbar">
      <div class="brand">
        <div class="brand-mark">${ICONS.chip}</div>
        <div class="brand-text">
          <span class="brand-name">PINLAB</span>
          <span class="brand-sub">ESP32 · PIN CONSOLE</span>
        </div>
      </div>
      <div class="topbar-meta" aria-label="设备状态">
        <div class="stat-pill"><span class="stat-ico">${ICONS.wifi}</span><span data-chrome="wifi">—</span></div>
        <div class="stat-pill stat-pill--opt"><span class="stat-ico">${ICONS.clock}</span><span data-chrome="uptime">运行 —</span></div>
        <div class="stat-pill stat-pill--opt2"><span class="stat-ico">${ICONS.mem}</span><span data-chrome="heap">堆 —</span></div>
      </div>
      <div class="topbar-actions">
        <button type="button" class="conn-pill" data-action="open-device" aria-haspopup="dialog" aria-label="设备状态与设置">
          <span class="conn-dot"></span>
          <span data-chrome="conn">连接中…</span>
          <span class="conn-ip" data-chrome="conn-ip"></span>
        </button>
        <button type="button" class="icon-btn" data-action="open-device" aria-label="打开设备与网络设置">${ICONS.gear}</button>
      </div>
    </header>

    <main class="workspace">
      <section class="stage-panel" aria-label="ESP32 模型">
        <div class="stage-toolbar">
          <div class="segmented view-switch" role="tablist" aria-label="模型视图">
            <button type="button" role="tab" data-view="2d" aria-selected="true" class="is-active">${ICONS.pin2d}<span>2D 板图</span></button>
            <button type="button" role="tab" data-view="3d" aria-selected="false">${ICONS.cube3d}<span>3D 视图</span><i class="tab-dot" aria-hidden="true"></i></button>
          </div>
          <div class="stage-badges">
            <span class="badge badge--opt">DEVKIT V1 · 30 PIN</span>
            <span class="badge badge-live" data-chrome="badge"><i></i><span data-chrome="badge-text">LIVE</span></span>
          </div>
        </div>
        <div class="stage" id="stage">
          <div class="stage-view stage-view--2d" id="view-2d"></div>
          <div class="stage-view stage-view--3d" id="view-3d" hidden>
            <div class="view3d-host" id="view3d-host"></div>
            <div class="view3d-loading" id="view3d-loading" hidden>
              <span class="spinner" aria-hidden="true"></span>
              <p>正在加载 three.js 3D 场景…</p>
            </div>
            <div class="view3d-error" id="view3d-error" hidden>
              <strong>3D 视图暂时不可用</strong>
              <p data-chrome="view3d-error"></p>
              <button type="button" class="btn" data-action="retry-3d">重试</button>
            </div>
          </div>
          <div class="stage-legend" aria-hidden="true">
            <span class="legend-item"><i class="dot dot--high"></i>高电平</span>
            <span class="legend-item"><i class="dot dot--low"></i>低电平</span>
            <span class="legend-item"><i class="dot dot--pwm"></i>PWM</span>
            <span class="legend-item"><i class="dot dot--idle"></i>未配置</span>
            <span class="legend-item legend-item--opt"><i class="dot dot--power"></i>电源</span>
          </div>
          <div class="stage-hint" data-chrome="hint">点击引脚选择 · 控制电平与 PWM</div>
        </div>
      </section>

      <aside class="inspector" id="inspector" aria-label="引脚控制台"></aside>
    </main>

    <div class="toasts" id="toasts" aria-live="polite"></div>
    <dialog class="device-dialog" id="device-dialog" aria-label="设备与网络设置"></dialog>
  </div>`;
}

/* ------------------------------------------------------------------ */
/* Inspector templates                                                 */
/* ------------------------------------------------------------------ */

function tagsMarkup(pin) {
  return pinTags(pin).map((tag) => `<span class="tag tag--${tag.tone}">${esc(tag.text)}</span>`).join('');
}

function warningMarkup(list) {
  return (list || []).map((w) => `<div class="pin-warning">${ICONS.warn}<span>${esc(w)}</span></div>`).join('');
}

function pickerMarkup(state) {
  const current = state.selectedKey || '';
  const gpioOpts = PINOUT.filter((p) => p.gpio != null).map((p) => {
    const live = state.pins[p.key];
    const suffix = live && live.registered ? ` · ${live.name}` : '';
    return `<option value="${p.key}"${p.key === current ? ' selected' : ''}>${esc(p.label)} · GPIO${p.gpio}${esc(suffix)}</option>`;
  }).join('');
  const powerOpts = PINOUT.filter((p) => p.gpio == null).map((p) => (
    `<option value="${p.key}"${p.key === current ? ' selected' : ''}>${esc(p.label)} · ${esc(p.sub || '')}</option>`
  )).join('');
  return `<div class="pin-picker">
    <label for="pin-picker">快速选择引脚</label>
    <select id="pin-picker" data-role="pin-picker" aria-label="快速选择引脚">
      <option value=""${current ? '' : ' selected'}>选择引脚…</option>
      <optgroup label="GPIO">${gpioOpts}</optgroup>
      <optgroup label="电源 / 复位">${powerOpts}</optgroup>
    </select>
  </div>`;
}

function logBlock(state) {
  return `<div class="activity">
    <div class="activity-head"><span class="eyebrow">最近操作</span><span class="activity-count">${state.logs.length}</span></div>
    <p class="muted-note" data-bind="log-empty"${state.logs.length ? ' hidden' : ''}>尚无操作记录。</p>
    <ul class="log-list" data-bind="logs">${logItems(state)}</ul>
  </div>`;
}

function logItems(state) {
  return state.logs.map((item) => `<li class="log-item log-item--${item.tone}"><time>${fmtTime(item.ts)}</time><span>${esc(item.text)}</span></li>`).join('');
}

function quickChip(pin) {
  const st = pinState(pin);
  return `<button type="button" class="quick-pin" data-action="select-key" data-key="${pin.key}">
    <span class="quick-main"><code>${esc(pin.label)}</code><span>${esc(pin.name || `GPIO${pin.gpio}`)}</span></span>
    <span class="mini-pill ${statePillClass(st.kind)}" data-quick="${pin.key}">${esc(st.label)}</span>
  </button>`;
}

function emptyInspector(state) {
  const configured = Object.values(state.pins).filter((p) => p.kind !== 'power' && p.registered);
  return `<div class="inspector-inner">
    <div class="inspector-head">
      <span class="eyebrow">INSPECTOR</span>
      <h2 class="insp-title">引脚控制台</h2>
    </div>
    <div class="empty-state">
      <div class="empty-glyph">${ICONS.chipLg}</div>
      <p class="empty-lead">点击 2D 或 3D 模型上的任意引脚，查看功能并直接控制电平与 PWM。</p>
      <div class="quick-head"><span class="eyebrow">已配置引脚</span><span class="quick-count">${configured.length}</span></div>
      <div class="quick-list">
        ${configured.map(quickChip).join('') || '<p class="muted-note">设备上还没有 GPIO 配置。点击模型上的 GPIO 引脚即可自动注册。</p>'}
      </div>
      <div class="empty-tips">
        <div><kbd>2D</kbd><span>点击焊盘或标签选择引脚</span></div>
        <div><kbd>3D</kbd><span>拖拽旋转 · 单击选择 · 双击翻转</span></div>
      </div>
    </div>
    ${logBlock(state)}
  </div>`;
}

function powerInspector(state, pin) {
  const st = pinState(pin);
  const rows = POWER_ROWS[pin.powerType] || [];
  return `<div class="inspector-inner">
    <div class="pin-head">
      <div class="pin-head-main">
        <span class="eyebrow">POWER PIN · ${esc(pin.side).toUpperCase()}</span>
        <h2 class="pin-title">${esc(pin.label)}<span class="pin-gpio-badge">${esc(pin.sub)}</span></h2>
      </div>
      <button type="button" class="icon-btn icon-btn--sm" data-action="deselect" aria-label="取消选择">${ICONS.close}</button>
    </div>
    <p class="pin-blurb">${esc(pin.blurb)}</p>
    ${warningMarkup(pin.warnings)}
    <div class="state-strip">
      <span class="eyebrow">PIN STATUS</span>
      <span class="state-pill ${statePillClass(st.kind)}">${esc(st.label)} · ${esc(st.detail)}</span>
    </div>
    <section class="ctl-card">
      <div class="ctl-head"><h3>电源与复位</h3><span class="tag">只读 · 非 GPIO</span></div>
      <dl class="kv-list">
        ${rows.map(([k, v]) => `<div><dt>${esc(k)}</dt><dd>${esc(v)}</dd></div>`).join('')}
      </dl>
      <p class="ctl-note">该引脚由硬件直接管理，不在 GPIO 控制 API 范围内，无法通过网页切换电平或输出 PWM。</p>
    </section>
    ${logBlock(state)}
  </div>`;
}

function syncDraft(pin) {
  let d = drafts.get(pin.gpio);
  if (pin.pwm.active) {
    if (!d) d = { freq: pin.pwm.freq, duty: pin.pwm.dutyPercent };
    else {
      d.freq = pin.pwm.freq;
      d.duty = pin.pwm.dutyPercent;
    }
    drafts.set(pin.gpio, d);
    return d;
  }
  if (!d) {
    d = { freq: 1000, duty: 50 };
    drafts.set(pin.gpio, d);
  }
  return d;
}

function draftFor(pin) {
  let d = drafts.get(pin.gpio);
  if (!d) d = syncDraft(pin);
  return d;
}

function gpioHeader(state, pin, kindLabel) {
  const configured = pin.registered && pin.name;
  const cfgTag = configured
    ? `<span class="tag tag--config" data-bind="config-tag">配置名 · ${esc(pin.name)}</span>`
    : '';
  return `<div class="pin-head">
    <div class="pin-head-main">
      <span class="eyebrow">${kindLabel} · GPIO ${String(pin.gpio).padStart(2, '0')}${configured ? ` · <span class="eyebrow-name">${esc(pin.name)}</span>` : ''}</span>
      <h2 class="pin-title">${esc(pin.label)}<span class="pin-gpio-badge">GPIO ${pin.gpio}</span></h2>
    </div>
    <button type="button" class="icon-btn icon-btn--sm" data-action="deselect" aria-label="取消选择">${ICONS.close}</button>
  </div>
  <div class="tag-row">${tagsMarkup(pin)}${cfgTag}</div>
  <p class="pin-blurb">${esc(pin.blurb)}</p>
  ${warningMarkup(pin.warnings)}`;
}

function stateStrip(st) {
  return `<div class="state-strip">
    <span class="eyebrow">PIN STATUS</span>
    <span class="state-pill ${statePillClass(st.kind)}" data-bind="state-pill">${esc(st.label)} · ${esc(st.detail)}</span>
  </div>`;
}

function outputInspector(state, pin) {
  const st = pinState(pin);
  const d = syncDraft(pin);
  const pwmOn = !!pin.pwm.active;
  const blocked = pin.registered && pin.mode === 'in';
  // Digital buttons stay usable while PWM runs: pressing 开/关 exits PWM and restores GPIO output.
  const lowOn = !blocked && !pwmOn && pin.registered && pin.value === 0;
  const highOn = !blocked && !pwmOn && pin.registered && pin.value === 1;
  const fpos = freqToSlider(d.freq);
  return `<div class="inspector-inner">
    ${gpioHeader(state, pin, 'GPIO OUTPUT')}
    ${stateStrip(st)}

    <section class="ctl-card${blocked ? ' is-locked' : ''}${pwmOn && !blocked ? ' is-pwm-exit' : ''}" data-card="digital">
      <div class="ctl-head">
        <h3>数字输出</h3>
        <span class="tag" data-bind="digital-tag">${pin.registered ? esc(pin.name) : '点击即自动注册'}</span>
      </div>
      <div class="level-grid">
        <button type="button" class="level-btn level-btn--low" data-action="set-low" aria-pressed="${lowOn}"${blocked ? ' disabled' : ''}>
          <strong>关</strong><span>OFF · 低电平</span>
        </button>
        <button type="button" class="level-btn level-btn--high" data-action="set-high" aria-pressed="${highOn}"${blocked ? ' disabled' : ''}>
          <strong>开</strong><span>ON · 高电平</span>
        </button>
      </div>
      <p class="ctl-note" data-bind="digital-note">${esc(digitalNote(pin))}</p>
    </section>

    <section class="ctl-card pwm-card${pwmOn ? ' is-active' : ''}" data-card="pwm">
      <div class="ctl-head">
        <h3>PWM 输出</h3>
        <span class="tag tag--amber" data-bind="pwm-tag">${esc(pwmTag(pin))}</span>
      </div>
      <div class="wave-box">
        <svg class="wave-svg" data-bind="wave" viewBox="0 0 320 72" preserveAspectRatio="none" aria-hidden="true">${waveSvgMarkup(d.duty)}</svg>
        <span class="wave-meta" data-bind="wave-meta">${esc(fmtFreq(d.freq))} · DUTY ${d.duty}%</span>
      </div>

      <div class="duty-row">
        <div>
          <label class="field-label" for="duty">占空比</label>
          <div class="big-value"><span data-bind="duty-value">${d.duty}</span><small>%</small></div>
        </div>
        <div class="raw-readout">DUTY <span data-bind="duty-raw">${dutyToRaw(d.duty)}</span><small>/ 1023</small></div>
      </div>
      <input class="range" type="range" id="duty" min="0" max="100" step="1" value="${d.duty}" data-role="duty" style="--val:${d.duty}%" aria-label="PWM 占空比">
      <div class="chip-row" aria-label="占空比快捷值">
        ${[0, 25, 50, 75, 100].map((v) => `<button type="button" class="chip" data-action="duty-preset" data-duty="${v}">${v}%</button>`).join('')}
      </div>

      <div class="pwm-divider"></div>

      <div class="freq-top">
        <div>
          <label class="field-label" for="freq-range">频率（对数刻度）</label>
          <div class="big-value big-value--freq"><span data-bind="freq-display">${esc(fmtFreq(d.freq))}</span></div>
        </div>
        <div class="raw-readout">LEDC <span data-bind="freq-bits">≈ ${pwmEffectiveBits(d.freq)} bit</span></div>
      </div>
      <input class="range range--freq" type="range" id="freq-range" min="0" max="1000" step="1" value="${fpos}" data-role="freq-range" style="--val:${(fpos / 10).toFixed(1)}%" aria-label="PWM 频率（对数滑块，10 Hz 至 1 MHz）">
      <div class="range-scale" aria-hidden="true"><span>10 Hz</span><span>≈ 3.16 kHz</span><span>1 MHz</span></div>
      <div class="chip-row" aria-label="常用频率">
        ${FREQ_PRESETS.map(([f, label]) => `<button type="button" class="chip chip--freq" data-action="freq-preset" data-freq="${f}">${label}</button>`).join('')}
      </div>
      <div class="freq-row">
        <label class="field-label" for="freq-hz">精确值</label>
        <div class="freq-field">
          <input type="number" id="freq-hz" min="${PWM_FREQ_MIN}" max="${PWM_FREQ_MAX}" step="1" inputmode="numeric" value="${d.freq}" data-role="freq-hz" aria-label="PWM 精确频率（Hz）">
          <span>Hz</span>
        </div>
        <button type="button" class="btn-mini" data-action="apply-freq">应用</button>
      </div>
      <div class="pwm-actions">
        <button type="button" class="btn-subtle" data-action="stop-pwm" data-bind="stop-pwm"${pwmOn ? '' : ' hidden'}>退出 PWM 并关闭输出</button>
      </div>
      <p class="ctl-note" data-bind="pwm-note">${esc(pwmNote(pin))}</p>
    </section>

    ${logBlock(state)}
  </div>`;
}

function inputInspector(state, pin) {
  const st = pinState(pin);
  const inMode = pin.registered && pin.mode === 'in';
  const outMode = pin.registered && pin.mode === 'out';
  let card = '';
  if (inMode) {
    const val = pin.value;
    const label = val === null || val === undefined ? '读取中…' : (val ? 'HIGH' : 'LOW');
    const detail = val === null || val === undefined ? '等待设备返回电平' : '约每 3 秒轮询一次';
    card = `<section class="ctl-card input-card${val ? ' is-high' : ''}" data-card="input">
      <div class="ctl-head">
        <h3>数字输入</h3>
        <span class="tag tag--blue">已启用 · ${esc(pin.name)}</span>
      </div>
      <div class="input-readout">
        <span class="input-led" data-bind="input-led"></span>
        <div><strong data-bind="input-value">${label}</strong><small data-bind="input-detail">${esc(detail)}</small></div>
      </div>
      <p class="ctl-note">GPIO${pin.gpio} 仅支持输入且没有内部上下拉；若读数悬空抖动，请外接 10 kΩ 上拉或下拉电阻。</p>
    </section>`;
  } else if (outMode) {
    card = `<section class="ctl-card">
      <div class="ctl-head"><h3>数字输入</h3><span class="tag tag--warn">配置冲突</span></div>
      <p class="ctl-note ctl-note--tight">设备配置中 GPIO${pin.gpio} 被设为输出模式，但该引脚在硬件上仅支持输入，无法输出电平或 PWM。</p>
    </section>`;
  } else {
    card = `<section class="ctl-card">
      <div class="ctl-head"><h3>数字输入</h3><span class="tag tag--blue">仅输入</span></div>
      <p class="ctl-note ctl-note--tight">启用后会把 GPIO${pin.gpio} 以输入模式写入设备配置（gpio.*，pull_up），随后开始轮询引脚电平。</p>
      <button type="button" class="btn-primary btn-block" data-action="enable-input">启用输入读取</button>
      <p class="ctl-note">GPIO${pin.gpio} 无输出驱动，也没有内部上下拉电阻。</p>
    </section>`;
  }
  return `<div class="inspector-inner">
    ${gpioHeader(state, pin, 'GPIO INPUT ONLY')}
    ${stateStrip(st)}
    ${card}
    ${logBlock(state)}
  </div>`;
}

/* ------------------------------------------------------------------ */
/* Notes & derived text                                                */
/* ------------------------------------------------------------------ */

function digitalNote(pin) {
  if (pin.pwm && pin.pwm.active) return 'PWM 正在运行。点击“开”或“关”会退出 PWM 并恢复数字输出。';
  if (pin.registered && pin.mode === 'in') return '该引脚在设备配置中为输入模式，无法输出；如需输出请修改配置后重启设备。';
  if (!pin.registered) return `首次操作会自动把 GPIO${pin.gpio} 以输出模式写入设备配置，无需重启。`;
  return '开 = 输出高电平（3.3 V），关 = 输出低电平（0 V）。驱动继电器、电机等负载时请加三极管或驱动模块。';
}

function pwmTag(pin) {
  if (pin.pwm && pin.pwm.active) return pin.pwm.dutyPercent > 0 ? `运行中 · ${fmtFreq(pin.pwm.freq)}` : '运行中 · 0%';
  return 'LEDC · 10 Hz–1 MHz';
}

function pwmNote(pin) {
  if (pin.pwm && pin.pwm.active) {
    let text;
    if (pin.pwm.dutyPercent > 0) {
      text = `正在输出 ${fmtFreq(pin.pwm.freq)} 方波，占空比 ${pin.pwm.dutyPercent}%（duty ${pin.pwm.dutyRaw}/1023）。点击“开/关”或上方按钮可退出 PWM。`;
    } else {
      text = 'PWM 占空比 0%，引脚保持低电平；点击“开/关”或上方按钮可退出 PWM 并恢复数字输出。';
    }
    if (pin.pwm.freq >= 100000) {
      text += ' 高频提示：引脚边沿速率与负载电容会吃掉一部分导通时间，即使 50% 占空比，频率越高 LED 也会越暗；LED 调光建议 1–20 kHz。';
    }
    return text;
  }
  return '拖动占空比或点击快捷值即启动 PWM。可用范围 10 Hz–1 MHz（低于 7 Hz 会触发设备固件复位；高于 1 MHz 占空比只剩 ≤5 bit，故不开放）。LED 调光建议 1–20 kHz：MHz 级后受 GPIO 边沿速率和结电容影响，同样占空比下亮度会下降。';
}

/* ------------------------------------------------------------------ */
/* UI controller                                                       */
/* ------------------------------------------------------------------ */

export function createUI({ root, store }) {
  root.innerHTML = appTemplate();
  const els = {
    app: root.querySelector('.app'),
    inspector: root.querySelector('#inspector'),
    view2d: root.querySelector('#view-2d'),
    view3d: root.querySelector('#view-3d'),
    view3dHost: root.querySelector('#view3d-host'),
    view3dLoading: root.querySelector('#view3d-loading'),
    view3dError: root.querySelector('#view3d-error'),
    toasts: root.querySelector('#toasts'),
    dialog: root.querySelector('#device-dialog'),
    stage: root.querySelector('#stage'),
  };
  const chrome = {};
  for (const el of root.querySelectorAll('[data-chrome]')) chrome[el.dataset.chrome] = el;
  const viewButtons = [...root.querySelectorAll('[data-view]')];

  const view2d = createView2D(els.view2d, { onSelect: (key) => store.select(key) });
  const dialog = createDeviceDialog({ dialog: els.dialog, store });

  let inspectorSig = null;
  let lastRenderedKey = Symbol('none');
  let lastView = null;
  let view3d = null;
  let view3dLoading = false;
  let preloaded = false;

  const iq = (sel) => els.inspector.querySelector(sel);
  const setI = (sel, text) => {
    const el = iq(sel);
    if (el && el.textContent !== String(text)) el.textContent = String(text);
  };
  const setChrome = (name, text) => {
    const el = chrome[name];
    if (el && el.textContent !== String(text)) el.textContent = String(text);
  };

  /* ---------------- 3D lazy loading ---------------- */
  function ensure3D() {
    if (view3d || view3dLoading) return;
    view3dLoading = true;
    els.view3dLoading.hidden = false;
    els.view3dError.hidden = true;
    createView3D(els.view3dHost, {
      onSelect: (key) => store.select(key),
      onToggle: (gpio) => store.toggle(gpio),
    }).then((instance) => {
      view3d = instance;
      view3d.update(store.state);
      view3d.setActive(store.state.view === '3d');
      els.view3dLoading.hidden = true;
    }).catch((err) => {
      console.error('[pinlab] 3D view failed', err);
      els.view3dLoading.hidden = true;
      els.view3dError.hidden = false;
      setChrome('view3d-error', `无法加载 three.js 或初始化 WebGL：${err && err.message ? err.message : err}`);
    }).finally(() => {
      view3dLoading = false;
    });
  }

  function preload3D() {
    if (preloaded || view3d) return;
    preloaded = true;
    preloadView3D().catch((err) => {
      console.warn('[pinlab] three.js preload failed', err);
      preloaded = false;
    });
  }

  /* ---------------- toasts ---------------- */
  function showToast({ message, tone = 'info' }) {
    if (!message) return;
    const el = document.createElement('div');
    el.className = `toast toast--${tone}`;
    el.setAttribute('role', tone === 'error' ? 'alert' : 'status');
    el.innerHTML = `<i aria-hidden="true"></i><span>${esc(message)}</span>`;
    els.toasts.appendChild(el);
    requestAnimationFrame(() => el.classList.add('is-in'));
    setTimeout(() => {
      el.classList.remove('is-in');
      setTimeout(() => el.remove(), 280);
    }, tone === 'error' ? 4200 : 2800);
    while (els.toasts.children.length > 4) els.toasts.firstElementChild.remove();
  }

  /* ---------------- chrome ---------------- */
  function updateChrome(state) {
    els.app.dataset.mode = state.mode;
    const offline = state.connection === 'offline' || state.connection === 'connecting';
    els.app.classList.toggle('is-offline', offline && !state.rebooting);
    els.app.classList.toggle('is-rebooting', !!state.rebooting);

    const status = state.status || {};
    const wifi = status.wifi || {};
    let wifiText = '连接中…';
    if (wifi.mode === 'sta') wifiText = `STA · ${wifi.ip || '—'}${wifi.rssi != null ? ` · ${wifi.rssi} dBm` : ''}`;
    else if (wifi.mode === 'ap') wifiText = 'AP · 192.168.4.1';
    setChrome('wifi', wifiText);
    setChrome('heap', status.heap_free ? `堆 ${fmtHeap(status.heap_free)}` : '堆 —');
    if (state.connection === 'online' && status.uptime_s != null) {
      setChrome('uptime', `运行 ${fmtUptime(status.uptime_s)}`);
    } else if (state.connection !== 'online') {
      setChrome('uptime', '运行 —');
    }

    let connText = '连接中…';
    let connIp = '';
    let badge = 'SYNC';
    if (state.rebooting) {
      connText = '设备重启中';
      badge = 'REBOOT';
    } else if (state.connection === 'offline') {
      connText = '连接中断';
      badge = 'OFFLINE';
    } else if (state.connection === 'connecting') {
      connText = '连接中…';
    } else if (state.mode === 'demo') {
      connText = '演示模式';
      connIp = 'SIMULATOR';
      badge = 'DEMO';
    } else {
      connText = '设备在线';
      connIp = wifi.mode === 'ap' ? '192.168.4.1' : (wifi.ip || '');
      badge = 'LIVE';
    }
    setChrome('conn', connText);
    setChrome('conn-ip', connIp);
    setChrome('badge-text', badge);
    if (chrome.badge) {
      chrome.badge.classList.toggle('is-demo', state.mode === 'demo' && state.connection === 'online' && !state.rebooting);
      chrome.badge.classList.toggle('is-warn', !!state.rebooting || state.connection === 'offline');
    }
  }

  function updateViewChrome(state) {
    const is3d = state.view === '3d';
    if (lastView !== state.view) {
      lastView = state.view;
      els.view2d.hidden = is3d;
      els.view3d.hidden = !is3d;
      for (const btn of viewButtons) {
        const active = btn.dataset.view === state.view;
        btn.classList.toggle('is-active', active);
        btn.setAttribute('aria-selected', active ? 'true' : 'false');
      }
      const coarse = !!(window.matchMedia && window.matchMedia('(pointer: coarse)').matches);
      const hint3d = coarse
        ? '拖拽旋转 · 单击选择 · 双击翻转'
        : '拖拽旋转 · 滚轮缩放 · 单击选择 · 双击翻转';
      setChrome('hint', is3d ? hint3d : '点击引脚选择 · 控制电平与 PWM');
      if (is3d) ensure3D();
    }
    if (view3d) view3d.setActive(state.view === '3d');
  }

  /* ---------------- inspector rendering ---------------- */
  function renderInspector(force = false) {
    const state = store.state;
    const pin = state.selectedKey ? state.pins[state.selectedKey] : null;
    const sig = [
      state.selectedKey || '',
      state.mode,
      pin ? pin.kind : '',
      pin && pin.registered ? '1' : '0',
      pin ? (pin.mode || '') : '',
    ].join('|');
    if (force || sig !== inspectorSig) {
      inspectorSig = sig;
      let html;
      if (!pin) html = emptyInspector(state);
      else if (pin.kind === 'power') html = powerInspector(state, pin);
      else if (pin.kind === 'input') html = inputInspector(state, pin);
      else html = outputInspector(state, pin);
      els.inspector.innerHTML = pickerMarkup(state) + html;
      if (lastRenderedKey !== state.selectedKey) {
        els.inspector.scrollTop = 0;
        lastRenderedKey = state.selectedKey;
      }
    }
    updateInspectorDynamic(state);
  }

  function updateWaveMeta(pin, d) {
    setI('[data-bind="wave-meta"]', `${fmtFreq(d.freq)} · DUTY ${d.duty}%`);
  }

  function updateDutyVisuals(pin, d, syncSlider = true) {
    const slider = iq('[data-role="duty"]');
    if (slider) {
      if (syncSlider && Number(slider.value) !== d.duty) slider.value = d.duty;
      slider.style.setProperty('--val', `${d.duty}%`);
    }
    setI('[data-bind="duty-value"]', d.duty);
    setI('[data-bind="duty-raw"]', dutyToRaw(d.duty));
    const wave = iq('[data-bind="wave"]');
    if (wave) wave.innerHTML = waveSvgMarkup(d.duty);
    updateWaveMeta(pin, d);
    for (const chip of els.inspector.querySelectorAll('[data-action="duty-preset"]')) {
      chip.classList.toggle('is-active', Number(chip.dataset.duty) === d.duty);
    }
  }

  function updateFreqVisuals(pin, d, { syncRange = true, syncInput = true } = {}) {
    const pos = freqToSlider(d.freq);
    const range = iq('[data-role="freq-range"]');
    if (range) {
      if (syncRange && Number(range.value) !== pos) range.value = pos;
      range.style.setProperty('--val', `${(pos / 10).toFixed(1)}%`);
    }
    const input = iq('[data-role="freq-hz"]');
    if (input && syncInput && document.activeElement !== input && Number(input.value) !== d.freq) {
      input.value = d.freq;
    }
    setI('[data-bind="freq-display"]', fmtFreq(d.freq));
    setI('[data-bind="freq-bits"]', `≈ ${pwmEffectiveBits(d.freq)} bit`);
    updateWaveMeta(pin, d);
    for (const chip of els.inspector.querySelectorAll('[data-action="freq-preset"]')) {
      chip.classList.toggle('is-active', Number(chip.dataset.freq) === d.freq);
    }
  }

  function updatePill(el, st, prefix) {
    if (!el) return;
    const cls = statePillClass(st.kind);
    const text = prefix ? `${st.label} · ${st.detail}` : st.label;
    if (el.textContent !== text) el.textContent = text;
    for (const c of ['pill-high', 'pill-low', 'pill-pwm', 'pill-power', 'pill-idle']) {
      if (c !== cls) el.classList.remove(c);
    }
    el.classList.add(cls);
  }

  function updateInspectorDynamic(state) {
    const logsEl = iq('[data-bind="logs"]');
    if (logsEl) logsEl.innerHTML = logItems(state);
    const logEmpty = iq('[data-bind="log-empty"]');
    if (logEmpty) logEmpty.hidden = state.logs.length > 0;
    const count = iq('.activity-count');
    if (count) count.textContent = String(state.logs.length);

    for (const el of els.inspector.querySelectorAll('[data-quick]')) {
      const pin = state.pins[el.dataset.quick];
      if (!pin) continue;
      const st = pinState(pin);
      if (el.textContent !== st.label) el.textContent = st.label;
      for (const c of ['pill-high', 'pill-low', 'pill-pwm', 'pill-power', 'pill-idle']) {
        if (c !== statePillClass(st.kind)) el.classList.remove(c);
      }
      el.classList.add(statePillClass(st.kind));
    }

    const pin = state.selectedKey ? state.pins[state.selectedKey] : null;
    if (!pin || pin.kind === 'power') return;
    const st = pinState(pin);
    updatePill(iq('[data-bind="state-pill"]'), st, true);

    if (pin.kind === 'input') {
      const card = iq('[data-card="input"]');
      if (card) {
        const val = pin.value;
        setI('[data-bind="input-value"]', val === null || val === undefined ? '读取中…' : (val ? 'HIGH' : 'LOW'));
        setI('[data-bind="input-detail"]', val === null || val === undefined ? '等待设备返回电平' : '约每 3 秒轮询一次');
        const led = iq('[data-bind="input-led"]');
        if (led) led.classList.toggle('is-on', !!val);
        card.classList.toggle('is-high', !!val);
      }
      return;
    }

    // output-capable GPIO: digital buttons remain available during PWM to exit it
    const pwmOn = !!pin.pwm.active;
    const blocked = pin.registered && pin.mode === 'in';
    const lowBtn = iq('[data-action="set-low"]');
    const highBtn = iq('[data-action="set-high"]');
    const lowOn = !blocked && !pwmOn && pin.registered && pin.value === 0;
    const highOn = !blocked && !pwmOn && pin.registered && pin.value === 1;
    for (const [btn, on] of [[lowBtn, lowOn], [highBtn, highOn]]) {
      if (!btn) continue;
      btn.disabled = blocked;
      btn.setAttribute('aria-pressed', on ? 'true' : 'false');
    }
    const digitalCard = iq('[data-card="digital"]');
    if (digitalCard) {
      digitalCard.classList.toggle('is-locked', blocked);
      digitalCard.classList.toggle('is-pwm-exit', pwmOn && !blocked);
    }
    setI('[data-bind="digital-tag"]', pin.registered ? pin.name : '点击即自动注册');
    setI('[data-bind="digital-note"]', digitalNote(pin));

    const pwmCard = iq('[data-card="pwm"]');
    if (pwmCard) pwmCard.classList.toggle('is-active', pwmOn);
    setI('[data-bind="pwm-tag"]', pwmTag(pin));
    setI('[data-bind="pwm-note"]', pwmNote(pin));
    const stopBtn = iq('[data-bind="stop-pwm"]');
    if (stopBtn) stopBtn.hidden = !pwmOn;

    const d = draftFor(pin);
    const dutyEl = iq('[data-role="duty"]');
    const dutyBusy = dutyEl && document.activeElement === dutyEl;
    updateDutyVisuals(pin, d, !dutyBusy);
    const rangeEl = iq('[data-role="freq-range"]');
    const rangeBusy = rangeEl && document.activeElement === rangeEl;
    updateFreqVisuals(pin, d, { syncRange: !rangeBusy, syncInput: true });
  }

  /* ---------------- inspector events ---------------- */
  function currentPin() {
    const s = store.state;
    return s.selectedKey ? s.pins[s.selectedKey] : null;
  }

  function readFreqInput() {
    const input = iq('[data-role="freq-hz"]');
    let value = Math.round(Number(input ? input.value : 1000));
    if (!Number.isFinite(value)) value = 1000;
    value = clamp(value, PWM_FREQ_MIN, PWM_FREQ_MAX);
    if (input) input.value = value;
    return value;
  }

  function commitFreq(pin, freq, { toastIfIdle = false } = {}) {
    if (!pin) return;
    const d = draftFor(pin);
    const next = clamp(Math.round(Number(freq) || 1000), PWM_FREQ_MIN, PWM_FREQ_MAX);
    const changed = next !== d.freq;
    d.freq = next;
    updateFreqVisuals(pin, d, { syncRange: true, syncInput: true });
    if (pin.pwm.active) {
      if (changed || pin.pwm.freq !== next) store.applyPwm(pin.gpio, { freq: next, dutyPercent: d.duty });
    } else if (changed && toastIfIdle) {
      store.toast(`频率已预设为 ${fmtFreq(next)}，拖动占空比即可启动 PWM`, 'info');
    }
  }

  function applyFreqFromInput(pin) {
    commitFreq(pin, readFreqInput(), { toastIfIdle: true });
  }

  els.inspector.addEventListener('click', (event) => {
    const target = event.target instanceof Element ? event.target : null;
    const btn = target ? target.closest('[data-action]') : null;
    if (!btn || !els.inspector.contains(btn) || btn.disabled) return;
    const pin = currentPin();
    const action = btn.dataset.action;
    if (action === 'deselect') {
      store.deselect();
    } else if (action === 'select-key') {
      store.select(btn.dataset.key);
    } else if (action === 'set-high' && pin) {
      store.setLevel(pin.gpio, 1);
    } else if (action === 'set-low' && pin) {
      store.setLevel(pin.gpio, 0);
    } else if (action === 'duty-preset' && pin) {
      const d = draftFor(pin);
      d.duty = clamp(Number(btn.dataset.duty), 0, 100);
      updateDutyVisuals(pin, d, true);
      store.applyPwm(pin.gpio, { freq: d.freq, dutyPercent: d.duty });
    } else if (action === 'apply-freq' && pin) {
      applyFreqFromInput(pin);
    } else if (action === 'freq-preset' && pin) {
      commitFreq(pin, Number(btn.dataset.freq), { toastIfIdle: true });
    } else if (action === 'stop-pwm' && pin) {
      // Digital set makes the backend deinit PWM and restore plain GPIO output (OFF).
      store.setLevel(pin.gpio, 0);
    } else if (action === 'enable-input' && pin) {
      store.enableInput(pin.gpio);
    }
  });

  els.inspector.addEventListener('input', (event) => {
    const target = event.target;
    if (!(target instanceof HTMLInputElement)) return;
    const pin = currentPin();
    if (!pin) return;
    const d = draftFor(pin);
    if (target.dataset.role === 'duty') {
      d.duty = clamp(Number(target.value) || 0, 0, 100);
      updateDutyVisuals(pin, d, false);
    } else if (target.dataset.role === 'freq-range') {
      d.freq = sliderToFreq(Number(target.value));
      updateFreqVisuals(pin, d, { syncRange: false, syncInput: true });
    }
  });

  els.inspector.addEventListener('change', (event) => {
    const target = event.target;
    if (target instanceof HTMLSelectElement && target.dataset.role === 'pin-picker') {
      if (target.value) store.select(target.value);
      return;
    }
    if (!(target instanceof HTMLInputElement)) return;
    const pin = currentPin();
    if (!pin) return;
    const d = draftFor(pin);
    const role = target.dataset.role;
    if (role === 'duty') {
      d.duty = clamp(Number(target.value) || 0, 0, 100);
      updateDutyVisuals(pin, d, true);
      store.applyPwm(pin.gpio, { freq: d.freq, dutyPercent: d.duty });
    } else if (role === 'freq-range') {
      const freq = sliderToFreq(Number(target.value));
      const wasActive = !!pin.pwm.active;
      commitFreq(pin, freq, { toastIfIdle: false });
      if (!wasActive) store.toast(`频率已预设为 ${fmtFreq(freq)}，拖动占空比可启动 PWM`, 'info');
    } else if (role === 'freq-hz') {
      applyFreqFromInput(pin);
    }
  });

  els.inspector.addEventListener('keydown', (event) => {
    const target = event.target;
    if (!(target instanceof HTMLInputElement)) return;
    if (event.key === 'Enter' && target.dataset.role === 'freq-hz') {
      event.preventDefault();
      applyFreqFromInput(currentPin());
    }
  });

  /* ---------------- top-level events ---------------- */
  root.addEventListener('click', (event) => {
    const target = event.target instanceof Element ? event.target : null;
    if (!target) return;
    const viewBtn = target.closest('[data-view]');
    if (viewBtn) {
      store.setView(viewBtn.dataset.view);
      return;
    }
    const openBtn = target.closest('[data-action="open-device"]');
    if (openBtn) {
      dialog.open();
      return;
    }
    const retryBtn = target.closest('[data-action="retry-3d"]');
    if (retryBtn) {
      els.view3dError.hidden = true;
      ensure3D();
    }
  });

  root.addEventListener('pointerover', (event) => {
    const target = event.target instanceof Element ? event.target : null;
    const viewBtn = target ? target.closest('[data-view="3d"]') : null;
    if (viewBtn) preload3D();
  });

  window.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && !dialog.isOpen()) {
      const active = document.activeElement;
      const inInput = active && (active.tagName === 'INPUT' || active.tagName === 'TEXTAREA' || active.tagName === 'SELECT');
      if (!inInput && store.state.selectedKey) store.deselect();
    }
  });

  store.on('toast', showToast);
  store.subscribe(() => render());

  function render() {
    const state = store.state;
    updateChrome(state);
    updateViewChrome(state);
    view2d.update(state);
    if (view3d) view3d.update(state);
    renderInspector(false);
  }

  /* ---------------- tickers & preload ---------------- */
  setInterval(() => {
    const state = store.state;
    if (state.status && state.connection === 'online' && !state.rebooting) {
      const sec = Number(state.status.uptime_s || 0) + (Date.now() - state.statusAt) / 1000;
      setChrome('uptime', `运行 ${fmtUptime(sec)}`);
    }
  }, 1000);

  const schedulePreload = () => {
    const conn = navigator.connection;
    if (conn && conn.saveData) return;
    const run = () => preload3D();
    if ('requestIdleCallback' in window) window.requestIdleCallback(run, { timeout: 2600 });
    else setTimeout(run, 1400);
  };

  return {
    render,
    schedulePreload,
    get view3d() { return view3d; },
  };
}
