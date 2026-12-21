import { PINOUT, PIN_BY_KEY, pinState, pinAriaLabel } from './pins.js';

function antennaPath(x0, y0, width, height, turns) {
  const step = width / (turns * 2 + 1);
  let x = x0;
  let d = `M${x0} ${y0 + height}`;
  for (let i = 0; i < turns * 2 + 1; i += 1) {
    d += ` V${y0} H${+(x + step).toFixed(2)} V${y0 + height}`;
    x += step;
  }
  return d;
}

function smd(x, y, w, h) {
  const capW = Math.max(2.4, Math.min(w, h) * 0.28);
  if (w >= h) {
    return `<g transform="translate(${x} ${y})">
      <rect x="${-w / 2}" y="${-h / 2}" width="${w}" height="${h}" rx="1.6" fill="#1a2427"/>
      <rect x="${-w / 2}" y="${-h / 2}" width="${capW}" height="${h}" rx="1.2" fill="#b9c4c7"/>
      <rect x="${w / 2 - capW}" y="${-h / 2}" width="${capW}" height="${h}" rx="1.2" fill="#b9c4c7"/>
    </g>`;
  }
  return `<g transform="translate(${x} ${y})">
    <rect x="${-w / 2}" y="${-h / 2}" width="${w}" height="${h}" rx="1.6" fill="#25343a"/>
    <rect x="${-w / 2}" y="${-h / 2}" width="${w}" height="${capW}" rx="1.2" fill="#b9c4c7"/>
    <rect x="${-w / 2}" y="${h / 2 - capW}" width="${w}" height="${capW}" rx="1.2" fill="#b9c4c7"/>
  </g>`;
}

function modulePads() {
  let out = '';
  for (let i = 0; i < 12; i += 1) {
    out += `<rect x="${297 + i * 13.4}" y="305" width="8.4" height="5.6" rx="1.4"/>`;
  }
  return out;
}

function pinMarkup(pin) {
  const cy = 205 + pin.slot * 41;
  const isLeft = pin.side === 'left';
  const padX = isLeft ? 192 : 568;
  const ledX = isLeft ? 226 : 534;
  const textX = isLeft ? 243 : 517;
  const bandX = isLeft ? 166 : 456;
  const anchor = isLeft ? 'start' : 'end';
  const cls = ['pin', `pin--${pin.kind}`];
  if (pin.powerType) cls.push(`pin--${pin.powerType}`);
  if (pin.strapping) cls.push('pin--strapping');
  const dataGpio = pin.gpio != null ? ` data-gpio="${pin.gpio}"` : '';
  const sub = pin.gpio != null ? `GPIO ${pin.gpio}` : (pin.sub || '');
  return `<g class="${cls.join(' ')}" data-key="${pin.key}"${dataGpio} role="button" tabindex="0" aria-label="${pin.label}">
    <rect class="pin-band" x="${bandX}" y="${cy - 18}" width="134" height="36" rx="13"/>
    <circle class="pin-halo" cx="${padX}" cy="${cy}" r="20"/>
    <circle class="pin-ring" cx="${padX}" cy="${cy}" r="17"/>
    <circle class="pin-core" cx="${padX}" cy="${cy}" r="12.5"/>
    <circle class="pin-hole" cx="${padX}" cy="${cy}" r="5"/>
    <circle class="pin-led" cx="${ledX}" cy="${cy}" r="4.2"/>
    <text class="pin-label" x="${textX}" y="${cy - 0.5}" text-anchor="${anchor}">${pin.label}</text>
    <text class="pin-sub" x="${textX}" y="${cy + 12.5}" text-anchor="${anchor}">${sub}</text>
  </g>`;
}

function boardSvg() {
  const antenna = antennaPath(297, 118, 166, 32, 7);
  const pins = PINOUT.map(pinMarkup).join('');

  return `<svg class="board-svg" viewBox="0 0 720 1000" xmlns="http://www.w3.org/2000/svg" role="group" aria-label="ESP32 DevKit V1 30 引脚板图">
  <defs>
    <radialGradient id="aura" cx="50%" cy="50%" r="50%">
      <stop offset="0" stop-color="#3ce0b4" stop-opacity=".20"/>
      <stop offset=".65" stop-color="#3ce0b4" stop-opacity=".05"/>
      <stop offset="1" stop-color="#3ce0b4" stop-opacity="0"/>
    </radialGradient>
    <linearGradient id="pcbGrad" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="#132b28"/>
      <stop offset=".5" stop-color="#0c1d1b"/>
      <stop offset="1" stop-color="#081413"/>
    </linearGradient>
    <linearGradient id="shieldGrad" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="#f0f5f6"/>
      <stop offset=".32" stop-color="#b3c0c5"/>
      <stop offset=".62" stop-color="#dce5e8"/>
      <stop offset="1" stop-color="#8d9ca1"/>
    </linearGradient>
    <linearGradient id="goldGrad" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="#f7dfa0"/>
      <stop offset=".5" stop-color="#d3ab60"/>
      <stop offset="1" stop-color="#9d7837"/>
    </linearGradient>
    <linearGradient id="usbGrad" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#e2eaed"/>
      <stop offset=".55" stop-color="#aebbc0"/>
      <stop offset="1" stop-color="#77868c"/>
    </linearGradient>
    <radialGradient id="btnGrad" cx="38%" cy="32%" r="78%">
      <stop offset="0" stop-color="#edf3f4"/>
      <stop offset="1" stop-color="#86959a"/>
    </radialGradient>
    <pattern id="dotGrid" width="18" height="18" patternUnits="userSpaceOnUse">
      <circle cx="1.2" cy="1.2" r="1" fill="#7fe3c8" opacity=".11"/>
    </pattern>
    <filter id="softShadow" x="-30%" y="-20%" width="160%" height="150%">
      <feGaussianBlur stdDeviation="16"/>
    </filter>
    <filter id="ledGlow" x="-300%" y="-300%" width="700%" height="700%">
      <feGaussianBlur stdDeviation="3.2" result="b"/>
      <feMerge><feMergeNode in="b"/><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge>
    </filter>
    <clipPath id="boardClip"><rect x="205" y="70" width="350" height="820" rx="26"/></clipPath>
  </defs>

  <ellipse cx="360" cy="500" rx="318" ry="456" fill="url(#aura)"/>
  <rect x="213" y="88" width="350" height="820" rx="28" fill="#000" opacity=".55" filter="url(#softShadow)"/>
  <rect x="205" y="70" width="350" height="820" rx="26" fill="url(#pcbGrad)" stroke="#2d5049" stroke-width="1.6"/>
  <rect x="211" y="76" width="338" height="808" rx="21" fill="none" stroke="#ffffff" stroke-opacity=".045" stroke-width="1"/>

  <g clip-path="url(#boardClip)">
    <rect x="205" y="70" width="350" height="820" fill="url(#dotGrid)"/>

    <!-- copper traces under solder mask -->
    <g class="traces" fill="none" stroke="#62d8b7" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" opacity=".2">
      <path d="M342 318 V346 H322 V402"/>
      <path d="M351 318 V354 H334 V402"/>
      <path d="M360 318 V360 H346 V402"/>
      <path d="M369 318 V358 H398 V412"/>
      <path d="M378 318 V352 H412 V420"/>
      <path d="M387 318 V344 H432 V456"/>
      <path d="M396 318 V336 H446 V468 H446"/>
      <path d="M330 512 H322 V590 H308"/>
      <path d="M356 504 H374 V560"/>
      <path d="M438 534 H446 V610 H438"/>
      <path d="M356 640 H372 V700 H360"/>
      <path d="M448 640 V700 H438"/>
      <path d="M322 640 V690 H332"/>
      <path d="M350 780 V842 H354"/>
      <path d="M406 780 V842 H396"/>
      <path d="M236 320 H246 V380 H270"/>
      <path d="M524 320 H514 V380 H490"/>
      <path d="M250 700 H286 V720"/>
      <path d="M510 640 H474 V660"/>
    </g>
    <g fill="#0b1918" stroke="#77e6c6" stroke-opacity=".45" stroke-width="1.2">
      <circle cx="322" cy="402" r="3.6"/><circle cx="334" cy="402" r="3.6"/><circle cx="346" cy="402" r="3.6"/>
      <circle cx="398" cy="412" r="3.6"/><circle cx="412" cy="420" r="3.6"/><circle cx="374" cy="560" r="3.6"/>
      <circle cx="308" cy="590" r="3.6"/><circle cx="360" cy="700" r="3.6"/><circle cx="270" cy="380" r="3.6"/>
      <circle cx="490" cy="380" r="3.6"/>
    </g>

    <!-- ESP32-WROOM module -->
    <g class="module">
      <rect x="282" y="108" width="196" height="210" rx="10" fill="#0a1215" stroke="#22383a" stroke-width="1.5"/>
      <rect x="289" y="115" width="182" height="196" rx="7" fill="none" stroke="#1c3032" stroke-width="1" stroke-dasharray="2 4"/>
      <path d="${antenna}" fill="none" stroke="#d9b466" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" opacity=".92"/>
      <rect x="293" y="169" width="174" height="124" rx="8" fill="url(#shieldGrad)" stroke="#ffffff" stroke-opacity=".35"/>
      <rect x="300" y="176" width="160" height="110" rx="5" fill="none" stroke="#5b6d73" stroke-opacity=".38"/>
      <text class="shield-title" x="380" y="222" text-anchor="middle">ESP32-WROOM-32E</text>
      <text class="shield-sub" x="380" y="239" text-anchor="middle">PINLAB · Wi-Fi + BT</text>
      <circle cx="314" cy="266" r="5" fill="none" stroke="#687a80" stroke-width="1.2"/>
      <path d="M309 266 H319 M314 261 V271" stroke="#687a80" stroke-width="1"/>
      <text class="shield-mark" x="443" y="270" text-anchor="end">CE · FCC</text>
      <g fill="url(#goldGrad)" opacity=".9">${modulePads()}</g>
    </g>

    <!-- AMS1117 3.3V regulator -->
    <g transform="translate(332 470)">
      <rect x="-12" y="-36" width="24" height="14" rx="3" fill="#9ca9ae"/>
      <rect x="-23" y="-24" width="46" height="36" rx="4" fill="#1a2125" stroke="#3c494e"/>
      <g fill="#c3ced2">
        <rect x="-16" y="12" width="6" height="11" rx="1"/>
        <rect x="-3" y="12" width="6" height="11" rx="1"/>
        <rect x="10" y="12" width="6" height="11" rx="1"/>
      </g>
      <text class="chip-text" x="0" y="-6" text-anchor="middle">AMS1117</text>
      <text class="chip-text chip-text--dim" x="0" y="4" text-anchor="middle">3.3</text>
    </g>

    <!-- CP2102 USB-UART bridge -->
    <g transform="translate(414 478)">
      <g fill="#c3ced2">
        <rect x="-16" y="-27" width="3" height="7" rx=".8"/><rect x="-10" y="-27" width="3" height="7" rx=".8"/>
        <rect x="-4" y="-27" width="3" height="7" rx=".8"/><rect x="2" y="-27" width="3" height="7" rx=".8"/>
        <rect x="8" y="-27" width="3" height="7" rx=".8"/><rect x="14" y="-27" width="3" height="7" rx=".8"/>
        <rect x="-16" y="20" width="3" height="7" rx=".8"/><rect x="-10" y="20" width="3" height="7" rx=".8"/>
        <rect x="-4" y="20" width="3" height="7" rx=".8"/><rect x="2" y="20" width="3" height="7" rx=".8"/>
        <rect x="8" y="20" width="3" height="7" rx=".8"/><rect x="14" y="20" width="3" height="7" rx=".8"/>
      </g>
      <rect x="-21" y="-21" width="42" height="42" rx="4" fill="#161d21" stroke="#3b484d"/>
      <circle cx="-14" cy="-14" r="2" fill="#4e5f65"/>
      <text class="chip-text" x="0" y="-1" text-anchor="middle">CP2102</text>
      <text class="chip-text chip-text--dim" x="0" y="9" text-anchor="middle">USB-UART</text>
    </g>

    <!-- passives -->
    <g class="passives">
      ${smd(318, 372, 20, 9)}
      ${smd(380, 370, 20, 9)}
      ${smd(438, 372, 9, 20)}
      ${smd(308, 560, 9, 20)}
      ${smd(448, 566, 9, 20)}
      ${smd(360, 610, 20, 9)}
      ${smd(424, 640, 20, 9)}
      ${smd(330, 690, 9, 20)}
      ${smd(438, 720, 9, 20)}
      ${smd(368, 756, 20, 9)}
      ${smd(312, 742, 9, 18)}
    </g>

    <!-- onboard LED (GPIO2) -->
    <g transform="translate(400 692)">
      <circle class="onboard-led-halo" r="15"/>
      <circle class="onboard-led" r="4.6"/>
      <text class="chip-text chip-text--dim" x="0" y="18" text-anchor="middle">LED · IO2</text>
    </g>

    <!-- tactile buttons -->
    <g transform="translate(296 836)">
      <rect x="-18" y="-15" width="36" height="30" rx="6" fill="#11191c" stroke="#334247"/>
      <circle r="8.6" fill="url(#btnGrad)"/>
    </g>
    <text class="silk" x="296" y="813" text-anchor="middle">EN</text>
    <g transform="translate(424 836)">
      <rect x="-18" y="-15" width="36" height="30" rx="6" fill="#11191c" stroke="#334247"/>
      <circle r="8.6" fill="url(#btnGrad)"/>
    </g>
    <text class="silk" x="424" y="813" text-anchor="middle">BOOT</text>

    <!-- silkscreen -->
    <text class="silk silk--title" x="360" y="94" text-anchor="middle">ESP32-DEVKIT V1</text>
    <text class="silk silk--foot" x="360" y="872" text-anchor="middle">PINLAB · 30-PIN · 3.3V LOGIC</text>
    <path d="M214 82 h12 l-12 12 z" fill="#c9a45c" opacity=".55"/>
  </g>

  <!-- micro-USB connector -->
  <g class="usb">
    <rect x="318" y="886" width="84" height="48" rx="8" fill="url(#usbGrad)" stroke="#aab8bc" stroke-width="1"/>
    <rect x="322" y="890" width="76" height="5" rx="2.5" fill="#ffffff" opacity=".28"/>
    <rect x="331" y="898" width="58" height="22" rx="4" fill="#05090b"/>
    <rect x="342" y="905" width="36" height="7" rx="2" fill="#c9a45c" opacity=".7"/>
  </g>

  <g class="pins">${pins}</g>
</svg>`;
}

export function createView2D(container, { onSelect }) {
  container.innerHTML = boardSvg();
  const svg = container.querySelector('svg');
  const pinEls = new Map();
  for (const el of svg.querySelectorAll('.pin')) pinEls.set(el.dataset.key, el);

  const pick = (target) => target.closest ? target.closest('.pin') : null;

  container.addEventListener('click', (event) => {
    const el = pick(event.target);
    if (el && el.dataset.key) onSelect(el.dataset.key);
  });
  container.addEventListener('keydown', (event) => {
    if (event.key !== 'Enter' && event.key !== ' ') return;
    const el = pick(event.target);
    if (el && el.dataset.key) {
      event.preventDefault();
      onSelect(el.dataset.key);
    }
  });

  function update(state) {
    for (const [key, el] of pinEls) {
      const live = state.pins[key];
      const meta = PIN_BY_KEY[key];
      if (!live || !meta) continue;
      const st = pinState(live);
      const selected = state.selectedKey === key;
      el.classList.toggle('is-selected', selected);
      el.classList.remove('is-high', 'is-low', 'is-pwm', 'is-idle', 'is-static', 'is-pwm-zero');
      let cls = 'is-idle';
      if (live.kind === 'power') cls = 'is-static';
      else if (st.kind === 'high' || st.kind === 'input-high') cls = 'is-high';
      else if (st.kind === 'low' || st.kind === 'input-low') cls = 'is-low';
      else if (st.kind === 'pwm') cls = 'is-pwm';
      el.classList.add(cls);
      if (st.kind === 'pwm' && live.pwm.dutyPercent <= 0) el.classList.add('is-pwm-zero');
      el.style.setProperty('--duty', String(st.kind === 'pwm' ? live.pwm.dutyPercent / 100 : 0));
      el.setAttribute('aria-label', pinAriaLabel(live, st));
      el.setAttribute('aria-pressed', selected ? 'true' : 'false');
    }
    const led = state.pins.gpio2;
    const ledState = led ? pinState(led) : null;
    svg.classList.toggle('gpio2-high', !!ledState && ledState.kind === 'high');
    svg.classList.toggle('gpio2-pwm', !!ledState && ledState.kind === 'pwm');
    svg.style.setProperty('--duty', String(ledState && ledState.kind === 'pwm' ? led.pwm.dutyPercent / 100 : 0));
  }

  return { update, svg };
}
