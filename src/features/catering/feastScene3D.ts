import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { BokehPass } from 'three/examples/jsm/postprocessing/BokehPass.js';
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';

export interface FeastMenuEntry {
  name: string;
  price?: number;
}

export interface FeastStageInfo {
  step: number;
  title: string;
  detail: string;
}

export const DEFAULT_FEAST_MENU: FeastMenuEntry[] = [
  { name: 'Chicken Dum Biryani', price: 220 },
  { name: 'Spicy Chicken Curry', price: 160 },
  { name: 'Double Ka Meetha', price: 85 },
  { name: 'Gulab Jamun', price: 75 },
  { name: 'Raita', price: 45 },
];

export const FEAST_STAGES: FeastStageInfo[] = [
  { step: 1, title: 'Procedural Instancing', detail: 'Saffron rice highlights, crispy fried onions & mint leaves via InstancedMesh' },
  { step: 2, title: 'Detailed 3D Modeling', detail: 'Brass biryani charger, copper curry handi, dessert bowl, raita & angled menu stand' },
  { step: 3, title: 'PBR Materials', detail: 'MeshPhysicalMaterial clearcoat oil/syrup sheen, warm rice sheen & hammered brass' },
  { step: 4, title: 'Normal + Alpha Maps', detail: 'Procedural canvas spice speckles, wood grain, meat ridges & crisp menu typography' },
  { step: 5, title: 'Shadows + Ambient Occlusion', detail: 'PCF soft directional shadows & crevice darkening under every bowl and mound' },
  { step: 6, title: 'Image-Based Lighting', detail: 'Warm studio RoomEnvironment PMREM reflections across metal and wet gravy' },
  { step: 7, title: 'Steam Shader', detail: 'Custom animated GLSL steam plumes rising gently from hot biryani and curry' },
  { step: 8, title: 'Tabletop & Oil Reflections', detail: 'Lacquered dark walnut reflections & glossy shimmering oil meniscus on curry' },
  { step: 9, title: 'Emissive Materials', detail: 'Overhead brass pendant lamp with warm glowing bulb & rim highlights' },
  { step: 10, title: 'Bloom + Volumetric Light', detail: 'EffectComposer UnrealBloomPass & additive volumetric light cone over the feast' },
  { step: 11, title: 'Depth of Field & Camera', detail: 'Slow cinematic orbit drift with gentle BokehPass background blur' },
  { step: 12, title: 'Film Grading + Lens', detail: 'ACESFilmicToneMapping, warm golden editorial grading & optical lens vignette' },
];

function mulberry32(seed: number) {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function makeWoodTextures(): { color: THREE.CanvasTexture; bump: THREE.CanvasTexture; rough: THREE.CanvasTexture } {
  const size = 1024;
  const cColor = document.createElement('canvas');
  cColor.width = cColor.height = size;
  const ctx = cColor.getContext('2d')!;

  const cBump = document.createElement('canvas');
  cBump.width = cBump.height = size;
  const bCtx = cBump.getContext('2d')!;

  const cRough = document.createElement('canvas');
  cRough.width = cRough.height = size;
  const rCtx = cRough.getContext('2d')!;

  const rng = mulberry32(41);
  ctx.fillStyle = '#241812';
  ctx.fillRect(0, 0, size, size);
  bCtx.fillStyle = '#808080';
  bCtx.fillRect(0, 0, size, size);
  rCtx.fillStyle = '#8c8c8c';
  rCtx.fillRect(0, 0, size, size);

  const planks = 6;
  const ph = size / planks;
  for (let p = 0; p < planks; p++) {
    const y0 = p * ph;
    const tone = Math.floor(rng() * 16 - 8);
    ctx.fillStyle = `rgb(${38 + tone}, ${24 + Math.floor(tone * 0.6)}, ${16 + Math.floor(tone * 0.4)})`;
    ctx.fillRect(0, y0, size, ph);

    for (let i = 0; i < 160; i++) {
      const yy = y0 + rng() * ph;
      const alpha = 0.05 + rng() * 0.14;
      const dark = rng() > 0.45;
      ctx.strokeStyle = dark ? `rgba(12,7,4,${alpha})` : `rgba(88,58,36,${alpha})`;
      ctx.lineWidth = 0.8 + rng() * 2.2;
      ctx.beginPath();
      ctx.moveTo(0, yy);
      for (let x = 0; x <= size; x += 64) {
        ctx.lineTo(x, yy + Math.sin(x * 0.008 + i) * 3.5 + (rng() - 0.5) * 1.4);
      }
      ctx.stroke();

      bCtx.strokeStyle = dark ? 'rgba(40,40,40,0.35)' : 'rgba(180,180,180,0.22)';
      bCtx.lineWidth = 1.2;
      bCtx.stroke();

      rCtx.strokeStyle = dark ? 'rgba(110,110,110,0.35)' : 'rgba(65,65,65,0.25)';
      rCtx.lineWidth = 1.4;
      rCtx.stroke();
    }

    ctx.fillStyle = 'rgba(8,5,3,0.85)';
    ctx.fillRect(0, y0, size, 3);
    bCtx.fillStyle = '#141414';
    bCtx.fillRect(0, y0, size, 4);
    rCtx.fillStyle = '#dadada';
    rCtx.fillRect(0, y0, size, 4);
  }

  const color = new THREE.CanvasTexture(cColor);
  color.colorSpace = THREE.SRGBColorSpace;
  const bump = new THREE.CanvasTexture(cBump);
  const rough = new THREE.CanvasTexture(cRough);
  for (const t of [color, bump, rough]) {
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(2, 2);
  }
  return { color, bump, rough };
}

function makeHammeredBrassBump(): THREE.CanvasTexture {
  const size = 512;
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#808080';
  ctx.fillRect(0, 0, size, size);
  const rng = mulberry32(77);
  for (let i = 0; i < 650; i++) {
    const x = rng() * size;
    const y = rng() * size;
    const r = 6 + rng() * 14;
    const grad = ctx.createRadialGradient(x, y, 0, x, y, r);
    grad.addColorStop(0, 'rgba(30,30,30,0.55)');
    grad.addColorStop(0.75, 'rgba(180,180,180,0.28)');
    grad.addColorStop(1, 'rgba(128,128,128,0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(3, 1.5);
  return tex;
}

function makeCurryTextures(): { color: THREE.CanvasTexture; bump: THREE.CanvasTexture } {
  const size = 512;
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const ctx = c.getContext('2d')!;

  const b = document.createElement('canvas');
  b.width = b.height = size;
  const bCtx = b.getContext('2d')!;

  const grad = ctx.createRadialGradient(size / 2, size / 2, 18, size / 2, size / 2, size * 0.5);
  grad.addColorStop(0, '#9c2c12');
  grad.addColorStop(0.55, '#7e200b');
  grad.addColorStop(1, '#4c1106');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  bCtx.fillStyle = '#7c7c7c';
  bCtx.fillRect(0, 0, size, size);

  const rng = mulberry32(101);
  for (let i = 0; i < 42; i++) {
    const x = size * (0.12 + rng() * 0.76);
    const y = size * (0.12 + rng() * 0.76);
    const r = 14 + rng() * 44;
    const og = ctx.createRadialGradient(x, y, 1, x, y, r);
    og.addColorStop(0, 'rgba(205, 68, 16, 0.35)');
    og.addColorStop(1, 'rgba(120, 28, 8, 0)');
    ctx.fillStyle = og;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();

    const bg = bCtx.createRadialGradient(x, y, 1, x, y, r);
    bg.addColorStop(0, 'rgba(220,220,220,0.45)');
    bg.addColorStop(1, 'rgba(128,128,128,0)');
    bCtx.fillStyle = bg;
    bCtx.beginPath();
    bCtx.arc(x, y, r, 0, Math.PI * 2);
    bCtx.fill();
  }

  for (let i = 0; i < 550; i++) {
    const x = rng() * size;
    const y = rng() * size;
    const r = 0.8 + rng() * 2.4;
    const pick = rng();
    ctx.fillStyle =
      pick < 0.35 ? '#d9480f' : pick < 0.68 ? '#3d1508' : pick < 0.86 ? '#f59f00' : '#2b6a2c';
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }

  const color = new THREE.CanvasTexture(c);
  color.colorSpace = THREE.SRGBColorSpace;
  const bump = new THREE.CanvasTexture(b);
  return { color, bump };
}

function makeRaitaTexture(): THREE.CanvasTexture {
  const size = 512;
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const ctx = c.getContext('2d')!;
  const grad = ctx.createRadialGradient(size / 2, size / 2, 16, size / 2, size / 2, size * 0.5);
  grad.addColorStop(0, '#fcfaf4');
  grad.addColorStop(0.75, '#f2eee2');
  grad.addColorStop(1, '#e1dacb');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  const rng = mulberry32(202);
  for (let i = 0; i < 160; i++) {
    const a = rng() * Math.PI * 2;
    const rad = Math.sqrt(rng()) * size * 0.43;
    const x = size / 2 + Math.cos(a) * rad;
    const y = size / 2 + Math.sin(a) * rad;
    const p = rng();
    ctx.fillStyle = p < 0.3 ? '#4c2c16' : p < 0.6 ? '#2f6d2c' : '#d2a24a';
    ctx.beginPath();
    ctx.ellipse(x, y, p < 0.6 ? 2.5 : 5, p < 0.6 ? 1.4 : 4, rng() * Math.PI, 0, Math.PI * 2);
    ctx.fill();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makeLeafAlphaTexture(): THREE.CanvasTexture {
  const size = 128;
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#000000';
  ctx.fillRect(0, 0, size, size);
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.moveTo(size * 0.5, size * 0.06);
  ctx.bezierCurveTo(size * 0.92, size * 0.28, size * 0.92, size * 0.78, size * 0.5, size * 0.94);
  ctx.bezierCurveTo(size * 0.08, size * 0.78, size * 0.08, size * 0.28, size * 0.5, size * 0.06);
  ctx.fill();
  return new THREE.CanvasTexture(c);
}

function makeContactAoTexture(): THREE.CanvasTexture {
  const size = 256;
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const ctx = c.getContext('2d')!;
  const grad = ctx.createRadialGradient(size / 2, size / 2, 12, size / 2, size / 2, size * 0.49);
  grad.addColorStop(0, 'rgba(0,0,0,0.72)');
  grad.addColorStop(0.58, 'rgba(0,0,0,0.36)');
  grad.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);
  return new THREE.CanvasTexture(c);
}

function makeMenuCardTexture(
  menuItems: FeastMenuEntry[],
  guestCount: number,
  currencySymbol: string
): THREE.CanvasTexture {
  const w = 1024;
  const h = 1320;
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d')!;

  const bg = ctx.createLinearGradient(0, 0, 0, h);
  bg.addColorStop(0, '#fcfaf4');
  bg.addColorStop(1, '#f1eadb');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, w, h);

  ctx.strokeStyle = '#9a7b3e';
  ctx.lineWidth = 6;
  ctx.strokeRect(36, 36, w - 72, h - 72);
  ctx.strokeStyle = 'rgba(154,123,62,0.45)';
  ctx.lineWidth = 2;
  ctx.strokeRect(52, 52, w - 104, h - 104);

  ctx.textAlign = 'center';
  ctx.fillStyle = '#9a7b3e';
  ctx.font = '600 28px Georgia, serif';
  ctx.fillText('SIGNATURE BANQUET', w / 2, 145);

  ctx.fillStyle = '#181512';
  ctx.font = 'bold 68px Georgia, serif';
  ctx.fillText('MOIN EVENTS', w / 2, 232);

  ctx.strokeStyle = '#9a7b3e';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(w * 0.25, 272);
  ctx.lineTo(w * 0.75, 272);
  ctx.stroke();

  ctx.fillStyle = '#6c6356';
  ctx.font = 'italic 30px Georgia, serif';
  ctx.fillText(`Curated Menu · ${Math.max(1, guestCount)} Guests`, w / 2, 330);

  const list = menuItems.length > 0 ? menuItems.slice(0, 9) : DEFAULT_FEAST_MENU;
  const startY = 430;
  const rowStep = Math.min(108, Math.floor(690 / Math.max(1, list.length)));

  list.forEach((item, idx) => {
    const y = startY + idx * rowStep;
    ctx.fillStyle = '#1c1917';
    ctx.font = '600 40px Georgia, serif';
    ctx.textAlign = 'center';
    const label = item.name.length > 26 ? item.name.slice(0, 25) + '…' : item.name;
    ctx.fillText(label, w / 2, y);

    if (item.price && item.price > 0) {
      ctx.fillStyle = '#8c6e34';
      ctx.font = '500 28px Inter, Arial, sans-serif';
      ctx.fillText(`${currencySymbol}${Math.round(item.price)} / plate`, w / 2, y + 36);
    }

    if (idx < list.length - 1) {
      ctx.fillStyle = 'rgba(154,123,62,0.45)';
      ctx.beginPath();
      ctx.arc(w / 2, y + rowStep * 0.62, 4.5, 0, Math.PI * 2);
      ctx.fill();
    }
  });

  ctx.strokeStyle = 'rgba(154,123,62,0.5)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(w * 0.3, h - 135);
  ctx.lineTo(w * 0.7, h - 135);
  ctx.stroke();

  ctx.fillStyle = '#7c7163';
  ctx.font = '500 24px Inter, Arial, sans-serif';
  ctx.fillText('BESPOKE CATERING & HOSPITALITY', w / 2, h - 88);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

const STEAM_VERTEX_SHADER = `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const STEAM_FRAGMENT_SHADER = `
  uniform float uTime;
  uniform float uSeed;
  uniform float uOpacity;
  varying vec2 vUv;

  float hash(vec2 p) {
    return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
  }
  float noise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    vec2 u = f * f * (3.0 - 2.0 * f);
    return mix(
      mix(hash(i + vec2(0.0, 0.0)), hash(i + vec2(1.0, 0.0)), u.x),
      mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x),
      u.y
    );
  }
  float fbm(vec2 p) {
    float v = 0.0;
    float a = 0.5;
    for (int i = 0; i < 4; i++) {
      v += a * noise(p);
      p *= 2.05;
      a *= 0.5;
    }
    return v;
  }

  void main() {
    vec2 uv = vUv;
    float sway = sin(uv.y * 5.0 - uTime * 1.15 + uSeed) * 0.14 * uv.y;
    vec2 p = vec2((uv.x - 0.5 + sway) * 3.4, uv.y * 2.2 - uTime * 0.58 + uSeed);
    float n = fbm(p);
    float radial = smoothstep(0.52, 0.08, abs(uv.x - 0.5 + sway * 0.4));
    float vertical = smoothstep(0.0, 0.2, uv.y) * smoothstep(1.0, 0.18, uv.y);
    float alpha = clamp(n * 1.15 - 0.28, 0.0, 1.0) * radial * vertical * uOpacity;
    vec3 col = mix(vec3(0.95, 0.89, 0.80), vec3(1.0, 0.96, 0.90), uv.y);
    gl_FragColor = vec4(col, alpha);
  }
`;

const FILM_GRADE_SHADER = {
  uniforms: {
    tDiffuse: { value: null },
    uStrength: { value: 1.0 },
  },
  vertexShader: `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
  fragmentShader: `
    uniform sampler2D tDiffuse;
    uniform float uStrength;
    varying vec2 vUv;
    void main() {
      vec4 texel = texture2D(tDiffuse, vUv);
      vec3 col = texel.rgb;
      vec3 warm = col * vec3(1.045, 1.005, 0.945);
      warm = mix(warm, warm * warm * (3.0 - 2.0 * warm), 0.16);
      float dist = distance(vUv, vec2(0.5, 0.48));
      float vig = smoothstep(0.95, 0.34, dist);
      warm *= mix(0.68, 1.0, vig);
      gl_FragColor = vec4(mix(col, warm, uStrength), texel.a);
    }
  `,
};

export interface FeastSceneController {
  setStage: (stage: number) => void;
  updateMenu: (items: FeastMenuEntry[], guestCount: number, currencySymbol: string) => void;
  setCameraView: (preset: 'hero' | 'top') => void;
  dispose: () => void;
}

export function createFeastScene(
  container: HTMLElement,
  initialMenu: FeastMenuEntry[],
  guestCount: number,
  currencySymbol: string,
  initialStage = 12
): FeastSceneController {
  let width = Math.max(container.clientWidth, 320);
  let height = Math.max(container.clientHeight, 320);

  const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.setSize(width, height);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  container.innerHTML = '';
  container.appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  scene.background = new THREE.Color('#14100d');
  scene.fog = new THREE.FogExp2('#14100d', 0.042);

  const camera = new THREE.PerspectiveCamera(36, width / height, 0.1, 60);
  camera.position.set(0.4, 5.15, 7.8);

  const controls = new OrbitControls(camera, renderer.domElement);
  controls.enableDamping = true;
  controls.dampingFactor = 0.06;
  controls.target.set(0.15, 0.45, 0);
  controls.minDistance = 3.2;
  controls.maxDistance = 13.5;
  controls.maxPolarAngle = Math.PI * 0.47;

  let userInteracting = false;
  controls.addEventListener('start', () => {
    userInteracting = true;
  });
  controls.addEventListener('end', () => {
    userInteracting = false;
  });

  const pmrem = new THREE.PMREMGenerator(renderer);
  const envTex = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;

  const hemiLight = new THREE.HemisphereLight('#fff2dc', '#261a14', 0.72);
  scene.add(hemiLight);

  const keyLight = new THREE.DirectionalLight('#ffdca8', 2.45);
  keyLight.position.set(4.2, 8.6, 5.2);
  keyLight.castShadow = true;
  keyLight.shadow.mapSize.set(2048, 2048);
  keyLight.shadow.camera.near = 2;
  keyLight.shadow.camera.far = 22;
  const sc = 7;
  keyLight.shadow.camera.left = -sc;
  keyLight.shadow.camera.right = sc;
  keyLight.shadow.camera.top = sc;
  keyLight.shadow.camera.bottom = -sc;
  keyLight.shadow.bias = -0.0004;
  keyLight.shadow.normalBias = 0.025;
  scene.add(keyLight);

  const rimLight = new THREE.DirectionalLight('#ffe4ba', 1.15);
  rimLight.position.set(-5.5, 4.5, -5.2);
  scene.add(rimLight);

  const pendantPoint = new THREE.PointLight('#ffcc80', 16, 15, 1.5);
  pendantPoint.position.set(0, 4.2, 0.2);
  scene.add(pendantPoint);

  const woodTex = makeWoodTextures();
  const brassBump = makeHammeredBrassBump();
  const curryTex = makeCurryTextures();
  const raitaTex = makeRaitaTexture();
  const leafAlpha = makeLeafAlphaTexture();
  const aoTex = makeContactAoTexture();
  let menuCardTex = makeMenuCardTexture(initialMenu, guestCount, currencySymbol);

  // Real studio food photography projected onto sculpted 3D food surfaces for authentic realism
  const photoLoader = new THREE.TextureLoader();
  const loadDishTex = (url: string) => {
    const tex = photoLoader.load(url);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = 8;
    return tex;
  };
  const biryaniPhoto = loadDishTex('/images/dishes/chicken-biryani.jpg');
  const curryPhoto = loadDishTex('/images/dishes/chicken-curry.jpg');
  const halwaPhoto = loadDishTex('/images/dishes/bread-halwa.jpg');

  const tableMat = new THREE.MeshPhysicalMaterial({ color: '#2b1c14', roughness: 0.78, metalness: 0.0 });
  const brassMat = new THREE.MeshPhysicalMaterial({ color: '#c8a35a', roughness: 0.28, metalness: 0.9 });
  const copperMat = new THREE.MeshPhysicalMaterial({ color: '#a85f36', roughness: 0.26, metalness: 0.88 });
  const ceramicMat = new THREE.MeshPhysicalMaterial({ color: '#f3eee4', roughness: 0.35, metalness: 0.0 });
  const riceBaseMat = new THREE.MeshPhysicalMaterial({ color: '#e6b86a', roughness: 0.58, metalness: 0.0 });
  const grainMat = new THREE.MeshPhysicalMaterial({ color: '#ffffff', roughness: 0.45, metalness: 0.0 });
  const onionMat = new THREE.MeshPhysicalMaterial({ color: '#56260b', roughness: 0.42, metalness: 0.0 });
  const mintMat = new THREE.MeshPhysicalMaterial({
    color: '#2e6b2d',
    roughness: 0.55,
    side: THREE.DoubleSide,
    alphaTest: 0.35,
  });
  const curryMat = new THREE.MeshPhysicalMaterial({ color: '#9c2d12', roughness: 0.28, metalness: 0.0 });
  const oilSheenMat = new THREE.MeshPhysicalMaterial({
    color: '#c84b14',
    roughness: 0.06,
    metalness: 0.12,
    clearcoat: 1.0,
    clearcoatRoughness: 0.04,
    transparent: true,
    opacity: 0.26,
  });
  const raitaMat = new THREE.MeshPhysicalMaterial({ color: '#f3efe4', roughness: 0.38, metalness: 0.0 });
  const syrupMat = new THREE.MeshPhysicalMaterial({
    color: '#9e531d',
    roughness: 0.1,
    metalness: 0.05,
    transparent: true,
    opacity: 0.92,
  });
  const jamunMat = new THREE.MeshPhysicalMaterial({ color: '#5c260e', roughness: 0.24, metalness: 0.0 });
  const meethaMat = new THREE.MeshPhysicalMaterial({ color: '#b76a24', roughness: 0.45, metalness: 0.0 });
  const meatMat = new THREE.MeshPhysicalMaterial({ color: '#6e1d0b', roughness: 0.32, metalness: 0.0 });
  const menuPaperMat = new THREE.MeshStandardMaterial({ color: '#f5efe2', roughness: 0.85, metalness: 0.0 });
  const bulbMat = new THREE.MeshStandardMaterial({
    color: '#fff3d6',
    emissive: new THREE.Color('#ffbd59'),
    emissiveIntensity: 0,
  });

  const tableMesh = new THREE.Mesh(new THREE.CylinderGeometry(8.2, 8.2, 0.45, 72), tableMat);
  tableMesh.position.y = -0.225;
  tableMesh.receiveShadow = true;
  scene.add(tableMesh);

  const inlayGeo = new THREE.TorusGeometry(4.4, 0.018, 12, 120);
  inlayGeo.rotateX(Math.PI / 2);
  const inlayMesh = new THREE.Mesh(inlayGeo, brassMat);
  inlayMesh.position.y = 0.005;
  scene.add(inlayMesh);

  const aoGroup = new THREE.Group();
  const addAo = (x: number, z: number, radius: number, opacity = 0.65) => {
    const m = new THREE.Mesh(
      new THREE.PlaneGeometry(radius * 2, radius * 2),
      new THREE.MeshBasicMaterial({ map: aoTex, transparent: true, opacity, depthWrite: false })
    );
    m.rotation.x = -Math.PI / 2;
    m.position.set(x, 0.008, z);
    aoGroup.add(m);
  };
  scene.add(aoGroup);

  const detailVesselsGroup = new THREE.Group();
  scene.add(detailVesselsGroup);

  const biryaniGroup = new THREE.Group();
  biryaniGroup.position.set(0, 0, 0.2);
  scene.add(biryaniGroup);

  const chargerPts = [
    new THREE.Vector2(0, 0),
    new THREE.Vector2(1.45, 0),
    new THREE.Vector2(1.75, 0.09),
    new THREE.Vector2(2.05, 0.22),
    new THREE.Vector2(2.1, 0.27),
    new THREE.Vector2(1.98, 0.28),
    new THREE.Vector2(1.58, 0.14),
    new THREE.Vector2(1.38, 0.11),
    new THREE.Vector2(0, 0.11),
  ];
  const charger = new THREE.Mesh(new THREE.LatheGeometry(chargerPts, 64), brassMat);
  charger.castShadow = true;
  charger.receiveShadow = true;
  charger.position.copy(biryaniGroup.position);
  detailVesselsGroup.add(charger);

  const ceramicWell = new THREE.Mesh(new THREE.CylinderGeometry(1.52, 1.38, 0.05, 64), ceramicMat);
  ceramicWell.position.set(0, 0.115, 0.2);
  ceramicWell.receiveShadow = true;
  detailVesselsGroup.add(ceramicWell);

  const moundGeo = new THREE.SphereGeometry(1.36, 48, 28, 0, Math.PI * 2, 0, Math.PI * 0.52);
  moundGeo.scale(1, 0.52, 1);
  // Apply crisp top-down planar UVs so the real biryani photo wraps without polar pinching
  {
    const mPos = moundGeo.attributes.position;
    const mUv = new Float32Array(mPos.count * 2);
    for (let i = 0; i < mPos.count; i++) {
      mUv[i * 2] = Math.min(0.99, Math.max(0.01, mPos.getX(i) / 2.72 + 0.5));
      mUv[i * 2 + 1] = Math.min(0.99, Math.max(0.01, mPos.getZ(i) / 2.72 + 0.5));
    }
    moundGeo.setAttribute('uv', new THREE.BufferAttribute(mUv, 2));
  }
  const moundMesh = new THREE.Mesh(moundGeo, riceBaseMat);
  moundMesh.position.set(0, 0.12, 0);
  moundMesh.castShadow = true;
  moundMesh.receiveShadow = true;
  biryaniGroup.add(moundMesh);
  addAo(0, 0.2, 2.38, 0.72);

  // Stage 1: Delicate saffron-gold instanced highlights, caramelized onions & mint leaves
  // (No harsh white sprinkles — blends naturally into the real biryani photography!)
  const rng = mulberry32(2026);
  const grainGeo = new THREE.CapsuleGeometry(0.013, 0.068, 3, 6);
  grainGeo.rotateZ(Math.PI / 2);
  const GRAIN_COUNT = 240;
  const riceInst = new THREE.InstancedMesh(grainGeo, grainMat, GRAIN_COUNT);
  riceInst.castShadow = true;
  riceInst.receiveShadow = true;
  const dummy = new THREE.Object3D();
  const cTmp = new THREE.Color();
  const ricePalette = ['#e5b14c', '#d9982c', '#c87c1c', '#f0cf7d'];

  for (let i = 0; i < GRAIN_COUNT; i++) {
    const r = Math.sqrt(rng()) * 1.18;
    const theta = rng() * Math.PI * 2;
    const x = Math.cos(theta) * r;
    const z = Math.sin(theta) * r;
    const normR = Math.min(1, r / 1.36);
    const domeY = Math.sqrt(Math.max(0, 1 - normR * normR)) * 0.7 + 0.12;
    dummy.position.set(x, domeY + (rng() - 0.5) * 0.02, z);
    dummy.rotation.set((rng() - 0.5) * 0.65, rng() * Math.PI * 2, (rng() - 0.5) * 0.65);
    const s = 0.75 + rng() * 0.35;
    dummy.scale.set(s, s, s);
    dummy.updateMatrix();
    riceInst.setMatrixAt(i, dummy.matrix);
    cTmp.set(ricePalette[Math.floor(rng() * ricePalette.length)]);
    riceInst.setColorAt(i, cTmp);
  }
  riceInst.instanceMatrix.needsUpdate = true;
  if (riceInst.instanceColor) riceInst.instanceColor.needsUpdate = true;
  biryaniGroup.add(riceInst);

  const onionGeo = new THREE.TorusGeometry(0.055, 0.011, 5, 10, Math.PI * 1.15);
  const ONION_COUNT = 220;
  const onionInst = new THREE.InstancedMesh(onionGeo, onionMat, ONION_COUNT);
  for (let i = 0; i < ONION_COUNT; i++) {
    const r = Math.sqrt(rng()) * 1.14;
    const th = rng() * Math.PI * 2;
    const x = Math.cos(th) * r;
    const z = Math.sin(th) * r;
    const normR = Math.min(1, r / 1.36);
    const domeY = Math.sqrt(Math.max(0, 1 - normR * normR)) * 0.78 + 0.145;
    dummy.position.set(x, domeY + rng() * 0.03, z);
    dummy.rotation.set(rng() * Math.PI, rng() * Math.PI * 2, rng() * Math.PI);
    const s = 0.7 + rng() * 0.75;
    dummy.scale.set(s, s * 0.85, s);
    dummy.updateMatrix();
    onionInst.setMatrixAt(i, dummy.matrix);
    cTmp.set(rng() > 0.4 ? '#5e290e' : '#854217');
    onionInst.setColorAt(i, cTmp);
  }
  onionInst.instanceMatrix.needsUpdate = true;
  if (onionInst.instanceColor) onionInst.instanceColor.needsUpdate = true;
  biryaniGroup.add(onionInst);

  const leafGeo = new THREE.PlaneGeometry(0.14, 0.18, 2, 2);
  leafGeo.rotateX(-Math.PI / 2);
  const LEAF_COUNT = 95;
  const leafInst = new THREE.InstancedMesh(leafGeo, mintMat, LEAF_COUNT);
  for (let i = 0; i < LEAF_COUNT; i++) {
    const r = Math.sqrt(rng()) * 1.1;
    const th = rng() * Math.PI * 2;
    const x = Math.cos(th) * r;
    const z = Math.sin(th) * r;
    const normR = Math.min(1, r / 1.36);
    const domeY = Math.sqrt(Math.max(0, 1 - normR * normR)) * 0.79 + 0.16;
    dummy.position.set(x, domeY + rng() * 0.025, z);
    dummy.rotation.set((rng() - 0.5) * 0.65, rng() * Math.PI * 2, (rng() - 0.5) * 0.65);
    const s = 0.7 + rng() * 0.65;
    dummy.scale.set(s, s, s);
    dummy.updateMatrix();
    leafInst.setMatrixAt(i, dummy.matrix);
    cTmp.set(rng() > 0.35 ? '#2f722d' : '#43893b');
    leafInst.setColorAt(i, cTmp);
  }
  leafInst.instanceMatrix.needsUpdate = true;
  if (leafInst.instanceColor) leafInst.instanceColor.needsUpdate = true;
  biryaniGroup.add(leafInst);

  const makeBowlLathe = (rTop: number, rBase: number, heightVal: number) => {
    const pts = [
      new THREE.Vector2(0, 0),
      new THREE.Vector2(rBase, 0),
      new THREE.Vector2(rTop * 0.94, heightVal * 0.42),
      new THREE.Vector2(rTop, heightVal),
      new THREE.Vector2(rTop * 0.92, heightVal),
      new THREE.Vector2(rTop * 0.86, heightVal * 0.45),
      new THREE.Vector2(rBase * 0.85, 0.07),
      new THREE.Vector2(0, 0.07),
    ];
    return new THREE.LatheGeometry(pts, 56);
  };

  // Chicken Curry Handi
  const curryGroup = new THREE.Group();
  curryGroup.position.set(-2.55, 0, -0.35);
  detailVesselsGroup.add(curryGroup);
  const curryBowl = new THREE.Mesh(makeBowlLathe(0.95, 0.62, 0.68), copperMat);
  curryBowl.castShadow = true;
  curryBowl.receiveShadow = true;
  curryGroup.add(curryBowl);
  const curryRim = new THREE.Mesh(new THREE.TorusGeometry(0.91, 0.032, 12, 56), brassMat);
  curryRim.rotation.x = Math.PI / 2;
  curryRim.position.y = 0.68;
  curryGroup.add(curryRim);
  const currySurface = new THREE.Mesh(new THREE.CircleGeometry(0.84, 48), curryMat);
  currySurface.rotation.x = -Math.PI / 2;
  currySurface.position.y = 0.56;
  currySurface.receiveShadow = true;
  curryGroup.add(currySurface);
  const oilSheen = new THREE.Mesh(new THREE.CircleGeometry(0.81, 48), oilSheenMat);
  oilSheen.rotation.x = -Math.PI / 2;
  oilSheen.position.y = 0.568;
  curryGroup.add(oilSheen);

  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2 + 0.3;
    const rad = i === 0 ? 0.08 : 0.34 + (i % 2) * 0.14;
    const chunk = new THREE.Mesh(new THREE.DodecahedronGeometry(0.15 + (i % 3) * 0.025, 1), meatMat);
    chunk.scale.set(1.25, 0.65, 1.0);
    chunk.position.set(Math.cos(a) * rad, 0.585, Math.sin(a) * rad);
    chunk.rotation.set(i * 0.5, i * 1.1, i * 0.3);
    chunk.castShadow = true;
    curryGroup.add(chunk);
  }
  addAo(-2.55, -0.35, 1.12, 0.68);

  // Dessert Bowl — Gulab Jamun & Double Ka Meetha
  const dessertGroup = new THREE.Group();
  dessertGroup.position.set(2.45, 0, -0.2);
  detailVesselsGroup.add(dessertGroup);
  const dessertBowl = new THREE.Mesh(makeBowlLathe(0.92, 0.6, 0.58), brassMat);
  dessertBowl.castShadow = true;
  dessertBowl.receiveShadow = true;
  dessertGroup.add(dessertBowl);
  const syrupDisc = new THREE.Mesh(new THREE.CircleGeometry(0.82, 48), syrupMat);
  syrupDisc.rotation.x = -Math.PI / 2;
  syrupDisc.position.y = 0.45;
  dessertGroup.add(syrupDisc);

  for (const [jx, jz] of [[-0.25, 0.2], [0.24, 0.22], [0.02, -0.18]] as Array<[number, number]>) {
    const j = new THREE.Mesh(new THREE.SphereGeometry(0.19, 28, 24), jamunMat);
    j.position.set(jx, 0.47, jz);
    j.castShadow = true;
    dessertGroup.add(j);
  }
  for (let i = 0; i < 2; i++) {
    const tri = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.3, 0.11, 3), meethaMat);
    tri.position.set(i === 0 ? -0.32 : 0.32, 0.49, i === 0 ? -0.22 : -0.12);
    tri.rotation.set(0.18, i * 1.4, i === 0 ? 0.15 : -0.2);
    tri.castShadow = true;
    dessertGroup.add(tri);
  }
  addAo(2.45, -0.2, 1.08, 0.68);

  // Raita Bowl
  const raitaGroup = new THREE.Group();
  raitaGroup.position.set(-1.55, 0, 2.0);
  detailVesselsGroup.add(raitaGroup);
  const raitaBowl = new THREE.Mesh(makeBowlLathe(0.64, 0.42, 0.42), ceramicMat);
  raitaBowl.castShadow = true;
  raitaBowl.receiveShadow = true;
  raitaGroup.add(raitaBowl);
  const raitaDisc = new THREE.Mesh(new THREE.CircleGeometry(0.56, 40), raitaMat);
  raitaDisc.rotation.x = -Math.PI / 2;
  raitaDisc.position.y = 0.35;
  raitaGroup.add(raitaDisc);
  addAo(-1.55, 2.0, 0.78, 0.56);

  // Angled Brass Menu Stand
  const menuGroup = new THREE.Group();
  menuGroup.position.set(1.75, 0, -2.05);
  menuGroup.rotation.y = -0.38;
  detailVesselsGroup.add(menuGroup);
  const standBase = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.12, 0.45), brassMat);
  standBase.position.y = 0.06;
  standBase.castShadow = true;
  standBase.receiveShadow = true;
  menuGroup.add(standBase);
  const cardHolder = new THREE.Group();
  cardHolder.position.set(0, 0.92, -0.02);
  cardHolder.rotation.x = -0.18;
  menuGroup.add(cardHolder);
  const frameBack = new THREE.Mesh(new THREE.BoxGeometry(1.42, 1.82, 0.06), brassMat);
  frameBack.castShadow = true;
  cardHolder.add(frameBack);
  const cardFront = new THREE.Mesh(new THREE.PlaneGeometry(1.26, 1.66), menuPaperMat);
  cardFront.position.z = 0.034;
  cardHolder.add(cardFront);
  addAo(1.75, -2.05, 0.95, 0.52);

  // Steam Shaders
  const steamGroup = new THREE.Group();
  const steamMaterials: THREE.ShaderMaterial[] = [];
  const addSteamPlume = (x: number, y: number, z: number, scaleW: number, scaleH: number, seed: number) => {
    const mat = new THREE.ShaderMaterial({
      vertexShader: STEAM_VERTEX_SHADER,
      fragmentShader: STEAM_FRAGMENT_SHADER,
      uniforms: {
        uTime: { value: 0 },
        uSeed: { value: seed },
        uOpacity: { value: 0.48 },
      },
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    steamMaterials.push(mat);
    const p1 = new THREE.Mesh(new THREE.PlaneGeometry(scaleW, scaleH), mat);
    p1.position.set(x, y + scaleH * 0.48, z);
    const p2 = p1.clone();
    p2.rotation.y = Math.PI / 2;
    steamGroup.add(p1, p2);
  };
  addSteamPlume(0, 0.72, 0.2, 1.9, 2.2, 1.1);
  addSteamPlume(-2.55, 0.58, -0.35, 1.25, 1.6, 3.7);
  scene.add(steamGroup);

  // Hanging Brass Pendant Lamp
  const pendantGroup = new THREE.Group();
  pendantGroup.position.set(0, 4.75, 0.2);
  const cord = new THREE.Mesh(
    new THREE.CylinderGeometry(0.018, 0.018, 3.4, 8),
    new THREE.MeshStandardMaterial({ color: '#1b1815' })
  );
  cord.position.y = 1.7;
  const shadeMat = brassMat.clone();
  shadeMat.side = THREE.DoubleSide;
  const shade = new THREE.Mesh(new THREE.ConeGeometry(1.05, 0.52, 48, 1, true), shadeMat);
  const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.24, 24, 20), bulbMat);
  bulb.position.y = -0.14;
  pendantGroup.add(cord, shade, bulb);
  scene.add(pendantGroup);

  // Volumetric Light Cone
  const volCone = new THREE.Mesh(
    new THREE.ConeGeometry(4.4, 5.2, 48, 1, true),
    new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
      uniforms: { uIntensity: { value: 0.14 } },
      vertexShader: `varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
      fragmentShader: `
        uniform float uIntensity;
        varying vec2 vUv;
        void main() {
          float fade = smoothstep(0.0, 0.85, vUv.y) * smoothstep(1.0, 0.35, vUv.y);
          float edge = sin(vUv.x * 3.14159265) * 0.5 + 0.5;
          vec3 col = vec3(1.0, 0.86, 0.62);
          gl_FragColor = vec4(col, fade * (0.28 + edge * 0.16) * uIntensity);
        }
      `,
    })
  );
  volCone.position.set(0, 2.25, 0.2);
  scene.add(volCone);

  const composer = new EffectComposer(renderer);
  const renderPass = new RenderPass(scene, camera);
  const bloomPass = new UnrealBloomPass(new THREE.Vector2(width, height), 0.26, 0.55, 0.84);
  const bokehPass = new BokehPass(scene, camera, {
    focus: 8.6,
    aperture: 0.00018,
    maxblur: 0.0048,
  });
  const outputPass = new OutputPass();
  const filmPass = new ShaderPass(FILM_GRADE_SHADER);

  composer.addPass(renderPass);
  composer.addPass(bloomPass);
  composer.addPass(bokehPass);
  composer.addPass(outputPass);
  composer.addPass(filmPass);

  let currentStage = initialStage;

  const applyStage = (stage: number) => {
    currentStage = Math.max(1, Math.min(12, Math.round(stage)));

    riceInst.visible = currentStage >= 1;
    onionInst.visible = currentStage >= 1;
    leafInst.visible = currentStage >= 1;
    detailVesselsGroup.visible = currentStage >= 2;

    const pbr = currentStage >= 3;
    brassMat.metalness = pbr ? 0.92 : 0.25;
    brassMat.roughness = pbr ? 0.22 : 0.72;
    shadeMat.metalness = brassMat.metalness;
    shadeMat.roughness = brassMat.roughness;
    copperMat.metalness = pbr ? 0.88 : 0.2;
    copperMat.roughness = pbr ? 0.24 : 0.75;
    ceramicMat.clearcoat = pbr ? 0.85 : 0;
    ceramicMat.clearcoatRoughness = 0.08;
    curryMat.clearcoat = pbr ? 1.0 : 0;
    curryMat.clearcoatRoughness = 0.05;
    syrupMat.clearcoat = pbr ? 1.0 : 0;
    syrupMat.clearcoatRoughness = 0.04;
    jamunMat.clearcoat = pbr ? 0.92 : 0;
    jamunMat.clearcoatRoughness = 0.09;
    meatMat.clearcoat = pbr ? 0.72 : 0;
    riceBaseMat.sheen = pbr ? 0.45 : 0;
    riceBaseMat.sheenColor = new THREE.Color('#ffdca2');
    grainMat.sheen = pbr ? 0.42 : 0;
    grainMat.sheenColor = new THREE.Color('#ffda96');

    const maps = currentStage >= 4;
    brassMat.bumpMap = maps ? brassBump : null;
    brassMat.bumpScale = maps ? 0.025 : 0;
    shadeMat.bumpMap = maps ? brassBump : null;
    shadeMat.bumpScale = maps ? 0.022 : 0;
    copperMat.bumpMap = maps ? brassBump : null;
    copperMat.bumpScale = maps ? 0.022 : 0;
    // Project real studio food photos with matching bump relief at Stage 4+
    riceBaseMat.map = maps ? biryaniPhoto : null;
    riceBaseMat.bumpMap = maps ? biryaniPhoto : null;
    riceBaseMat.bumpScale = maps ? 0.048 : 0;
    riceBaseMat.color.set(maps ? '#ffffff' : '#e6b86a');
    curryMat.map = maps ? curryPhoto : null;
    curryMat.bumpMap = maps ? curryPhoto : curryTex.bump;
    curryMat.bumpScale = maps ? 0.036 : 0;
    curryMat.color.set(maps ? '#ffffff' : '#9c2d12');
    syrupMat.map = maps ? halwaPhoto : null;
    syrupMat.bumpMap = maps ? halwaPhoto : null;
    syrupMat.bumpScale = maps ? 0.024 : 0;
    syrupMat.color.set(maps ? '#ffffff' : '#9e531d');
    raitaMat.map = maps ? raitaTex : null;
    mintMat.alphaMap = maps ? leafAlpha : null;
    tableMat.map = maps ? woodTex.color : null;
    tableMat.bumpMap = maps ? woodTex.bump : null;
    tableMat.bumpScale = maps ? 0.03 : 0;
    menuPaperMat.map = maps ? menuCardTex : null;

    for (const m of [brassMat, shadeMat, copperMat, ceramicMat, curryMat, raitaMat, mintMat, tableMat, menuPaperMat, riceBaseMat, grainMat, syrupMat, jamunMat, meatMat]) {
      m.needsUpdate = true;
    }

    const shadowsOn = currentStage >= 5;
    renderer.shadowMap.enabled = shadowsOn;
    keyLight.castShadow = shadowsOn;
    aoGroup.visible = shadowsOn;

    scene.environment = currentStage >= 6 ? envTex : null;
    scene.environmentIntensity = currentStage >= 6 ? 0.92 : 0;

    steamGroup.visible = currentStage >= 7;

    const refl = currentStage >= 8;
    tableMat.roughnessMap = refl ? woodTex.rough : null;
    tableMat.roughness = refl ? 0.28 : 0.78;
    tableMat.clearcoat = refl ? 0.68 : 0;
    tableMat.clearcoatRoughness = 0.14;
    oilSheen.visible = refl;
    tableMat.needsUpdate = true;

    const emis = currentStage >= 9;
    pendantGroup.visible = emis;
    bulbMat.emissiveIntensity = emis ? 4.2 : 0;
    pendantPoint.intensity = emis ? 20 : 0;

    volCone.visible = currentStage >= 10;
    bloomPass.enabled = currentStage >= 10;
    bokehPass.enabled = currentStage >= 11;

    const graded = currentStage >= 12;
    renderer.toneMapping = graded ? THREE.ACESFilmicToneMapping : THREE.NoToneMapping;
    renderer.toneMappingExposure = graded ? 1.08 : 1.0;
    filmPass.enabled = graded;
    filmPass.uniforms.uStrength.value = graded ? 1.0 : 0.0;
  };

  applyStage(initialStage);

  const resizeObserver = new ResizeObserver(() => {
    const nw = Math.max(container.clientWidth, 280);
    const nh = Math.max(container.clientHeight, 260);
    if (nw === width && nh === height) return;
    width = nw;
    height = nh;
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
    renderer.setSize(width, height);
    composer.setSize(width, height);
    bloomPass.setSize(width, height);
  });
  resizeObserver.observe(container);

  let rafId = 0;
  const clock = new THREE.Clock();
  let targetCamPos: THREE.Vector3 | null = null;

  const animate = () => {
    rafId = requestAnimationFrame(animate);
    const dt = clock.getDelta();
    const elapsed = clock.elapsedTime;

    if (currentStage >= 7) {
      for (const sm of steamMaterials) {
        sm.uniforms.uTime.value = elapsed;
      }
    }

    if (targetCamPos) {
      camera.position.lerp(targetCamPos, 0.08);
      if (camera.position.distanceTo(targetCamPos) < 0.05) {
        targetCamPos = null;
      }
    } else if (currentStage >= 11 && !userInteracting) {
      const offset = camera.position.clone().sub(controls.target);
      offset.applyAxisAngle(new THREE.Vector3(0, 1, 0), dt * 0.14);
      camera.position.copy(controls.target).add(offset);
    }

    controls.update();
    if (currentStage >= 10) composer.render();
    else renderer.render(scene, camera);
  };
  animate();

  return {
    setStage: applyStage,
    updateMenu: (items, nextGuests, nextSymbol) => {
      menuCardTex.dispose();
      menuCardTex = makeMenuCardTexture(items, nextGuests, nextSymbol);
      if (currentStage >= 4) {
        menuPaperMat.map = menuCardTex;
        menuPaperMat.needsUpdate = true;
      }
    },
    setCameraView: (preset) => {
      targetCamPos =
        preset === 'top'
          ? new THREE.Vector3(0.05, 9.2, 0.9)
          : new THREE.Vector3(0.4, 5.15, 7.8);
    },
    dispose: () => {
      cancelAnimationFrame(rafId);
      resizeObserver.disconnect();
      controls.dispose();
      envTex.dispose();
      pmrem.dispose();
      woodTex.color.dispose();
      woodTex.bump.dispose();
      woodTex.rough.dispose();
      brassBump.dispose();
      curryTex.color.dispose();
      curryTex.bump.dispose();
      raitaTex.dispose();
      leafAlpha.dispose();
      aoTex.dispose();
      menuCardTex.dispose();
      biryaniPhoto.dispose();
      curryPhoto.dispose();
      halwaPhoto.dispose();
      composer.dispose();
      renderer.dispose();
      container.innerHTML = '';
    },
  };
}
