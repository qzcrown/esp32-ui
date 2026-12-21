import { PINOUT, PIN_BY_KEY, pinState } from './pins.js';
import { clamp } from './util.js';

const THREE_VERSION = '0.180.0';
// Prefer jsDelivr, then other jsDelivr mirrors and unpkg if one is blocked.
const THREE_URLS = [
  `https://cdn.jsdelivr.net/npm/three@${THREE_VERSION}/build/three.module.min.js`,
  `https://fastly.jsdelivr.net/npm/three@${THREE_VERSION}/build/three.module.min.js`,
  `https://gcore.jsdelivr.net/npm/three@${THREE_VERSION}/build/three.module.min.js`,
  `https://unpkg.com/three@${THREE_VERSION}/build/three.module.min.js`,
];
let threePromise = null;

async function importFirst(urls) {
  let lastError;
  for (const url of urls) {
    try {
      return await import(/* webpackIgnore: true */ url);
    } catch (err) {
      lastError = err;
    }
  }
  throw lastError || new Error('three.js unavailable');
}

export function preloadView3D() {
  if (!threePromise) {
    threePromise = importFirst(THREE_URLS).catch((err) => {
      threePromise = null;
      throw err;
    });
  }
  return threePromise;
}

/* ------------------------------------------------------------------ */
/* Procedural textures                                                 */
/* ------------------------------------------------------------------ */

function makeCanvas(w, h) {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  return [canvas, canvas.getContext('2d')];
}

function roundRectPath(ctx, x, y, w, h, r) {
  const rr = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rr, y);
  ctx.arcTo(x + w, y, x + w, y + h, rr);
  ctx.arcTo(x + w, y + h, x, y + h, rr);
  ctx.arcTo(x, y + h, x, y, rr);
  ctx.arcTo(x, y, x + w, y, rr);
  ctx.closePath();
}

function glowTexture(THREE) {
  const [canvas, ctx] = makeCanvas(128, 128);
  const g = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
  g.addColorStop(0, 'rgba(255,255,255,1)');
  g.addColorStop(0.22, 'rgba(255,255,255,.75)');
  g.addColorStop(0.55, 'rgba(255,255,255,.18)');
  g.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 128, 128);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function antennaTexture(THREE) {
  const [canvas, ctx] = makeCanvas(512, 128);
  ctx.fillStyle = '#0a1416';
  ctx.fillRect(0, 0, 512, 128);
  // subtle fiberglass weave
  ctx.strokeStyle = 'rgba(120,190,170,.05)';
  ctx.lineWidth = 1;
  for (let x = 0; x < 512; x += 12) {
    ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, 128); ctx.stroke();
  }
  for (let y = 0; y < 128; y += 12) {
    ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(512, y); ctx.stroke();
  }
  // meander antenna trace
  const x0 = 34, x1 = 478, top = 30, bottom = 98, turns = 7;
  const step = (x1 - x0) / (turns * 2 + 1);
  ctx.strokeStyle = '#d8b264';
  ctx.lineWidth = 7;
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  ctx.shadowColor = 'rgba(216,178,100,.45)';
  ctx.shadowBlur = 8;
  ctx.beginPath();
  ctx.moveTo(x0, bottom);
  let x = x0;
  for (let i = 0; i < turns * 2 + 1; i += 1) {
    ctx.lineTo(x, top);
    ctx.lineTo(x + step, top);
    ctx.lineTo(x + step, bottom);
    x += step;
  }
  ctx.stroke();
  ctx.shadowBlur = 0;
  ctx.fillStyle = 'rgba(200,225,218,.35)';
  ctx.font = '600 15px "JetBrains Mono", Menlo, monospace';
  ctx.textAlign = 'center';
  ctx.fillText('PCB ANTENNA · 2.4 GHz', 256, 120);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function shieldLabelTexture(THREE) {
  const [canvas, ctx] = makeCanvas(1024, 720);
  ctx.clearRect(0, 0, 1024, 720);
  // wifi arcs glyph
  ctx.strokeStyle = '#2c3c41';
  ctx.lineWidth = 12;
  ctx.lineCap = 'round';
  for (let i = 0; i < 3; i += 1) {
    ctx.beginPath();
    ctx.arc(150, 250, 34 + i * 36, -Math.PI * 0.78, -Math.PI * 0.22);
    ctx.stroke();
  }
  ctx.fillStyle = '#2c3c41';
  ctx.beginPath();
  ctx.arc(150, 250, 12, 0, Math.PI * 2);
  ctx.fill();
  // branding
  ctx.textAlign = 'center';
  ctx.fillStyle = '#223237';
  ctx.font = '700 72px "JetBrains Mono", Menlo, monospace';
  ctx.fillText('ESP32-WROOM-32E', 590, 260);
  ctx.fillStyle = '#34474d';
  ctx.font = '700 36px "Space Grotesk", "Helvetica Neue", sans-serif';
  try { ctx.letterSpacing = '12px'; } catch (e) { /* older engines */ }
  ctx.fillText('PINLAB', 590, 360);
  try { ctx.letterSpacing = '2px'; } catch (e) { /* ignore */ }
  ctx.fillStyle = '#3d5056';
  ctx.font = '600 28px "JetBrains Mono", Menlo, monospace';
  ctx.fillText('Wi-Fi + Bluetooth · 2.4 GHz', 590, 440);
  // divider + certification marks
  ctx.strokeStyle = 'rgba(44,60,65,.5)';
  ctx.lineWidth = 3;
  ctx.beginPath(); ctx.moveTo(130, 520); ctx.lineTo(894, 520); ctx.stroke();
  ctx.fillStyle = '#3b4e54';
  ctx.font = '600 28px "JetBrains Mono", Menlo, monospace';
  ctx.fillText('FCC  ·  CE  ·  3.3V', 590, 590);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

function pcbTexture(THREE, W, H) {
  const cw = 1024;
  const ch = 2048;
  const [canvas, ctx] = makeCanvas(cw, ch);
  const X = (x) => ((x + W / 2) / W) * cw;
  const Y = (y) => ((H / 2 - y) / H) * ch;
  const S = cw / W; // pixels per world unit (x)
  const Sy = ch / H;

  // solder mask base
  const bg = ctx.createLinearGradient(0, 0, cw, ch);
  bg.addColorStop(0, '#122a26');
  bg.addColorStop(0.45, '#0c1e1b');
  bg.addColorStop(1, '#081513');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, cw, ch);
  let seed = 20261221;
  const rnd = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  for (let i = 0; i < 900; i += 1) {
    ctx.fillStyle = `rgba(${rnd() > 0.5 ? '150,230,205' : '0,0,0'},${(0.015 + rnd() * 0.03).toFixed(3)})`;
    ctx.fillRect(rnd() * cw, rnd() * ch, 1 + rnd() * 2, 1 + rnd() * 2);
  }
  // subtle copper pour glow under mask
  const pour = ctx.createRadialGradient(X(0), Y(0.2), 20, X(0), Y(0.2), 620);
  pour.addColorStop(0, 'rgba(60,170,140,.10)');
  pour.addColorStop(1, 'rgba(60,170,140,0)');
  ctx.fillStyle = pour;
  ctx.fillRect(0, 0, cw, ch);

  // traces under solder mask
  const traces = [
    [[-0.55, 0.68], [-0.55, 0.5], [-0.78, 0.3]],
    [[-0.35, 0.68], [-0.35, 0.48], [-0.56, 0.25], [-0.56, 0.1]],
    [[-0.1, 0.68], [-0.1, 0.44], [-0.3, 0.22], [-0.3, 0.05]],
    [[0.15, 0.68], [0.15, 0.4], [0.44, 0.16], [0.62, 0.16]],
    [[0.35, 0.68], [0.35, 0.46], [0.72, 0.1], [0.95, -0.12]],
    [[-0.7, 0.68], [-0.9, 0.4], [-0.9, -0.05]],
    [[0.7, 0.68], [0.95, 0.34], [0.95, -0.2]],
    [[-0.52, -1.28], [-0.52, -0.95], [-0.76, -0.6], [-0.92, -0.6]],
    [[0.5, -1.28], [0.5, -1.02], [0.76, -0.86], [0.96, -0.86]],
    [[-0.9, -1.8], [-0.92, -2.18], [-0.78, -2.3]],
    [[0.92, -2.05], [0.92, -2.2], [0.78, -2.3]],
    [[0.5, -2.0], [0.5, -2.42], [0.32, -2.6]],
    [[-0.52, -2.0], [-0.52, -2.42], [-0.32, -2.6]],
    [[0.0, -2.6], [0.0, -2.48], [0.24, -2.54]],
    [[-1.24, 2.32], [-0.95, 2.32], [-0.74, 2.2]],
    [[-1.24, 0.88], [-0.98, 0.88], [-0.8, 0.68]],
    [[1.24, 2.0], [1.0, 2.0], [0.82, 1.9]],
    [[1.24, 0.4], [1.0, 0.4], [0.84, 0.28]],
    [[1.24, -1.4], [1.0, -1.4], [0.9, -1.2]],
    [[-1.24, -1.3], [-0.98, -1.3], [-0.86, -1.25]],
    [[-0.4, -0.2], [-0.4, -0.9], [-0.2, -1.12]],
    [[0.15, -0.3], [0.15, -0.9], [0.35, -1.0]],
   ];
  const drawTraces = (width, color) => {
    ctx.lineWidth = width;
    ctx.strokeStyle = color;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    for (const line of traces) {
      ctx.beginPath();
      line.forEach(([x, y], i) => {
        if (i === 0) ctx.moveTo(X(x), Y(y));
        else ctx.lineTo(X(x), Y(y));
      });
      ctx.stroke();
    }
  };
  drawTraces(S * 0.026, 'rgba(78,196,164,.14)');
  drawTraces(S * 0.009, 'rgba(130,236,204,.12)');
  for (const line of traces) {
    const [ex, ey] = line[line.length - 1];
    ctx.beginPath();
    ctx.arc(X(ex), Y(ey), S * 0.028, 0, Math.PI * 2);
    ctx.fillStyle = '#0a1917';
    ctx.fill();
    ctx.lineWidth = 2.5;
    ctx.strokeStyle = 'rgba(140,236,206,.4)';
    ctx.stroke();
  }

  // copper pads for passives / mounting
  const pad = (x, y, w, h) => {
    ctx.fillStyle = 'rgba(212,174,96,.28)';
    roundRectPath(ctx, X(x) - (w * S) / 2, Y(y) - (h * Sy) / 2, w * S, h * Sy, 4);
    ctx.fill();
  };
  // header pad rows
  for (const side of [-1, 1]) {
    for (const pin of PINOUT) {
      if ((side < 0) !== (pin.side === 'left')) continue;
      const x = side * 1.38;
      const y = 2.52 - pin.slot * 0.36;
      pad(x, y, 0.17, 0.17);
    }
  }
  // module footprint
  ctx.strokeStyle = 'rgba(200,230,220,.14)';
  ctx.lineWidth = 3;
  ctx.setLineDash([10, 8]);
  roundRectPath(ctx, X(-0.97), Y(1.68 + 1.03), 1.94 * S, 2.06 * Sy, 14);
  ctx.stroke();
  ctx.setLineDash([]);

  /* ---------------- silkscreen ---------------- */
  const font = (size, weight = 700) => `${weight} ${size}px "JetBrains Mono", "SFMono-Regular", Menlo, monospace`;
  const label = (text, px, py, { size = 36, weight = 700, fill = '#dcece6', align = 'center', spacing = 0, base = 'middle' } = {}) => {
    ctx.font = font(size, weight);
    ctx.fillStyle = fill;
    ctx.textAlign = align;
    ctx.textBaseline = base;
    try { ctx.letterSpacing = `${spacing}px`; } catch (e) { /* ignore */ }
    ctx.fillText(text, px, py);
    try { ctx.letterSpacing = '0px'; } catch (e) { /* ignore */ }
  };

  label('PINLAB · ESP32 DEVKIT V1', X(0), Y(2.735), { size: 23, weight: 600, fill: 'rgba(196,224,216,.62)', spacing: 5 });

  const powerFill = { en: '#c7b1ff', gnd: '#b8c6c9', vin: '#ffc27a', vcc: '#ff8b95' };
  for (const pin of PINOUT) {
    const side = pin.side === 'left' ? -1 : 1;
    const y = 2.52 - pin.slot * 0.36;
    const tx = X(side * 1.085);
    let fill = '#e2f0eb';
    if (pin.kind === 'power') fill = powerFill[pin.powerType] || '#cbd8da';
    else if (pin.kind === 'input') fill = '#a8d8e8';
    label(pin.label, tx, Y(y) - 17, { size: 37, weight: 700, fill });
    let subFill = 'rgba(150,183,177,.66)';
    if (pin.strapping) subFill = 'rgba(255,190,112,.78)';
    if (pin.kind === 'power') subFill = 'rgba(150,183,177,.45)';
    const sub = pin.gpio != null ? `GPIO ${pin.gpio}` : (pin.sub || '');
    label(sub, X(side * 1.1), Y(y) + 21, { size: 19, weight: 500, fill: subFill, spacing: 0.4 });
  }

  // component designators
  label('EN', X(-0.78), Y(-2.02), { size: 27, weight: 700, fill: 'rgba(214,235,228,.62)' });
  label('BOOT', X(0.78), Y(-2.02), { size: 27, weight: 700, fill: 'rgba(214,235,228,.62)' });
  label('AMS1117', X(-0.52), Y(-1.44), { size: 18, weight: 500, fill: 'rgba(150,183,177,.5)' });
  label('CP2102', X(0.5), Y(-1.34), { size: 18, weight: 500, fill: 'rgba(150,183,177,.5)' });
  label('USB', X(0), Y(-2.48), { size: 18, weight: 500, fill: 'rgba(150,183,177,.45)', spacing: 2 });
  label('L1 · IO2', X(0.86), Y(-0.98), { size: 17, weight: 500, fill: 'rgba(150,183,177,.5)' });
  label('3V3 LOGIC ONLY', X(0), Y(-2.67), { size: 17, weight: 500, fill: 'rgba(150,183,177,.4)', spacing: 2 });

  // fiducials
  for (const [fx, fy] of [[-1.36, 2.71], [1.36, 2.71]]) {
    ctx.beginPath();
    ctx.arc(X(fx), Y(fy), S * 0.032, 0, Math.PI * 2);
    ctx.fillStyle = '#c9a45c';
    ctx.fill();
    ctx.beginPath();
    ctx.arc(X(fx), Y(fy), S * 0.055, 0, Math.PI * 2);
    ctx.strokeStyle = 'rgba(214,235,228,.35)';
    ctx.lineWidth = 2;
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.repeat.set(1 / W, 1 / H);
  tex.offset.set(0.5, 0.5);
  tex.wrapS = THREE.ClampToEdgeWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  return tex;
}

/* ------------------------------------------------------------------ */
/* Geometry helpers                                                    */
/* ------------------------------------------------------------------ */

function roundedRectShape(THREE, w, h, r) {
  const s = new THREE.Shape();
  const x = -w / 2;
  const y = -h / 2;
  const rr = Math.min(r, w / 2, h / 2);
  s.moveTo(x + rr, y);
  s.lineTo(x + w - rr, y);
  s.quadraticCurveTo(x + w, y, x + w, y + rr);
  s.lineTo(x + w, y + h - rr);
  s.quadraticCurveTo(x + w, y + h, x + w - rr, y + h);
  s.lineTo(x + rr, y + h);
  s.quadraticCurveTo(x, y + h, x, y + h - rr);
  s.lineTo(x, y + rr);
  s.quadraticCurveTo(x, y, x + rr, y);
  return s;
}

/** Centered rounded box: spans depth/2 + bevel on both sides of z=0 when translated by -depth/2. */
function roundedBoxGeo(THREE, w, h, depth, r, bevel = 0.012, curveSegments = 5) {
  const geo = new THREE.ExtrudeGeometry(roundedRectShape(THREE, w, h, r), {
    depth,
    bevelEnabled: true,
    bevelThickness: bevel,
    bevelSize: bevel,
    bevelSegments: 2,
    curveSegments,
  });
  geo.translate(0, 0, -depth / 2);
  return geo;
}

/* ------------------------------------------------------------------ */
/* Scene                                                               */
/* ------------------------------------------------------------------ */

export async function createView3D(host, { onSelect, onToggle }) {
  const THREE = await preloadView3D();

  host.innerHTML = '';
  const canvas = document.createElement('canvas');
  canvas.className = 'view3d-canvas';
  canvas.setAttribute('role', 'img');
  canvas.setAttribute('aria-label', 'ESP32 DevKit V1 3D 模型，可拖拽旋转并点击引脚');
  host.appendChild(canvas);

  const tooltip = document.createElement('div');
  tooltip.className = 'view3d-tooltip';
  tooltip.hidden = true;
  host.appendChild(tooltip);

  const resetBtn = document.createElement('button');
  resetBtn.type = 'button';
  resetBtn.className = 'view3d-reset';
  resetBtn.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 12a8 8 0 1 0 2.6-5.9M4 4v4.5h4.5" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg><span>重置视角</span>';
  host.appendChild(resetBtn);

  const renderer = new THREE.WebGLRenderer({
    canvas,
    antialias: true,
    alpha: true,
    powerPreference: 'high-performance',
  });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.12;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(31, 1, 0.1, 100);
  camera.position.set(0, 0.05, 13.2);
  camera.lookAt(0, -0.12, 0);

  /* ---- environment reflections (procedural studio) ---- */
  try {
    const pmrem = new THREE.PMREMGenerator(renderer);
    const envScene = new THREE.Scene();
    envScene.background = new THREE.Color(0x071114);
    const softbox = new THREE.Mesh(
      new THREE.PlaneGeometry(12, 8),
      new THREE.MeshBasicMaterial({ color: 0xd9f2ff }),
    );
    softbox.position.set(0, 3.2, 6.5);
    softbox.lookAt(0, 0, 0);
    envScene.add(softbox);
    const teal = new THREE.Mesh(
      new THREE.PlaneGeometry(9, 9),
      new THREE.MeshBasicMaterial({ color: 0x2ee0b6 }),
    );
    teal.position.set(-8, 0.5, 2);
    teal.lookAt(0, 0, 0);
    envScene.add(teal);
    const amber = new THREE.Mesh(
      new THREE.PlaneGeometry(8, 8),
      new THREE.MeshBasicMaterial({ color: 0xff8f3d }),
    );
    amber.position.set(8, -1.5, 1.5);
    amber.lookAt(0, 0, 0);
    envScene.add(amber);
    const top = new THREE.Mesh(
      new THREE.PlaneGeometry(16, 16),
      new THREE.MeshBasicMaterial({ color: 0x9ad8ff }),
    );
    top.position.set(0, 10, 1);
    top.lookAt(0, 0, 0);
    envScene.add(top);
    const envRT = pmrem.fromScene(envScene, 0.035);
    scene.environment = envRT.texture;
    scene.environmentIntensity = 0.5;
    pmrem.dispose();
  } catch (err) {
    console.warn('[pinlab] environment map unavailable', err);
  }

  /* ---- lights ---- */
  scene.add(new THREE.HemisphereLight(0xb8e7ff, 0x0a1411, 0.55));
  const keyLight = new THREE.DirectionalLight(0xfff2df, 2.5);
  keyLight.position.set(4.2, 6.5, 8.5);
  keyLight.castShadow = true;
  keyLight.shadow.mapSize.set(1024, 1024);
  keyLight.shadow.camera.left = -4.5;
  keyLight.shadow.camera.right = 4.5;
  keyLight.shadow.camera.top = 5;
  keyLight.shadow.camera.bottom = -5;
  keyLight.shadow.camera.near = 1;
  keyLight.shadow.camera.far = 26;
  keyLight.shadow.bias = -0.0006;
  keyLight.shadow.radius = 4;
  scene.add(keyLight);
  const tealLight = new THREE.PointLight(0x3fe6bb, 38, 18, 2);
  tealLight.position.set(-4.2, 2.2, 4.2);
  scene.add(tealLight);
  const amberLight = new THREE.PointLight(0xffa34d, 26, 16, 2);
  amberLight.position.set(4.2, -2.6, 3.4);
  scene.add(amberLight);

  /* ---- floor ---- */
  const floor = new THREE.Mesh(
    new THREE.CircleGeometry(3.35, 72),
    new THREE.MeshStandardMaterial({ color: 0x071012, roughness: 0.86, metalness: 0.25 }),
  );
  floor.rotation.x = -Math.PI / 2;
  floor.position.y = -3.42;
  floor.receiveShadow = true;
  scene.add(floor);
  const ringMat = new THREE.MeshBasicMaterial({ color: 0x4fe6c0, transparent: true, opacity: 0.32, side: THREE.DoubleSide, toneMapped: false });
  const ring = new THREE.Mesh(new THREE.RingGeometry(3.12, 3.15, 96), ringMat);
  ring.rotation.x = -Math.PI / 2;
  ring.position.y = -3.41;
  scene.add(ring);
  const ring2 = new THREE.Mesh(
    new THREE.RingGeometry(2.2, 2.215, 96),
    new THREE.MeshBasicMaterial({ color: 0x4fe6c0, transparent: true, opacity: 0.12, side: THREE.DoubleSide, toneMapped: false }),
  );
  ring2.rotation.x = -Math.PI / 2;
  ring2.position.y = -3.41;
  scene.add(ring2);

  const pivot = new THREE.Group();
  scene.add(pivot);

  /* ---- board dimensions ---- */
  const W = 3.0;
  const H = 5.6;
  const FRONT = 0.055; // front face of the PCB slab
  const MAX_ANISO = Math.min(8, renderer.capabilities.getMaxAnisotropy());

  /* ---- PCB slab + textured face ---- */
  const pcbMatEdge = new THREE.MeshStandardMaterial({ color: 0x16362e, roughness: 0.62, metalness: 0.25 });
  const pcb = new THREE.Mesh(roundedBoxGeo(THREE, W, H, 0.08, 0.16, 0.015, 8), pcbMatEdge);
  pcb.castShadow = true;
  pcb.receiveShadow = true;
  pivot.add(pcb);

  const pcbTex = pcbTexture(THREE, W, H);
  pcbTex.anisotropy = MAX_ANISO;
  const faceMat = new THREE.MeshStandardMaterial({
    map: pcbTex,
    roughness: 0.58,
    metalness: 0.2,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });
  const face = new THREE.Mesh(new THREE.ShapeGeometry(roundedRectShape(THREE, W - 0.05, H - 0.05, 0.145), 10), faceMat);
  face.position.z = FRONT + 0.0015;
  face.receiveShadow = true;
  pivot.add(face);

  /* ---- ESP32 module ---- */
  const MOD_W = 1.86;
  const MOD_H = 2.0;
  const MOD_Y = 1.68;
  const MOD_FRONT = FRONT + 0.076;
  const darkPcbMat = new THREE.MeshStandardMaterial({ color: 0x0b1416, roughness: 0.62, metalness: 0.3 });
  const mod = new THREE.Mesh(roundedBoxGeo(THREE, MOD_W, MOD_H, 0.06, 0.08, 0.008, 6), darkPcbMat);
  mod.position.set(0, MOD_Y, FRONT + 0.038);
  mod.castShadow = true;
  mod.receiveShadow = true;
  pivot.add(mod);

  const antennaMat = new THREE.MeshStandardMaterial({
    map: antennaTexture(THREE),
    roughness: 0.5,
    metalness: 0.35,
  });
  const antenna = new THREE.Mesh(new THREE.PlaneGeometry(1.72, 0.43), antennaMat);
  antenna.position.set(0, MOD_Y + 0.715, MOD_FRONT + 0.0015);
  pivot.add(antenna);

  const shieldMat = new THREE.MeshStandardMaterial({
    color: 0xaebbc0,
    metalness: 0.86,
    roughness: 0.36,
    envMapIntensity: 0.72,
  });
  const shield = new THREE.Mesh(roundedBoxGeo(THREE, 1.56, 1.06, 0.075, 0.06, 0.012, 6), shieldMat);
  shield.position.set(0, MOD_Y - 0.2, MOD_FRONT + 0.05);
  shield.castShadow = true;
  pivot.add(shield);

  const shieldLabel = new THREE.Mesh(
    new THREE.PlaneGeometry(1.4, 0.94),
    new THREE.MeshBasicMaterial({
      map: shieldLabelTexture(THREE),
      transparent: true,
      depthWrite: false,
      toneMapped: false,
    }),
  );
  shieldLabel.position.set(0, MOD_Y - 0.2, MOD_FRONT + 0.102);
  pivot.add(shieldLabel);

  const goldMat = new THREE.MeshStandardMaterial({
    color: 0xf2c56c,
    metalness: 1,
    roughness: 0.24,
    envMapIntensity: 1.15,
  });
  const modPadGeo = new THREE.BoxGeometry(0.075, 0.05, 0.02);
  for (let i = 0; i < 13; i += 1) {
    const mp = new THREE.Mesh(modPadGeo, goldMat);
    mp.position.set(-0.78 + i * 0.13, MOD_Y - 0.965, MOD_FRONT + 0.008);
    pivot.add(mp);
  }

  /* ---- header strips ---- */
  const plasticMat = new THREE.MeshStandardMaterial({ color: 0x0c1113, roughness: 0.5, metalness: 0.28 });
  const headerGeo = roundedBoxGeo(THREE, 0.24, 5.24, 0.12, 0.035, 0.008, 4);
  for (const side of [-1, 1]) {
    const strip = new THREE.Mesh(headerGeo, plasticMat);
    strip.position.set(side * 1.36, 0, FRONT + 0.068);
    strip.castShadow = true;
    strip.receiveShadow = true;
    pivot.add(strip);
  }
  const HEADER_FRONT = FRONT + 0.136;

  /* ---- micro-USB connector ---- */
  const usbMat = new THREE.MeshStandardMaterial({
    color: 0x9eabb0,
    metalness: 0.9,
    roughness: 0.34,
    envMapIntensity: 0.8,
  });
  const usb = new THREE.Mesh(roundedBoxGeo(THREE, 0.86, 0.5, 0.3, 0.07, 0.02, 6), usbMat);
  usb.position.set(0, -2.76, FRONT + 0.12);
  usb.castShadow = true;
  pivot.add(usb);
  const usbCavity = new THREE.Mesh(
    new THREE.BoxGeometry(0.6, 0.2, 0.02),
    new THREE.MeshBasicMaterial({ color: 0x030607 }),
  );
  usbCavity.position.set(0, -2.76, FRONT + 0.292);
  pivot.add(usbCavity);
  const usbTongue = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.055, 0.022), goldMat);
  usbTongue.position.set(0, -2.76, FRONT + 0.308);
  pivot.add(usbTongue);

  /* ---- tactile buttons ---- */
  const capMat = new THREE.MeshStandardMaterial({ color: 0xd3dde0, metalness: 0.85, roughness: 0.32, envMapIntensity: 1 });
  const btnBaseGeo = roundedBoxGeo(THREE, 0.3, 0.3, 0.05, 0.04, 0.008, 4);
  const btnCapGeo = new THREE.CylinderGeometry(0.09, 0.09, 0.075, 24);
  btnCapGeo.rotateX(Math.PI / 2);
  for (const bx of [-0.78, 0.78]) {
    const base = new THREE.Mesh(btnBaseGeo, plasticMat);
    base.position.set(bx, -2.3, FRONT + 0.03);
    base.castShadow = true;
    pivot.add(base);
    const cap = new THREE.Mesh(btnCapGeo, capMat);
    cap.position.set(bx, -2.3, FRONT + 0.09);
    cap.castShadow = true;
    pivot.add(cap);
  }

  /* ---- CP2102 bridge + AMS1117 regulator ---- */
  const icMat = new THREE.MeshStandardMaterial({ color: 0x14191c, roughness: 0.42, metalness: 0.25 });
  const legMat = new THREE.MeshStandardMaterial({ color: 0xc4ced2, metalness: 0.9, roughness: 0.3, envMapIntensity: 1 });
  const cp = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.46, 0.06), icMat);
  cp.position.set(0.5, -1.72, FRONT + 0.032);
  cp.castShadow = true;
  pivot.add(cp);
  const legGeo = new THREE.BoxGeometry(0.028, 0.065, 0.022);
  for (let i = 0; i < 6; i += 1) {
    for (const sy of [-1, 1]) {
      const leg = new THREE.Mesh(legGeo, legMat);
      leg.position.set(0.5 - 0.175 + i * 0.07, -1.72 + sy * 0.255, FRONT + 0.02);
      pivot.add(leg);
    }
  }
  const pin1 = new THREE.Mesh(
    new THREE.CircleGeometry(0.026, 16),
    new THREE.MeshBasicMaterial({ color: 0x6e8187 }),
  );
  pin1.position.set(0.5 - 0.16, -1.72 + 0.16, FRONT + 0.064);
  pivot.add(pin1);

  const regBody = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.24, 0.08), icMat);
  regBody.position.set(-0.52, -1.78, FRONT + 0.042);
  regBody.castShadow = true;
  pivot.add(regBody);
  const regTab = new THREE.Mesh(new THREE.BoxGeometry(0.19, 0.14, 0.035), legMat);
  regTab.position.set(-0.52, -1.59, FRONT + 0.02);
  pivot.add(regTab);
  const regLegGeo = new THREE.BoxGeometry(0.036, 0.085, 0.022);
  for (const lx of [-0.11, 0, 0.11]) {
    const leg = new THREE.Mesh(regLegGeo, legMat);
    leg.position.set(-0.52 + lx, -1.94, FRONT + 0.015);
    pivot.add(leg);
  }

  /* ---- passives ---- */
  const passiveTan = new THREE.MeshStandardMaterial({ color: 0xc7ab76, roughness: 0.55, metalness: 0.2 });
  const passiveDark = new THREE.MeshStandardMaterial({ color: 0x1a2124, roughness: 0.5, metalness: 0.3 });
  const passives = [
    [-0.4, 0.35, 0.18, 0.075, 0], [0.28, 0.33, 0.18, 0.075, 1], [0.74, 0.26, 0.075, 0.16, 0],
    [-0.82, -0.15, 0.075, 0.16, 1], [0.84, -0.25, 0.075, 0.16, 0], [-0.1, -0.45, 0.18, 0.075, 1],
    [0.35, -0.75, 0.18, 0.075, 0], [-0.84, -0.75, 0.075, 0.16, 1], [-0.2, -1.12, 0.18, 0.075, 1],
    [0.16, -1.28, 0.075, 0.16, 0], [-0.86, -1.25, 0.18, 0.075, 1], [0.2, -2.08, 0.075, 0.14, 1],
    [-0.16, -2.2, 0.14, 0.07, 0],
  ];
  for (const [px, py, pw, ph, kind] of passives) {
    const m = new THREE.Mesh(new THREE.BoxGeometry(pw, ph, 0.036), kind ? passiveDark : passiveTan);
    m.position.set(px, py, FRONT + 0.019);
    m.castShadow = true;
    pivot.add(m);
  }

  /* ---- onboard LED (GPIO2) ---- */
  const ledMat = new THREE.MeshStandardMaterial({
    color: 0x213338,
    emissive: 0x54f0c2,
    emissiveIntensity: 0.04,
    roughness: 0.3,
    metalness: 0.2,
  });
  const onboardLed = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.085, 0.055), ledMat);
  onboardLed.position.set(0.86, -1.18, FRONT + 0.03);
  pivot.add(onboardLed);
  const glowTex = glowTexture(THREE);
  const ledGlowMat = new THREE.SpriteMaterial({
    map: glowTex,
    color: 0x54f0c2,
    transparent: true,
    opacity: 0,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    toneMapped: false,
  });
  const ledGlow = new THREE.Sprite(ledGlowMat);
  ledGlow.position.set(0.86, -1.18, FRONT + 0.14);
  ledGlow.scale.set(0.66, 0.66, 1);
  pivot.add(ledGlow);

  /* ---- pins ---- */
  const postGeo = new THREE.BoxGeometry(0.064, 0.064, 0.34);
  const ringGeo = new THREE.CylinderGeometry(0.074, 0.074, 0.03, 20);
  ringGeo.rotateX(Math.PI / 2);
  const torusGeo = new THREE.TorusGeometry(0.118, 0.016, 8, 32);
  const pickGeo = new THREE.CylinderGeometry(0.17, 0.17, 0.48, 10);
  pickGeo.rotateX(Math.PI / 2);
  const pickMatVisible = new THREE.MeshBasicMaterial({ visible: false });
  const visuals = new Map();
  const pickMeshes = [];

  for (const meta of PINOUT) {
    const side = meta.side === 'left' ? -1 : 1;
    const x = side * 1.36;
    const y = 2.52 - meta.slot * 0.36;
    const group = new THREE.Group();
    group.position.set(x, y, 0);
    group.userData.key = meta.key;

    const post = new THREE.Mesh(postGeo, goldMat);
    post.position.z = HEADER_FRONT + 0.17;
    post.castShadow = true;
    group.add(post);

    const ringMat = new THREE.MeshStandardMaterial({
      color: 0x3a4d52,
      emissive: 0x0d1719,
      emissiveIntensity: 0.35,
      roughness: 0.4,
      metalness: 0.2,
    });
    const ringMesh = new THREE.Mesh(ringGeo, ringMat);
    ringMesh.position.z = HEADER_FRONT + 0.016;
    group.add(ringMesh);

    const torusMat = new THREE.MeshBasicMaterial({
      color: 0x54f0c2,
      transparent: true,
      opacity: 0.95,
      depthWrite: false,
      toneMapped: false,
    });
    const torus = new THREE.Mesh(torusGeo, torusMat);
    torus.position.z = HEADER_FRONT + 0.05;
    torus.visible = false;
    group.add(torus);

    const spriteMat = new THREE.SpriteMaterial({
      map: glowTex,
      color: 0x54f0c2,
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      toneMapped: false,
    });
    const sprite = new THREE.Sprite(spriteMat);
    sprite.position.z = HEADER_FRONT + 0.1;
    sprite.scale.set(0.62, 0.62, 1);
    group.add(sprite);

    const pick = new THREE.Mesh(pickGeo, pickMatVisible);
    pick.position.z = HEADER_FRONT + 0.18;
    pick.userData.key = meta.key;
    group.add(pick);
    pickMeshes.push(pick);

    pivot.add(group);
    visuals.set(meta.key, { meta, group, ringMat, torus, torusMat, spriteMat });
  }

  /* ---- camera orbit state ---- */
  const HOME = { rotX: 0.05, rotY: -0.42, zoom: 1 };
  const rot = { x: HOME.rotX, y: HOME.rotY };
  const targetRot = { x: HOME.rotX, y: HOME.rotY };
  let zoom = HOME.zoom;
  let targetZoom = HOME.zoom;
  let active = false;
  let raf = 0;
  let lastT = 0;
  let lastState = null;
  let hoverKey = null;
  let selectedKey = null;
  let selectedTorus = null;

  /* ---- state -> visuals ---- */
  const POWER_RING = { en: 0xb79cff, gnd: 0x7f9297, vin: 0xffb65c, vcc: 0xff6b78 };

  function updatePinVisual(key, pin, selected) {
    const v = visuals.get(key);
    if (!v || !pin) return;
    const st = pinState(pin);
    let ringColor = 0x3a4d52;
    let ringEmissive = 0x0d1719;
    let ringIntensity = 0.35;
    let glowColor = 0x54f0c2;
    let glowOpacity = 0;
    let torusColor = 0xcfe6e0;

    if (st.kind === 'high' || st.kind === 'input-high') {
      ringColor = 0x7ff5d6;
      ringEmissive = 0x54f0c2;
      ringIntensity = 2.4;
      glowColor = 0x54f0c2;
      glowOpacity = 0.58;
      torusColor = 0x8fffe2;
    } else if (st.kind === 'low' || st.kind === 'input-low') {
      ringColor = 0x70898e;
      ringEmissive = 0x22343a;
      ringIntensity = 0.5;
      torusColor = 0xbdd6d2;
    } else if (st.kind === 'pwm') {
      const duty = pin.pwm.dutyPercent / 100;
      ringColor = 0xffc87e;
      ringEmissive = 0xffb65c;
      ringIntensity = 0.45 + 2.6 * duty;
      glowColor = 0xffb65c;
      glowOpacity = 0.08 + 0.68 * duty;
      torusColor = 0xffcf8a;
    } else if (st.kind === 'power') {
      ringColor = POWER_RING[pin.powerType] || 0x7f9297;
      ringEmissive = ringColor;
      ringIntensity = 0.45;
    }
    v.ringMat.color.setHex(ringColor);
    v.ringMat.emissive.setHex(ringEmissive);
    v.ringMat.emissiveIntensity = ringIntensity;
    v.spriteMat.color.setHex(glowColor);
    v.spriteMat.opacity = glowOpacity;

    const hovered = key === hoverKey;
    v.torus.visible = selected || hovered;
    v.torusMat.color.setHex(selected ? torusColor : 0xe8fff8);
    v.torusMat.opacity = selected ? 0.95 : 0.5;
    if (selected) selectedTorus = v.torus;
    else if (selectedTorus === v.torus) selectedTorus = null;
  }

  function update(state) {
    lastState = state;
    selectedKey = state.selectedKey;
    let newSelectedTorus = null;
    for (const meta of PINOUT) {
      const isSel = meta.key === selectedKey;
      if (isSel) newSelectedTorus = visuals.get(meta.key)?.torus || null;
      updatePinVisual(meta.key, state.pins[meta.key], isSel);
    }
    selectedTorus = newSelectedTorus;

    const ledPin = state.pins.gpio2;
    const ledState = ledPin ? pinState(ledPin) : null;
    if (ledState && ledState.kind === 'high') {
      ledMat.color.setHex(0x8ff8dc);
      ledMat.emissive.setHex(0x54f0c2);
      ledMat.emissiveIntensity = 2.8;
      ledGlowMat.color.setHex(0x54f0c2);
      ledGlowMat.opacity = 0.6;
    } else if (ledState && ledState.kind === 'pwm') {
      const duty = ledPin.pwm.dutyPercent / 100;
      ledMat.color.setHex(0xffc87e);
      ledMat.emissive.setHex(0xffb65c);
      ledMat.emissiveIntensity = 0.3 + 2.4 * duty;
      ledGlowMat.color.setHex(0xffb65c);
      ledGlowMat.opacity = 0.05 + 0.6 * duty;
    } else {
      ledMat.color.setHex(0x213338);
      ledMat.emissive.setHex(0x54f0c2);
      ledMat.emissiveIntensity = 0.04;
      ledGlowMat.opacity = 0;
    }
    if (hoverKey && !tooltip.hidden) renderTooltip(hoverKey);
  }

  /* ---- tooltip ---- */
  function tooltipHtml(key) {
    const meta = PIN_BY_KEY[key];
    const pin = lastState?.pins[key];
    if (!meta || !pin) return '';
    const st = pinState(pin);
    const glyph = pin.gpio != null ? (pin.kind === 'input' ? 'IN' : 'IO') : 'PWR';
    const sub = pin.gpio != null ? `GPIO${pin.gpio} · ${st.label}` : `${meta.sub || ''} · ${st.label}`;
    return `<span class="tt-tag">${glyph}</span><span class="tt-body"><strong>${meta.label}</strong><small>${sub}</small></span>`;
  }

  function renderTooltip(key) {
    tooltip.innerHTML = tooltipHtml(key);
  }

  function showTooltip(key, clientX, clientY) {
    renderTooltip(key);
    tooltip.hidden = false;
    const rect = host.getBoundingClientRect();
    let tx = clientX - rect.left + 16;
    let ty = clientY - rect.top - 12;
    const tipW = tooltip.offsetWidth || 150;
    const tipH = tooltip.offsetHeight || 44;
    if (tx + tipW > rect.width - 8) tx = clientX - rect.left - tipW - 16;
    if (ty - tipH < 8) ty = clientY - rect.top + tipH + 16;
    tooltip.style.transform = `translate(${Math.round(tx)}px, ${Math.round(ty)}px) translateY(-100%)`;
  }

  function hideTooltip() {
    tooltip.hidden = true;
  }

  /* ---- raycasting ---- */
  const raycaster = new THREE.Raycaster();
  const ndc = new THREE.Vector2();

  function pickAt(clientX, clientY) {
    const rect = canvas.getBoundingClientRect();
    if (!rect.width || !rect.height) return null;
    ndc.x = ((clientX - rect.left) / rect.width) * 2 - 1;
    ndc.y = -((clientY - rect.top) / rect.height) * 2 + 1;
    scene.updateMatrixWorld();
    camera.updateMatrixWorld();
    raycaster.setFromCamera(ndc, camera);
    const hits = raycaster.intersectObjects(pickMeshes, false);
    return hits.length ? hits[0].object.userData.key : null;
  }

  /* ---- pointer interaction ---- */
  let pointerDown = false;
  let dragging = false;
  let downX = 0;
  let downY = 0;
  let lastX = 0;
  let lastY = 0;
  let activePointer = null;

  function setHover(key) {
    if (key === hoverKey) return;
    hoverKey = key;
    canvas.style.cursor = key ? 'pointer' : 'grab';
    if (lastState) update(lastState);
  }

  canvas.addEventListener('pointerdown', (event) => {
    if (event.pointerType === 'mouse' && event.button !== 0) return;
    pointerDown = true;
    dragging = false;
    activePointer = event.pointerId;
    downX = lastX = event.clientX;
    downY = lastY = event.clientY;
    try { canvas.setPointerCapture(event.pointerId); } catch (e) { /* ignore */ }
    // Immediate selection makes pin picking reliable on slow devices / touch.
    const pressedKey = pickAt(event.clientX, event.clientY);
    if (pressedKey) onSelect(pressedKey);
    hideTooltip();
  });

  canvas.addEventListener('pointermove', (event) => {
    if (pointerDown && event.pointerId === activePointer) {
      const dx = event.clientX - lastX;
      const dy = event.clientY - lastY;
      lastX = event.clientX;
      lastY = event.clientY;
      if (!dragging && Math.hypot(event.clientX - downX, event.clientY - downY) > 5) {
        dragging = true;
        host.classList.add('is-dragging');
        setHover(null);
      }
      if (dragging) {
        targetRot.y = clamp(targetRot.y + dx * 0.0062, -1.35, 1.35);
        targetRot.x = clamp(targetRot.x + dy * 0.0052, -0.62, 0.62);
      }
      return;
    }
    if (event.pointerType === 'mouse') {
      const key = pickAt(event.clientX, event.clientY);
      setHover(key);
      if (key) showTooltip(key, event.clientX, event.clientY);
      else hideTooltip();
    }
  });

  const endPointer = (event) => {
    if (!pointerDown || event.pointerId !== activePointer) return;
    pointerDown = false;
    try { canvas.releasePointerCapture(event.pointerId); } catch (e) { /* ignore */ }
    host.classList.remove('is-dragging');
    if (!dragging && event.type === 'pointerup') {
      const key = pickAt(event.clientX, event.clientY);
      if (key) onSelect(key);
    }
    dragging = false;
    activePointer = null;
  };
  canvas.addEventListener('pointerup', endPointer);
  canvas.addEventListener('pointercancel', endPointer);

  canvas.addEventListener('pointerleave', () => {
    if (pointerDown) return;
    setHover(null);
    hideTooltip();
  });

  canvas.addEventListener('wheel', (event) => {
    event.preventDefault();
    targetZoom = clamp(targetZoom * Math.exp(-event.deltaY * 0.0012), 0.7, 1.5);
    setHover(null);
    hideTooltip();
  }, { passive: false });

  canvas.addEventListener('dblclick', (event) => {
    const key = pickAt(event.clientX, event.clientY);
    if (!key) return;
    const pin = lastState?.pins[key];
    if (pin && pin.gpio != null && pin.kind === 'gpio') onToggle(pin.gpio);
  });

  canvas.addEventListener('contextmenu', (event) => event.preventDefault());

  resetBtn.addEventListener('click', () => {
    targetRot.x = HOME.rotX;
    targetRot.y = HOME.rotY;
    targetZoom = HOME.zoom;
  });

  /* ---- resize & render loop ---- */
  function resize() {
    const w = host.clientWidth;
    const h = host.clientHeight;
    if (!w || !h) return;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.position.z = 13.2 * Math.max(1, 0.58 / camera.aspect);
    camera.updateProjectionMatrix();
  }

  const ro = new ResizeObserver(() => {
    if (active) resize();
  });
  ro.observe(host);

  function tick(now) {
    if (!active) return;
    raf = requestAnimationFrame(tick);
    const dt = Math.min(0.05, lastT ? (now - lastT) / 1000 : 0.016);
    lastT = now;
    const k = Math.min(1, dt * 10);
    rot.x += (targetRot.x - rot.x) * k;
    rot.y += (targetRot.y - rot.y) * k;
    zoom += (targetZoom - zoom) * k;
    pivot.rotation.set(rot.x, rot.y, 0);
    pivot.scale.setScalar(zoom);
    pivot.position.y = Math.sin(now * 0.0011) * 0.03;
    if (selectedTorus) {
      const pulse = 1 + Math.sin(now * 0.0045) * 0.07;
      selectedTorus.scale.set(pulse, pulse, 1);
    }
    ringMat.opacity = 0.26 + Math.sin(now * 0.0018) * 0.06;
    renderer.render(scene, camera);
  }

  function setActive(on) {
    if (active === !!on) return;
    active = !!on;
    host.classList.toggle('is-active', active);
    if (active) {
      resize();
      lastT = 0;
      if (!raf) raf = requestAnimationFrame(tick);
    } else if (raf) {
      cancelAnimationFrame(raf);
      raf = 0;
      hideTooltip();
      setHover(null);
    }
  }

  function dispose() {
    setActive(false);
    ro.disconnect();
    renderer.dispose();
  }

  return { setActive, update, dispose, resetView: () => resetBtn.click() };
}
