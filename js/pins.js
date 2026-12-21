/**
 * ESP32 DevKit V1 (30-pin, DOIT layout) pin map.
 * Header order is physical, top (antenna) -> bottom (micro-USB).
 * `gpio` is the ESP32 GPIO number used with the device API.
 */
import { fmtFreq } from './util.js';

export const PINOUT = [
  // ---------------- left header ----------------
  {
    key: 'pwr-en', gpio: null, label: 'EN', sub: 'RESET', side: 'left', slot: 0,
    kind: 'power', powerType: 'en', tags: [],
    blurb: '芯片使能 / 复位引脚，低电平有效。板载 EN 按键已连接到此引脚，按下即可重启芯片。',
    warnings: [],
  },
  {
    key: 'gpio36', gpio: 36, label: 'VP', sub: 'GPIO 36', side: 'left', slot: 1,
    kind: 'input', tags: ['ADC1_CH0'],
    blurb: '仅输入引脚（SENSOR_VP），无输出驱动与内部上下拉。适合模拟量采样或外部中断输入。',
    warnings: ['GPIO36 仅支持输入，无法输出电平或 PWM；无内部上下拉，需外部电阻。'],
  },
  {
    key: 'gpio39', gpio: 39, label: 'VN', sub: 'GPIO 39', side: 'left', slot: 2,
    kind: 'input', tags: ['ADC1_CH3'],
    blurb: '仅输入引脚（SENSOR_VN），无输出驱动与内部上下拉。适合模拟量采样或外部中断输入。',
    warnings: ['GPIO39 仅支持输入，无法输出电平或 PWM；无内部上下拉，需外部电阻。'],
  },
  {
    key: 'gpio34', gpio: 34, label: 'D34', sub: 'GPIO 34', side: 'left', slot: 3,
    kind: 'input', tags: ['ADC1_CH6'],
    blurb: '仅输入引脚，无输出驱动与内部上下拉。适合模拟量采样或外部中断输入。',
    warnings: ['GPIO34 仅支持输入，无法输出电平或 PWM；无内部上下拉，需外部电阻。'],
  },
  {
    key: 'gpio35', gpio: 35, label: 'D35', sub: 'GPIO 35', side: 'left', slot: 4,
    kind: 'input', tags: ['ADC1_CH7'],
    blurb: '仅输入引脚，无输出驱动与内部上下拉。适合模拟量采样或外部中断输入。',
    warnings: ['GPIO35 仅支持输入，无法输出电平或 PWM；无内部上下拉，需外部电阻。'],
  },
  {
    key: 'gpio32', gpio: 32, label: 'D32', sub: 'GPIO 32', side: 'left', slot: 5,
    kind: 'gpio', tags: ['ADC1_CH4', 'TOUCH9'],
    blurb: '通用输入输出，支持 PWM、ADC1 与电容触摸。WiFi 开启时 ADC1 仍可使用，适合模拟传感器。',
    warnings: [],
  },
  {
    key: 'gpio33', gpio: 33, label: 'D33', sub: 'GPIO 33', side: 'left', slot: 6,
    kind: 'gpio', tags: ['ADC1_CH5', 'TOUCH8'],
    blurb: '通用输入输出，支持 PWM、ADC1 与电容触摸。WiFi 开启时 ADC1 仍可使用。',
    warnings: [],
  },
  {
    key: 'gpio25', gpio: 25, label: 'D25', sub: 'GPIO 25', side: 'left', slot: 7,
    kind: 'gpio', tags: ['DAC1', 'ADC2_CH8'],
    blurb: '通用输入输出，支持 PWM 与 8 位 DAC1 输出。ADC2 在 WiFi 开启时不可用。',
    warnings: [],
  },
  {
    key: 'gpio26', gpio: 26, label: 'D26', sub: 'GPIO 26', side: 'left', slot: 8,
    kind: 'gpio', tags: ['DAC2', 'ADC2_CH9'],
    blurb: '通用输入输出，支持 PWM 与 8 位 DAC2 输出。ADC2 在 WiFi 开启时不可用。',
    warnings: [],
  },
  {
    key: 'gpio27', gpio: 27, label: 'D27', sub: 'GPIO 27', side: 'left', slot: 9,
    kind: 'gpio', tags: ['ADC2_CH7', 'TOUCH7'],
    blurb: '通用输入输出，支持 PWM、触摸与 ADC2（WiFi 开启时 ADC2 不可用）。',
    warnings: [],
  },
  {
    key: 'gpio14', gpio: 14, label: 'D14', sub: 'GPIO 14', side: 'left', slot: 10,
    kind: 'gpio', tags: ['ADC2_CH6', 'HSPI SCK'],
    blurb: '通用输入输出，支持 PWM 与 HSPI 时钟。',
    warnings: ['GPIO14 在启动时会输出短暂信号，避免直接驱动继电器等对毛刺敏感的负载。'],
  },
  {
    key: 'gpio12', gpio: 12, label: 'D12', sub: 'GPIO 12', side: 'left', slot: 11,
    kind: 'gpio', tags: ['ADC2_CH5', 'HSPI MISO'], strapping: true,
    blurb: '通用输入输出，支持 PWM 与 HSPI MISO。',
    warnings: ['启动引导引脚（MTDI）：复位时必须为低电平，否则可能无法启动。'] ,
  },
  {
    key: 'gpio13', gpio: 13, label: 'D13', sub: 'GPIO 13', side: 'left', slot: 12,
    kind: 'gpio', tags: ['ADC2_CH4', 'HSPI MOSI'],
    blurb: '通用输入输出，支持 PWM、触摸与 HSPI MOSI。',
    warnings: [],
  },
  {
    key: 'pwr-gnd-l', gpio: null, label: 'GND', sub: '0 V', side: 'left', slot: 13,
    kind: 'power', powerType: 'gnd', tags: [],
    blurb: '公共地（0 V）。与外部模块连接时请共地。',
    warnings: [],
  },
  {
    key: 'pwr-vin', gpio: null, label: 'VIN', sub: '5 V IN', side: 'left', slot: 14,
    kind: 'power', powerType: 'vin', tags: [],
    blurb: '电源输入（USB 供电时约 4.7 V），接入板载 3.3 V 稳压器。',
    warnings: ['VIN 可接受 5 V 输入，请勿与 3.3 V 引脚混接。'],
  },
  // ---------------- right header ----------------
  {
    key: 'gpio23', gpio: 23, label: 'D23', sub: 'GPIO 23', side: 'right', slot: 0,
    kind: 'gpio', tags: ['VSPI MOSI'],
    blurb: '通用输入输出，支持 PWM，默认 VSPI MOSI。',
    warnings: [],
  },
  {
    key: 'gpio22', gpio: 22, label: 'D22', sub: 'GPIO 22', side: 'right', slot: 1,
    kind: 'gpio', tags: ['I2C SCL'],
    blurb: '通用输入输出，支持 PWM，默认 I2C 时钟线（SCL）。',
    warnings: [],
  },
  {
    key: 'gpio1', gpio: 1, label: 'TX0', sub: 'GPIO 1', side: 'right', slot: 2,
    kind: 'gpio', tags: ['UART0 TX'], uart: true,
    blurb: '通用输入输出，默认 UART0 发送端，与 USB 串口和启动日志复用。',
    warnings: ['GPIO1 被 USB 串口 / 启动日志占用，外接电路可能干扰烧录与调试输出。'],
  },
  {
    key: 'gpio3', gpio: 3, label: 'RX0', sub: 'GPIO 3', side: 'right', slot: 3,
    kind: 'gpio', tags: ['UART0 RX'], uart: true,
    blurb: '通用输入输出，默认 UART0 接收端，与 USB 串口和固件烧录复用。',
    warnings: ['GPIO3 被 USB 串口 / 烧录占用，外接电路可能干扰程序下载。'],
  },
  {
    key: 'gpio21', gpio: 21, label: 'D21', sub: 'GPIO 21', side: 'right', slot: 4,
    kind: 'gpio', tags: ['I2C SDA'],
    blurb: '通用输入输出，支持 PWM，默认 I2C 数据线（SDA）。',
    warnings: [],
  },
  {
    key: 'gpio19', gpio: 19, label: 'D19', sub: 'GPIO 19', side: 'right', slot: 5,
    kind: 'gpio', tags: ['VSPI MISO'],
    blurb: '通用输入输出，支持 PWM，默认 VSPI MISO。',
    warnings: [],
  },
  {
    key: 'gpio18', gpio: 18, label: 'D18', sub: 'GPIO 18', side: 'right', slot: 6,
    kind: 'gpio', tags: ['VSPI SCK'],
    blurb: '通用输入输出，支持 PWM，默认 VSPI 时钟线。',
    warnings: [],
  },
  {
    key: 'gpio5', gpio: 5, label: 'D5', sub: 'GPIO 5', side: 'right', slot: 7,
    kind: 'gpio', tags: ['VSPI CS'], strapping: true,
    blurb: '通用输入输出，支持 PWM，默认 VSPI 片选。',
    warnings: ['启动引导引脚：复位时输出 PWM 脉冲，启动期间避免外围误动作。'],
  },
  {
    key: 'gpio17', gpio: 17, label: 'TX2', sub: 'GPIO 17', side: 'right', slot: 8,
    kind: 'gpio', tags: ['UART2 TX'],
    blurb: '通用输入输出，支持 PWM，可复用为第二串口 UART2 发送端。',
    warnings: [],
  },
  {
    key: 'gpio16', gpio: 16, label: 'RX2', sub: 'GPIO 16', side: 'right', slot: 9,
    kind: 'gpio', tags: ['UART2 RX'],
    blurb: '通用输入输出，支持 PWM，可复用为第二串口 UART2 接收端。',
    warnings: [],
  },
  {
    key: 'gpio4', gpio: 4, label: 'D4', sub: 'GPIO 4', side: 'right', slot: 10,
    kind: 'gpio', tags: ['ADC2_CH0', 'TOUCH0'],
    blurb: '通用输入输出，支持 PWM、触摸与 ADC2（WiFi 开启时 ADC2 不可用）。',
    warnings: [],
  },
  {
    key: 'gpio2', gpio: 2, label: 'D2', sub: 'GPIO 2', side: 'right', slot: 11,
    kind: 'gpio', tags: ['ADC2_CH2', 'TOUCH2'], strapping: true, onboardLed: true,
    blurb: 'D2（GPIO2）与板载 LED 是同一个物理引脚：现有设备配置把它命名为 led。把 GPIO2 设为“开”时板载 LED 同步点亮，并不是两个独立接口。',
    warnings: ['启动引导引脚：复位时必须为低电平或悬空，外接上拉可能影响程序下载。'],
  },
  {
    key: 'gpio15', gpio: 15, label: 'D15', sub: 'GPIO 15', side: 'right', slot: 12,
    kind: 'gpio', tags: ['ADC2_CH3', 'HSPI CS'], strapping: true,
    blurb: '通用输入输出，支持 PWM 与 HSPI 片选。',
    warnings: ['启动引导引脚：复位时输出 PWM 并影响启动日志，启动期间避免外围误动作。'],
  },
  {
    key: 'pwr-gnd-r', gpio: null, label: 'GND', sub: '0 V', side: 'right', slot: 13,
    kind: 'power', powerType: 'gnd', tags: [],
    blurb: '公共地（0 V）。与外部模块连接时请共地。',
    warnings: [],
  },
  {
    key: 'pwr-3v3', gpio: null, label: '3V3', sub: '3.3 V OUT', side: 'right', slot: 14,
    kind: 'power', powerType: 'vcc', tags: [],
    blurb: '板载稳压器 3.3 V 输出（约 600 mA 上限，射频工作时余量更小）。',
    warnings: ['3V3 请勿外接 5 V 电源，否则可能损坏芯片。'],
  },
];

export const PIN_BY_KEY = Object.fromEntries(PINOUT.map((pin) => [pin.key, pin]));
export const GPIO_PINS = PINOUT.filter((pin) => pin.gpio != null);
export const PIN_BY_GPIO = new Map(GPIO_PINS.map((pin) => [pin.gpio, pin]));

export const POWER_STATE = {
  en: { label: 'RESET', detail: '低电平复位 · 板载按键' },
  gnd: { label: '0 V', detail: '公共地 · GND' },
  vin: { label: '5 V IN', detail: '电源输入 · USB 时约 4.7 V' },
  vcc: { label: '3.3 V', detail: '稳压输出 · 约 600 mA' },
};

export function canOutput(pin) {
  return !!pin && pin.kind === 'gpio';
}

export function canPwm(pin) {
  return !!pin && pin.kind === 'gpio';
}

/**
 * Derive a normalised state descriptor from a live pin state object.
 */
export function pinState(pin) {
  if (!pin) return { kind: 'none', label: '—', detail: '' };
  if (pin.kind === 'power') {
    const info = POWER_STATE[pin.powerType] || { label: '—', detail: '' };
    return { kind: 'power', label: info.label, detail: info.detail };
  }
  if (pin.pwm && pin.pwm.active) {
    const duty = pin.pwm.dutyPercent;
    return {
      kind: 'pwm',
      label: duty > 0 ? `PWM ${duty}%` : 'PWM 0%',
      detail: `${fmtFreq(pin.pwm.freq)} · ${pin.pwm.dutyRaw}/1023`,
    };
  }
  if (!pin.registered) {
    return {
      kind: 'idle',
      label: '未配置',
      detail: pin.kind === 'input' ? '仅输入 · 尚未启用读取' : '尚未注册到设备配置',
    };
  }
  if (pin.value === null || pin.value === undefined) {
    return { kind: 'idle', label: '读取中', detail: '等待设备返回电平' };
  }
  if (pin.kind === 'input') {
    return pin.value
      ? { kind: 'input-high', label: '高电平', detail: '3.3 V · 输入' }
      : { kind: 'input-low', label: '低电平', detail: '0 V · 输入' };
  }
  return pin.value
    ? { kind: 'high', label: '开', detail: 'ON · 高电平 3.3 V' }
    : { kind: 'low', label: '关', detail: 'OFF · 低电平 0 V' };
}

export function statePillClass(kind) {
  switch (kind) {
    case 'high':
    case 'input-high':
      return 'pill-high';
    case 'low':
    case 'input-low':
      return 'pill-low';
    case 'pwm':
      return 'pill-pwm';
    case 'power':
      return 'pill-power';
    default:
      return 'pill-idle';
  }
}

export function pinTags(pin) {
  const tags = [];
  if (pin.kind === 'input') tags.push({ text: '仅输入', tone: 'blue' });
  if (pin.kind === 'gpio') tags.push({ text: 'PWM 可用', tone: 'accent' });
  if (pin.strapping) tags.push({ text: '启动引导', tone: 'warn' });
  if (pin.onboardLed) tags.push({ text: '板载 LED', tone: 'accent' });
  if (pin.uart) tags.push({ text: 'UART0', tone: 'warn' });
  for (const fn of pin.tags || []) tags.push({ text: fn, tone: 'muted' });
  return tags;
}

export function pinAriaLabel(pin, stateObj) {
  const st = stateObj || pinState(pin);
  const id = pin.gpio != null ? `GPIO${pin.gpio}` : pin.label;
  return `${pin.label} · ${id} · ${st.label}`;
}
