export const clamp = (value, min, max) => Math.min(max, Math.max(min, value));

export function esc(value) {
  return String(value ?? '').replace(/[&<>"']/g, (ch) => (
    { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]
  ));
}

export const PWM_FREQ_MIN = 10;
// The firmware accepts up to 40 MHz (APB 80 MHz / 2), but above 1 MHz the LEDC
// duty resolution drops to 5 bits or less; at 40 MHz it is 1 bit and MicroPython
// v1.29.0 even returns invalid duty readbacks (1536 / 98304). So the app caps at
// 1 MHz, which still keeps 6-bit duty (64 steps).
// Below 7 Hz the firmware triggers TG1WDT_SYS_RESET (tested: 8/7 Hz OK;
// 6/5/4/3/2/1 Hz reset), so 10 Hz is the safe lower bound.
export const PWM_FREQ_MAX = 1000000;

export function fmtFreq(hz) {
  const n = Math.max(0, Number(hz) || 0);
  if (n >= 1000000) {
    const m = n / 1000000;
    const text = Number.isInteger(m) ? String(m) : String(Number(m.toFixed(m < 10 ? 3 : 2)));
    return `${text} MHz`;
  }
  if (n >= 1000) {
    const k = n / 1000;
    const text = Number.isInteger(k) ? String(k) : String(Number(k.toFixed(k < 10 ? 2 : 1)));
    return `${text} kHz`;
  }
  return `${Math.round(n)} Hz`;
}

/** Logarithmic frequency slider: position 0..1000 <-> 10 Hz..1 MHz. */
export function freqToSlider(hz) {
  const f = clamp(Number(hz) || PWM_FREQ_MIN, PWM_FREQ_MIN, PWM_FREQ_MAX);
  return Math.round((Math.log(f / PWM_FREQ_MIN) / Math.log(PWM_FREQ_MAX / PWM_FREQ_MIN)) * 1000);
}

export function sliderToFreq(pos) {
  const p = clamp(Number(pos) || 0, 0, 1000);
  return clamp(Math.round(PWM_FREQ_MIN * (PWM_FREQ_MAX / PWM_FREQ_MIN) ** (p / 1000)), PWM_FREQ_MIN, PWM_FREQ_MAX);
}

/** LEDC auto-selects its duty resolution from the requested frequency. */
export function pwmEffectiveBits(hz) {
  const f = clamp(Number(hz) || 1000, PWM_FREQ_MIN, PWM_FREQ_MAX);
  const src = f < 10 ? 1000000 : 80000000;
  return clamp(Math.floor(Math.log2(src / f)), 1, 16);
}

export function fmtUptime(totalSeconds) {
  let s = Math.max(0, Math.floor(Number(totalSeconds) || 0));
  const days = Math.floor(s / 86400);
  s %= 86400;
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const sec = s % 60;
  const pad = (n) => String(n).padStart(2, '0');
  if (days > 0) return `${days}d ${pad(h)}:${pad(m)}`;
  return `${pad(h)}:${pad(m)}:${pad(sec)}`;
}

export function fmtHeap(bytes) {
  const n = Number(bytes);
  if (!n) return '—';
  return `${Math.round(n / 1024)} KB`;
}

export function fmtBytes(bytes) {
  const n = Number(bytes) || 0;
  if (n >= 1024) return `${(n / 1024).toFixed(n >= 10240 ? 0 : 1)} KB`;
  return `${n} B`;
}

export function fmtTime(ts) {
  const d = new Date(ts);
  const pad = (n) => String(n).padStart(2, '0');
  return `${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`;
}

export function dutyToRaw(percent) {
  return clamp(Math.round(clamp(percent, 0, 100) * 1023 / 100), 0, 1023);
}

export function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export function withTimeout(promise, ms, message = '请求超时') {
  let timer;
  const timeout = new Promise((_, reject) => {
    timer = setTimeout(() => reject(new Error(message)), ms);
  });
  return Promise.race([promise, timeout]).finally(() => clearTimeout(timer));
}

export function waveSvgMarkup(dutyPercent) {
  const d = clamp(dutyPercent, 0, 100) / 100;
  const x0 = 10;
  const totalW = 300;
  const cycles = 2;
  const cycleW = totalW / cycles;
  const yHigh = 16;
  const yLow = 56;
  let line;
  if (d <= 0.0001) {
    line = `M${x0} ${yLow} H${x0 + totalW}`;
  } else if (d >= 0.9999) {
    line = `M${x0} ${yHigh} H${x0 + totalW}`;
  } else {
    let path = `M${x0} ${yLow} V${yHigh}`;
    for (let i = 0; i < cycles; i += 1) {
      const start = x0 + i * cycleW;
      const highEnd = start + cycleW * d;
      path += ` H${highEnd.toFixed(2)} V${yLow} H${(start + cycleW).toFixed(2)}`;
      if (i < cycles - 1) path += ` V${yHigh}`;
    }
    line = path;
  }
  return `
    <g class="wave-grid">
      <line x1="10" y1="16" x2="310" y2="16"/>
      <line x1="10" y1="36" x2="310" y2="36"/>
      <line x1="10" y1="56" x2="310" y2="56"/>
      <line x1="10" y1="8" x2="10" y2="64"/>
      <line x1="160" y1="8" x2="160" y2="64"/>
      <line x1="310" y1="8" x2="310" y2="64"/>
    </g>
    <path class="wave-glow" d="${line}"/>
    <path class="wave-line" d="${line}"/>
    <circle class="wave-node" cx="${x0}" cy="${d >= 0.9999 ? yHigh : yLow}" r="2.6"/>
  `;
}
