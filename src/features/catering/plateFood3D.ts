import * as THREE from 'three';
import type { Recipe } from '../../types/database';

export type DishVisualKind =
  | 'chicken_biryani'
  | 'mutton_biryani'
  | 'bagara_rice'
  | 'butter_chicken'
  | 'chicken_curry'
  | 'mutton_curry'
  | 'chicken_fry'
  | 'bread_halwa'
  | 'rumali_roti'
  | 'generic_gravy'
  | 'generic_rice'
  | 'generic_dry'
  | 'generic_sweet';

export type ServingAnimationStyle =
  | 'place_stack'   // Roti, Naan, Paratha — placed one by one smoothly, NEVER poured
  | 'place_pieces'  // Chicken Fry, Kabab — pieces placed gently with light bounce
  | 'scoop_rice'    // Biryani, Rice — wide spoon gently releases rice + saffron grains
  | 'scoop_sweet'   // Halwa, Sweet — dessert spoon places soft scoop & lifts cleanly
  | 'pour_gravy';   // Curries, Butter Chicken — real liquid gravy pours smoothly

export interface AnimatedSubItem {
  object: THREE.Object3D;
  targetPos: THREE.Vector3;
  targetRot: THREE.Euler;
  startPos: THREE.Vector3;
  startRot: THREE.Euler;
  delay: number;      // 0..0.6 normalized
  duration: number;   // 0.25..0.6 normalized
}

export interface PourAnimationState {
  id: string;
  kind: DishVisualKind;
  style: ServingAnimationStyle;
  targetX: number;
  targetZ: number;
  targetTopY: number;
  bowlRadius: number;
  startTime: number;
  durationMs: number;
  foodGroup: THREE.Group;
  pourGroup: THREE.Group;
  streamMesh?: THREE.Mesh;
  utensilGroup?: THREE.Group;
  rippleMesh?: THREE.Mesh;
  subItems: AnimatedSubItem[];
  droplets: Array<{
    mesh: THREE.Mesh;
    startOffset: number;
    radialX: number;
    radialZ: number;
  }>;
}

export interface SteamParticle {
  sprite: THREE.Sprite;
  baseX: number;
  baseY: number;
  baseZ: number;
  phase: number;
  speed: number;
}

export function classifyDishVisual(recipe: Recipe): DishVisualKind {
  const n = recipe.name.toLowerCase();
  const c = recipe.category.toLowerCase();

  if (n.includes('mutton') && n.includes('biryani')) return 'mutton_biryani';
  if (n.includes('biryani')) return 'chicken_biryani';
  if (n.includes('bagara') || n.includes('kushka') || n.includes('pulao')) return 'bagara_rice';
  if (n.includes('butter chicken')) return 'butter_chicken';
  if (n.includes('mutton') && (n.includes('curry') || n.includes('korma') || n.includes('gravy'))) {
    return 'mutton_curry';
  }
  if (n.includes('chicken') && n.includes('fry')) return 'chicken_fry';
  if (n.includes('curry') || n.includes('gravy') || n.includes('masala')) return 'chicken_curry';
  if (n.includes('halwa') || n.includes('sweet') || c.includes('dessert')) return 'bread_halwa';
  if (
    n.includes('roti') ||
    n.includes('naan') ||
    n.includes('paratha') ||
    n.includes('chapati') ||
    n.includes('kulcha') ||
    c.includes('bread')
  ) {
    return 'rumali_roti';
  }
  if (c.includes('rice') || n.includes('rice')) return 'generic_rice';
  if (c.includes('starter') || n.includes('fry') || n.includes('kabab') || n.includes('65')) {
    return 'generic_dry';
  }
  if (c.includes('sweet')) return 'generic_sweet';
  return 'generic_gravy';
}

export function getServingAnimationStyle(kind: DishVisualKind): ServingAnimationStyle {
  if (kind === 'rumali_roti') return 'place_stack';
  if (kind === 'chicken_fry' || kind === 'generic_dry') return 'place_pieces';
  if (kind === 'bread_halwa' || kind === 'generic_sweet') return 'scoop_sweet';
  if (
    kind === 'chicken_biryani' ||
    kind === 'mutton_biryani' ||
    kind === 'bagara_rice' ||
    kind === 'generic_rice'
  ) {
    return 'scoop_rice';
  }
  return 'pour_gravy';
}

export function isLiquidPourKind(kind: DishVisualKind): boolean {
  return getServingAnimationStyle(kind) === 'pour_gravy';
}

export function isRiceKind(kind: DishVisualKind): boolean {
  return getServingAnimationStyle(kind) === 'scoop_rice';
}

function seededRand(seed: number): () => number {
  let s = seed % 2147483647;
  if (s <= 0) s += 2147483646;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

// ---------------------------------------------------------------------------
// Procedural Canvas PBR Textures (no external network requests, instant crispness)
// ---------------------------------------------------------------------------
function makeCanvasTexture(
  size: number,
  draw: (ctx: CanvasRenderingContext2D, size: number) => void,
  colorSpace: THREE.ColorSpace = THREE.SRGBColorSpace
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (ctx) draw(ctx, size);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = colorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = 4;
  return tex;
}

export function createRotiTexture(seed: number): {
  map: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
} {
  const rand = seededRand(seed);
  const map = makeCanvasTexture(256, (ctx, s) => {
    ctx.fillStyle = '#f2dfc0';
    ctx.fillRect(0, 0, s, s);
    // Subtle wheat dough variation
    for (let i = 0; i < 65; i++) {
      const x = rand() * s;
      const y = rand() * s;
      const r = 10 + rand() * 34;
      const grad = ctx.createRadialGradient(x, y, 2, x, y, r);
      grad.addColorStop(0, rand() > 0.5 ? 'rgba(222,184,132,0.35)' : 'rgba(255,248,232,0.3)');
      grad.addColorStop(1, 'rgba(242,223,192,0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
    }
    // Natural golden-brown tawa blisters & char freckles
    for (let i = 0; i < 38; i++) {
      const x = rand() * s;
      const y = rand() * s;
      const r = 3 + rand() * 14;
      const grad = ctx.createRadialGradient(x, y, 1, x, y, r);
      grad.addColorStop(0, rand() > 0.3 ? 'rgba(130,78,38,0.65)' : 'rgba(82,42,16,0.75)');
      grad.addColorStop(0.6, 'rgba(168,112,60,0.28)');
      grad.addColorStop(1, 'rgba(168,112,60,0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.ellipse(x, y, r, r * (0.65 + rand() * 0.5), rand() * Math.PI, 0, Math.PI * 2);
      ctx.fill();
    }
  });

  const bumpMap = makeCanvasTexture(
    256,
    (ctx, s) => {
      ctx.fillStyle = '#808080';
      ctx.fillRect(0, 0, s, s);
      for (let i = 0; i < 55; i++) {
        const x = rand() * s;
        const y = rand() * s;
        const r = 4 + rand() * 16;
        const grad = ctx.createRadialGradient(x, y, 1, x, y, r);
        grad.addColorStop(0, rand() > 0.4 ? '#c4c4c4' : '#4a4a4a');
        grad.addColorStop(1, '#808080');
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(x, y, r, 0, Math.PI * 2);
        ctx.fill();
      }
    },
    THREE.NoColorSpace
  );

  return { map, bumpMap };
}

export function createHammeredMetalBumpMap(): THREE.CanvasTexture {
  const rand = seededRand(991);
  const tex = makeCanvasTexture(
    256,
    (ctx, s) => {
      ctx.fillStyle = '#808080';
      ctx.fillRect(0, 0, s, s);
      for (let i = 0; i < 160; i++) {
        const x = rand() * s;
        const y = rand() * s;
        const r = 5 + rand() * 10;
        const grad = ctx.createRadialGradient(x, y, 1, x, y, r);
        grad.addColorStop(0, '#4d4d4d');
        grad.addColorStop(0.75, '#a8a8a8');
        grad.addColorStop(1, '#808080');
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(x, y, r, 0, Math.PI * 2);
        ctx.fill();
      }
    },
    THREE.NoColorSpace
  );
  tex.repeat.set(3, 1.5);
  return tex;
}

export function createTableLinenTexture(): {
  map: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
} {
  const map = makeCanvasTexture(256, (ctx, s) => {
    ctx.fillStyle = '#251714';
    ctx.fillRect(0, 0, s, s);
    ctx.strokeStyle = 'rgba(255,220,175,0.035)';
    ctx.lineWidth = 1;
    for (let i = 0; i < s; i += 4) {
      ctx.beginPath();
      ctx.moveTo(i, 0);
      ctx.lineTo(i, s);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(0, i);
      ctx.lineTo(s, i);
      ctx.stroke();
    }
  });
  map.repeat.set(6, 6);

  const bumpMap = makeCanvasTexture(
    256,
    (ctx, s) => {
      ctx.fillStyle = '#787878';
      ctx.fillRect(0, 0, s, s);
      ctx.fillStyle = '#929292';
      for (let y = 0; y < s; y += 4) {
        for (let x = (y % 8 === 0 ? 0 : 2); x < s; x += 4) {
          ctx.fillRect(x, y, 2, 2);
        }
      }
    },
    THREE.NoColorSpace
  );
  bumpMap.repeat.set(6, 6);
  return { map, bumpMap };
}

function createGravyTexture(baseHex: string, spiceHex: string, seed: number): THREE.CanvasTexture {
  const rand = seededRand(seed);
  return makeCanvasTexture(256, (ctx, s) => {
    ctx.fillStyle = baseHex;
    ctx.fillRect(0, 0, s, s);
    for (let i = 0; i < 90; i++) {
      const x = rand() * s;
      const y = rand() * s;
      const r = 6 + rand() * 26;
      const grad = ctx.createRadialGradient(x, y, 1, x, y, r);
      grad.addColorStop(0, i % 3 === 0 ? spiceHex : 'rgba(255,200,140,0.18)');
      grad.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
    }
    // Tiny oil glistening specks
    for (let i = 0; i < 65; i++) {
      ctx.fillStyle = rand() > 0.5 ? 'rgba(255,140,40,0.35)' : 'rgba(120,25,5,0.28)';
      ctx.beginPath();
      ctx.arc(rand() * s, rand() * s, 1 + rand() * 3, 0, Math.PI * 2);
      ctx.fill();
    }
  });
}

let cachedSteamTexture: THREE.CanvasTexture | null = null;
function getSoftSteamTexture(): THREE.CanvasTexture {
  if (cachedSteamTexture) return cachedSteamTexture;
  cachedSteamTexture = makeCanvasTexture(128, (ctx, s) => {
    const grad = ctx.createRadialGradient(s / 2, s / 2, 2, s / 2, s / 2, s / 2);
    grad.addColorStop(0, 'rgba(255,250,240,0.55)');
    grad.addColorStop(0.45, 'rgba(255,246,232,0.22)');
    grad.addColorStop(1, 'rgba(255,246,232,0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, s, s);
  });
  return cachedSteamTexture;
}

/**
 * Builds a gracefully curved Indian katori bowl or shallow biryani handi via LatheGeometry.
 */
export function createCurvedBowlGeometry(
  topRadius: number,
  height: number,
  isWideHandi = false
): THREE.LatheGeometry {
  const pts: THREE.Vector2[] = [];
  const baseR = topRadius * (isWideHandi ? 0.62 : 0.56);
  pts.push(new THREE.Vector2(0, 0));
  pts.push(new THREE.Vector2(baseR * 0.96, 0));
  pts.push(new THREE.Vector2(baseR * 1.02, height * 0.14));
  pts.push(new THREE.Vector2(topRadius * (isWideHandi ? 0.94 : 0.86), height * 0.45));
  pts.push(new THREE.Vector2(topRadius * 1.0, height * 0.88));
  pts.push(new THREE.Vector2(topRadius * 1.04, height * 0.97));
  pts.push(new THREE.Vector2(topRadius * 0.97, height));
  pts.push(new THREE.Vector2(topRadius * 0.92, height * 0.9));
  pts.push(new THREE.Vector2(topRadius * 0.82, height * 0.2));
  pts.push(new THREE.Vector2(0, height * 0.12));
  return new THREE.LatheGeometry(pts, 48);
}

function createOrganicChunkGeometry(radius: number, seed: number): THREE.BufferGeometry {
  const geo = new THREE.IcosahedronGeometry(radius, 2);
  const pos = geo.attributes.position;
  const rand = seededRand(seed);
  for (let i = 0; i < pos.count; i++) {
    const jitter = 0.82 + rand() * 0.34;
    pos.setXYZ(
      i,
      pos.getX(i) * jitter * 1.18,
      pos.getY(i) * jitter * 0.72,
      pos.getZ(i) * jitter
    );
  }
  geo.computeVertexNormals();
  return geo;
}

function createBumpyMoundGeometry(
  radius: number,
  height: number,
  seed: number
): THREE.BufferGeometry {
  const geo = new THREE.SphereGeometry(radius, 40, 22, 0, Math.PI * 2, 0, Math.PI * 0.49);
  const pos = geo.attributes.position;
  const rand = seededRand(seed);
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const rNorm = Math.sqrt(x * x + z * z) / Math.max(radius, 0.01);
    const bump = 1 + (rand() - 0.5) * 0.08 * (1 - rNorm * 0.35);
    pos.setXYZ(i, x * bump, (y / radius) * height * bump, z * bump);
  }
  geo.computeVertexNormals();
  return geo;
}

function addCorianderGarnish(
  group: THREE.Group,
  baseY: number,
  spreadRadius: number,
  count: number,
  seed: number
) {
  const rand = seededRand(seed);
  const leafMat = new THREE.MeshStandardMaterial({
    color: 0x166534,
    roughness: 0.65,
    metalness: 0.02,
    side: THREE.DoubleSide,
  });
  const leafGeo = new THREE.CircleGeometry(0.03, 7);
  leafGeo.scale(1.45, 0.72, 1);

  for (let i = 0; i < count; i++) {
    const leaf = new THREE.Mesh(leafGeo, leafMat);
    const angle = rand() * Math.PI * 2;
    const dist = rand() * spreadRadius;
    leaf.position.set(
      Math.cos(angle) * dist,
      baseY + 0.008 + rand() * 0.012,
      Math.sin(angle) * dist
    );
    leaf.rotation.set(
      -Math.PI / 2 + (rand() - 0.5) * 0.38,
      rand() * Math.PI * 2,
      (rand() - 0.5) * 0.38
    );
    group.add(leaf);
  }
}

function addCashewHalves(
  group: THREE.Group,
  baseY: number,
  spreadRadius: number,
  count: number,
  seed: number
) {
  const rand = seededRand(seed);
  const cashewMat = new THREE.MeshStandardMaterial({
    color: 0xf4cf86,
    roughness: 0.32,
    metalness: 0.04,
  });
  const cashewGeo = new THREE.TorusGeometry(0.026, 0.011, 8, 12, Math.PI * 1.25);

  for (let i = 0; i < count; i++) {
    const nut = new THREE.Mesh(cashewGeo, cashewMat);
    const angle = rand() * Math.PI * 2;
    const dist = rand() * spreadRadius;
    nut.position.set(Math.cos(angle) * dist, baseY + 0.01, Math.sin(angle) * dist);
    nut.rotation.set(Math.PI / 2 + (rand() - 0.5) * 0.35, rand() * Math.PI * 2, 0);
    nut.castShadow = true;
    group.add(nut);
  }
}

function buildRiceDish3D(
  kind: DishVisualKind,
  radius: number,
  baseY: number,
  seed: number
): THREE.Group {
  const group = new THREE.Group();
  const rand = seededRand(seed);
  const isBiryani = kind === 'chicken_biryani' || kind === 'mutton_biryani';
  const moundHeight = radius * (isBiryani ? 0.48 : 0.4);

  const moundGeo = createBumpyMoundGeometry(radius * 0.88, moundHeight, seed);
  const moundMat = new THREE.MeshStandardMaterial({
    color: isBiryani ? 0xe5b258 : 0xf4e8c8,
    roughness: 0.72,
    metalness: 0.02,
  });
  const mound = new THREE.Mesh(moundGeo, moundMat);
  mound.position.y = baseY - 0.025;
  mound.castShadow = true;
  mound.receiveShadow = true;
  group.add(mound);

  // Dense individual basmati grains
  const grainCount = radius > 0.55 ? 360 : 200;
  const grainGeo = new THREE.CapsuleGeometry(0.0105, 0.036, 4, 6);
  const grainMat = new THREE.MeshStandardMaterial({
    roughness: 0.5,
    metalness: 0.03,
  });
  const grains = new THREE.InstancedMesh(grainGeo, grainMat, grainCount);
  const dummy = new THREE.Object3D();
  const color = new THREE.Color();

  const palette = isBiryani
    ? [0xfefae8, 0xf6c43e, 0xe88918, 0xfde68a, 0xd47108, 0xfffdf5]
    : [0xfdfbf2, 0xf3e8c6, 0xe7d298, 0xfef3c7];

  for (let i = 0; i < grainCount; i++) {
    const r = Math.sqrt(rand()) * radius * 0.85;
    const theta = rand() * Math.PI * 2;
    const x = Math.cos(theta) * r;
    const z = Math.sin(theta) * r;
    const normR = r / (radius * 0.88);
    const domeY = Math.sqrt(Math.max(0, 1 - normR * normR * 0.9)) * moundHeight;

    dummy.position.set(x, baseY - 0.02 + domeY, z);
    dummy.rotation.set(
      (rand() - 0.5) * 1.1,
      rand() * Math.PI * 2,
      Math.PI / 2 + (rand() - 0.5) * 0.65
    );
    const s = 0.88 + rand() * 0.35;
    dummy.scale.set(s, s, s);
    dummy.updateMatrix();
    grains.setMatrixAt(i, dummy.matrix);

    color.setHex(palette[Math.floor(rand() * palette.length)]);
    grains.setColorAt(i, color);
  }
  grains.instanceMatrix.needsUpdate = true;
  if (grains.instanceColor) grains.instanceColor.needsUpdate = true;
  grains.castShadow = true;
  group.add(grains);

  // Caramelized birista onion strands
  const onionMat = new THREE.MeshStandardMaterial({
    color: 0x5c2c0e,
    roughness: 0.42,
    metalness: 0.08,
  });
  const onionGeo = new THREE.TorusGeometry(0.032, 0.0055, 5, 10, Math.PI * 0.88);
  const onionCount = isBiryani ? 20 : 10;
  for (let i = 0; i < onionCount; i++) {
    const strand = new THREE.Mesh(onionGeo, onionMat);
    const r = rand() * radius * 0.66;
    const a = rand() * Math.PI * 2;
    const domeY = Math.sqrt(Math.max(0, 1 - (r / radius) ** 2)) * moundHeight;
    strand.position.set(Math.cos(a) * r, baseY + domeY, Math.sin(a) * r);
    strand.rotation.set(rand() * Math.PI, rand() * Math.PI, rand() * Math.PI);
    group.add(strand);
  }

  if (isBiryani) {
    const isMutton = kind === 'mutton_biryani';
    const meatMat = new THREE.MeshStandardMaterial({
      color: isMutton ? 0x621e0d : 0x9b3917,
      roughness: 0.34,
      metalness: 0.06,
    });
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2 + 0.45;
      const dist = radius * (0.28 + rand() * 0.22);
      const chunk = new THREE.Mesh(
        createOrganicChunkGeometry(radius * 0.145, seed + i * 31),
        meatMat
      );
      chunk.position.set(Math.cos(a) * dist, baseY + moundHeight * 0.6, Math.sin(a) * dist);
      chunk.rotation.set(rand(), rand() * Math.PI, rand());
      chunk.castShadow = true;
      group.add(chunk);
    }

    // Half boiled egg garnish
    const eggWhite = new THREE.Mesh(
      new THREE.SphereGeometry(radius * 0.125, 18, 12),
      new THREE.MeshStandardMaterial({ color: 0xfefdf8, roughness: 0.22 })
    );
    eggWhite.scale.set(1.25, 0.5, 0.92);
    eggWhite.position.set(radius * 0.17, baseY + moundHeight * 0.84, -radius * 0.1);
    eggWhite.rotation.y = 0.5;
    eggWhite.castShadow = true;
    group.add(eggWhite);

    const eggYolk = new THREE.Mesh(
      new THREE.SphereGeometry(radius * 0.064, 14, 10),
      new THREE.MeshStandardMaterial({ color: 0xf59e0b, roughness: 0.42 })
    );
    eggYolk.scale.set(1, 0.52, 1);
    eggYolk.position.set(radius * 0.17, baseY + moundHeight * 0.88, -radius * 0.1);
    group.add(eggYolk);
  }

  addCashewHalves(group, baseY + moundHeight * 0.72, radius * 0.52, 6, seed + 99);
  addCorianderGarnish(group, baseY + moundHeight * 0.75, radius * 0.54, 14, seed + 141);
  return group;
}

function buildGravyDish3D(
  kind: DishVisualKind,
  radius: number,
  baseY: number,
  seed: number
): THREE.Group {
  const group = new THREE.Group();
  const rand = seededRand(seed);

  const baseHex =
    kind === 'butter_chicken' ? '#d95314' : kind === 'mutton_curry' ? '#6a210b' : '#9c2f10';
  const spiceHex =
    kind === 'butter_chicken' ? 'rgba(249,115,22,0.45)' : 'rgba(153,27,27,0.45)';
  const gravyTex = createGravyTexture(baseHex, spiceHex, seed);

  // Glossy thick simmering gravy surface
  const gravyGeo = new THREE.CylinderGeometry(radius * 0.91, radius * 0.86, 0.045, 44);
  const gravyMat = new THREE.MeshStandardMaterial({
    map: gravyTex,
    roughness: 0.14,
    metalness: 0.08,
  });
  const gravyMesh = new THREE.Mesh(gravyGeo, gravyMat);
  gravyMesh.position.y = baseY - 0.015;
  gravyMesh.receiveShadow = true;
  group.add(gravyMesh);

  // Subtle glistening oil rim
  const oilRing = new THREE.Mesh(
    new THREE.TorusGeometry(radius * 0.78, 0.009, 8, 40),
    new THREE.MeshStandardMaterial({
      color: kind === 'butter_chicken' ? 0xf97316 : 0xb91c1c,
      roughness: 0.08,
      metalness: 0.18,
    })
  );
  oilRing.rotation.x = Math.PI / 2;
  oilRing.position.y = baseY + 0.008;
  group.add(oilRing);

  const chunkColor =
    kind === 'butter_chicken' ? 0xb83814 : kind === 'mutton_curry' ? 0x4e1708 : 0x7c240c;
  const chunkMat = new THREE.MeshStandardMaterial({
    color: chunkColor,
    roughness: 0.28,
    metalness: 0.05,
  });

  for (let i = 0; i < 5; i++) {
    const angle = (i / 5) * Math.PI * 2 + rand() * 0.5;
    const dist = i === 0 ? 0.03 : radius * (0.28 + rand() * 0.24);
    const chunk = new THREE.Mesh(
      createOrganicChunkGeometry(radius * 0.165, seed + i * 19),
      chunkMat
    );
    chunk.position.set(
      Math.cos(angle) * dist,
      baseY + 0.012 + rand() * 0.012,
      Math.sin(angle) * dist
    );
    chunk.rotation.set(rand(), rand() * Math.PI, rand());
    chunk.castShadow = true;
    group.add(chunk);
  }

  if (kind === 'butter_chicken') {
    const creamMat = new THREE.MeshStandardMaterial({
      color: 0xfff8eb,
      roughness: 0.2,
      metalness: 0.02,
    });
    const swirl = new THREE.Mesh(
      new THREE.TorusGeometry(radius * 0.36, 0.014, 8, 28, Math.PI * 1.55),
      creamMat
    );
    swirl.rotation.x = Math.PI / 2;
    swirl.position.y = baseY + 0.015;
    group.add(swirl);

    const butterCube = new THREE.Mesh(
      new THREE.BoxGeometry(radius * 0.2, 0.032, radius * 0.2),
      new THREE.MeshStandardMaterial({ color: 0xfde047, roughness: 0.18 })
    );
    butterCube.position.set(0, baseY + 0.025, 0);
    butterCube.rotation.y = 0.4;
    butterCube.castShadow = true;
    group.add(butterCube);
  }

  addCorianderGarnish(group, baseY + 0.016, radius * 0.55, 8, seed + 55);
  return group;
}

function buildChickenFry3D(radius: number, baseY: number, seed: number): THREE.Group {
  const group = new THREE.Group();
  const rand = seededRand(seed);
  const fryPalette = [0x881f0e, 0x9f2710, 0x6c180a, 0xa83214];

  for (let i = 0; i < 9; i++) {
    const layer = i < 5 ? 0 : 1;
    const angle = (i / (layer === 0 ? 5 : 4)) * Math.PI * 2 + layer * 0.55;
    const dist = layer === 0 ? radius * 0.37 : radius * 0.16;
    const mat = new THREE.MeshStandardMaterial({
      color: fryPalette[i % fryPalette.length],
      roughness: 0.35,
      metalness: 0.05,
    });
    const piece = new THREE.Mesh(
      createOrganicChunkGeometry(radius * (layer === 0 ? 0.19 : 0.175), seed + i * 23),
      mat
    );
    piece.userData.animRole = 'piece';
    piece.position.set(
      Math.cos(angle) * dist,
      baseY + 0.02 + layer * 0.072,
      Math.sin(angle) * dist
    );
    piece.rotation.set(rand() * 2, rand() * 3, rand() * 2);
    piece.castShadow = true;
    group.add(piece);
  }

  const chilliMat = new THREE.MeshStandardMaterial({ color: 0x16a34a, roughness: 0.34 });
  const chilliGeo = new THREE.CapsuleGeometry(0.013, 0.11, 4, 8);
  for (let i = 0; i < 3; i++) {
    const chilli = new THREE.Mesh(chilliGeo, chilliMat);
    chilli.userData.animRole = 'piece';
    chilli.position.set((i - 1) * 0.08, baseY + 0.11, (rand() - 0.5) * 0.09);
    chilli.rotation.set(Math.PI / 2 - 0.25, rand() * Math.PI, 0.38);
    chilli.castShadow = true;
    group.add(chilli);
  }

  const lemon = new THREE.Mesh(
    new THREE.CylinderGeometry(radius * 0.21, radius * 0.21, 0.042, 16, 1, false, 0, Math.PI),
    new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.38 })
  );
  lemon.userData.animRole = 'piece';
  lemon.position.set(radius * 0.44, baseY + 0.036, radius * 0.2);
  lemon.rotation.set(0.28, 0.8, 0.38);
  lemon.castShadow = true;
  group.add(lemon);

  addCashewHalves(group, baseY + 0.095, radius * 0.42, 5, seed + 77);
  addCorianderGarnish(group, baseY + 0.095, radius * 0.48, 8, seed + 88);
  return group;
}

function buildHalwaDish3D(radius: number, baseY: number, seed: number): THREE.Group {
  const group = new THREE.Group();
  const rand = seededRand(seed);

  const halwaGeo = createBumpyMoundGeometry(radius * 0.82, radius * 0.34, seed);
  const halwaMat = new THREE.MeshStandardMaterial({
    color: 0xb45309,
    roughness: 0.22,
    metalness: 0.07,
  });
  const mound = new THREE.Mesh(halwaGeo, halwaMat);
  mound.position.y = baseY - 0.025;
  mound.castShadow = true;
  group.add(mound);

  const kovaMat = new THREE.MeshStandardMaterial({ color: 0xfef3c7, roughness: 0.65 });
  for (let i = 0; i < 8; i++) {
    const a = rand() * Math.PI * 2;
    const d = rand() * radius * 0.46;
    const nugget = new THREE.Mesh(createOrganicChunkGeometry(0.028, seed + i * 11), kovaMat);
    nugget.position.set(Math.cos(a) * d, baseY + radius * 0.22, Math.sin(a) * d);
    group.add(nugget);
  }

  const raisinMat = new THREE.MeshStandardMaterial({ color: 0x78350f, roughness: 0.3 });
  const raisinGeo = new THREE.SphereGeometry(0.017, 8, 8);
  for (let i = 0; i < 6; i++) {
    const a = rand() * Math.PI * 2;
    const d = rand() * radius * 0.46;
    const raisin = new THREE.Mesh(raisinGeo, raisinMat);
    raisin.scale.set(1.3, 0.8, 0.9);
    raisin.position.set(Math.cos(a) * d, baseY + radius * 0.23, Math.sin(a) * d);
    group.add(raisin);
  }

  addCashewHalves(group, baseY + radius * 0.22, radius * 0.44, 5, seed + 123);
  return group;
}

/**
 * Realistic soft-draped folded handkerchief Rumali Roti stack with procedural
 * toasted wheat & tawa-blister PBR texture and subtle cloth curvature.
 */
function buildRumaliRoti3D(radius: number, baseY: number, seed: number): THREE.Group {
  const group = new THREE.Group();
  const { map, bumpMap } = createRotiTexture(seed);

  const shape = new THREE.Shape();
  const w = radius * 0.86;
  shape.moveTo(0, w * 0.84);
  shape.quadraticCurveTo(w * 0.56, w * 0.22, w * 0.8, -w * 0.62);
  shape.quadraticCurveTo(0, -w * 0.82, -w * 0.8, -w * 0.62);
  shape.quadraticCurveTo(-w * 0.56, w * 0.22, 0, w * 0.84);

  const rotiGeo = new THREE.ExtrudeGeometry(shape, {
    depth: 0.014,
    bevelEnabled: true,
    bevelThickness: 0.005,
    bevelSize: 0.006,
    bevelSegments: 3,
    curveSegments: 16,
  });
  rotiGeo.rotateX(-Math.PI / 2);

  // Subtle cloth drape wave so each folded roti looks soft and handmade
  const pos = rotiGeo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const wave = Math.sin(x * 7.5 + z * 4.2) * 0.007 + Math.cos(z * 6.5) * 0.004;
    pos.setY(i, y + wave);
  }
  rotiGeo.computeVertexNormals();

  // Compute planar UVs so the toasted roti texture maps smoothly across the surface
  const uvs = rotiGeo.attributes.uv;
  if (uvs) {
    for (let i = 0; i < pos.count; i++) {
      uvs.setXY(i, (pos.getX(i) / (w * 2)) + 0.5, (pos.getZ(i) / (w * 2)) + 0.5);
    }
    uvs.needsUpdate = true;
  }

  const rotiMat = new THREE.MeshStandardMaterial({
    map,
    bumpMap,
    bumpScale: 0.012,
    roughness: 0.82,
    metalness: 0.01,
  });

  // Stack 3 folded soft rotis gently fanned on the side plate
  for (let i = 0; i < 3; i++) {
    const rotiHolder = new THREE.Group();
    rotiHolder.userData.animRole = 'roti';
    const roti = new THREE.Mesh(rotiGeo, rotiMat);
    roti.castShadow = true;
    roti.receiveShadow = true;
    rotiHolder.add(roti);

    rotiHolder.position.set((i - 1) * 0.036, baseY + 0.008 + i * 0.025, (i - 1) * 0.022);
    rotiHolder.rotation.y = (i - 1) * 0.34;
    group.add(rotiHolder);
  }

  return group;
}

export function buildDishFood3D(
  recipe: Recipe,
  radius: number,
  baseY: number
): { group: THREE.Group; kind: DishVisualKind } {
  const kind = classifyDishVisual(recipe);
  const seed = recipe.name.split('').reduce((acc, ch) => acc + ch.charCodeAt(0) * 17, 42);

  let group: THREE.Group;
  if (isRiceKind(kind)) {
    group = buildRiceDish3D(kind, radius, baseY, seed);
  } else if (kind === 'chicken_fry' || kind === 'generic_dry') {
    group = buildChickenFry3D(radius, baseY, seed);
  } else if (kind === 'bread_halwa' || kind === 'generic_sweet') {
    group = buildHalwaDish3D(radius, baseY, seed);
  } else if (kind === 'rumali_roti') {
    group = buildRumaliRoti3D(radius, baseY, seed);
  } else {
    group = buildGravyDish3D(kind, radius, baseY, seed);
  }

  return { group, kind };
}

function buildServingUtensil(style: ServingAnimationStyle): THREE.Group {
  const utensil = new THREE.Group();
  const metalMat = new THREE.MeshStandardMaterial({
    color: 0xe6c16d,
    metalness: 0.88,
    roughness: 0.18,
  });

  if (style === 'pour_gravy') {
    const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.018, 0.68, 12), metalMat);
    handle.rotation.z = -Math.PI / 3;
    handle.position.set(0.3, 0.18, 0);
    utensil.add(handle);

    const scoop = new THREE.Mesh(
      new THREE.SphereGeometry(0.125, 20, 12, 0, Math.PI * 2, 0, Math.PI * 0.56),
      metalMat
    );
    scoop.rotation.x = Math.PI;
    scoop.rotation.z = -0.35;
    scoop.castShadow = true;
    utensil.add(scoop);
  } else if (style === 'scoop_rice' || style === 'scoop_sweet') {
    // Wide flat royal biryani serving spoon / dessert spoon
    const handle = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.018, 0.042), metalMat);
    handle.rotation.z = -0.28;
    handle.position.set(0.34, 0.1, 0);
    utensil.add(handle);

    const blade = new THREE.Mesh(
      new THREE.CylinderGeometry(
        style === 'scoop_rice' ? 0.14 : 0.095,
        style === 'scoop_rice' ? 0.11 : 0.075,
        0.02,
        24
      ),
      metalMat
    );
    blade.scale.set(1.25, 1, 0.85);
    blade.castShadow = true;
    utensil.add(blade);
  }

  return utensil;
}

/**
 * Logical, physically natural serving animation per dish type:
 * - Roti / Naan / Paratha: placed one-by-one onto the plate smoothly (NO pouring!)
 * - Chicken Fry / Dry Starters: crispy pieces gently placed into the bowl (NO ladle!)
 * - Biryani / Rice: wide spoon glides in & releases saffron grains softly
 * - Halwa / Sweets: dessert spoon gently lands the sweet mound & lifts cleanly
 * - Gravies / Curries: realistic glossy gravy pours from a tilted ladle with ripples
 */
export function createPourEffectRig(params: {
  id: string;
  kind: DishVisualKind;
  targetX: number;
  targetZ: number;
  targetTopY: number;
  bowlRadius: number;
  foodGroup: THREE.Group;
}): PourAnimationState {
  const { id, kind, targetX, targetZ, targetTopY, bowlRadius, foodGroup } = params;
  const style = getServingAnimationStyle(kind);

  const pourGroup = new THREE.Group();
  pourGroup.position.set(targetX, 0, targetZ);

  const subItems: AnimatedSubItem[] = [];
  const droplets: PourAnimationState['droplets'] = [];
  let streamMesh: THREE.Mesh | undefined;
  let utensilGroup: THREE.Group | undefined;
  let rippleMesh: THREE.Mesh | undefined;

  if (style === 'place_stack') {
    // Place each folded Rumali Roti neatly from the side one by one — ZERO ladle/pouring!
    const rotis = foodGroup.children.filter((c) => c.userData.animRole === 'roti');
    rotis.forEach((roti, idx) => {
      const targetPos = roti.position.clone();
      const targetRot = roti.rotation.clone();
      const startPos = new THREE.Vector3(
        targetPos.x + (idx % 2 === 0 ? 0.55 : -0.45),
        targetPos.y + 0.52 + idx * 0.08,
        targetPos.z - 0.15
      );
      const startRot = new THREE.Euler(
        targetRot.x + (idx % 2 === 0 ? -0.22 : 0.2),
        targetRot.y + 0.35,
        targetRot.z + (idx % 2 === 0 ? 0.18 : -0.18)
      );
      roti.position.copy(startPos);
      roti.rotation.copy(startRot);
      roti.visible = false;
      subItems.push({
        object: roti,
        targetPos,
        targetRot,
        startPos,
        startRot,
        delay: idx * 0.2,
        duration: 0.42,
      });
    });

    return {
      id,
      kind,
      style,
      targetX,
      targetZ,
      targetTopY,
      bowlRadius,
      startTime: performance.now(),
      durationMs: 1100,
      foodGroup,
      pourGroup,
      subItems,
      droplets,
    };
  }

  if (style === 'place_pieces') {
    // Place each crispy fried chicken piece, chilli & lemon gently onto the bowl
    const pieces = foodGroup.children.filter((c) => c.userData.animRole === 'piece');
    const rand = seededRand(211);
    pieces.forEach((piece, idx) => {
      const targetPos = piece.position.clone();
      const targetRot = piece.rotation.clone();
      const startPos = new THREE.Vector3(
        targetPos.x + (rand() - 0.5) * 0.18,
        targetPos.y + 0.48 + (idx % 3) * 0.08,
        targetPos.z + (rand() - 0.5) * 0.18
      );
      const startRot = new THREE.Euler(targetRot.x + 0.5, targetRot.y + 0.4, targetRot.z);
      piece.position.copy(startPos);
      piece.rotation.copy(startRot);
      piece.visible = false;
      subItems.push({
        object: piece,
        targetPos,
        targetRot,
        startPos,
        startRot,
        delay: (idx / Math.max(pieces.length, 1)) * 0.48,
        duration: 0.34,
      });
    });

    return {
      id,
      kind,
      style,
      targetX,
      targetZ,
      targetTopY,
      bowlRadius,
      startTime: performance.now(),
      durationMs: 1050,
      foodGroup,
      pourGroup,
      subItems,
      droplets,
    };
  }

  // Utensil-based animations (scoop_rice, scoop_sweet, pour_gravy)
  utensilGroup = buildServingUtensil(style);
  utensilGroup.position.set(0.18, targetTopY + (style === 'pour_gravy' ? 0.72 : 0.48), 0);
  pourGroup.add(utensilGroup);

  if (style === 'pour_gravy') {
    const gravyColor =
      kind === 'butter_chicken' ? 0xd9480f : kind === 'mutton_curry' ? 0x6c210b : 0x9c2f10;

    // Tapered glossy gravy stream (only active while ladle tilts)
    const streamGeo = new THREE.CylinderGeometry(0.018, 0.036, 0.68, 16);
    const streamMat = new THREE.MeshStandardMaterial({
      color: gravyColor,
      roughness: 0.12,
      metalness: 0.08,
      transparent: true,
      opacity: 0.94,
    });
    streamMesh = new THREE.Mesh(streamGeo, streamMat);
    streamMesh.position.set(0.02, targetTopY + 0.35, 0);
    pourGroup.add(streamMesh);

    rippleMesh = new THREE.Mesh(
      new THREE.RingGeometry(0.035, 0.075, 28),
      new THREE.MeshBasicMaterial({
        color: 0xfdba74,
        transparent: true,
        opacity: 0.7,
        side: THREE.DoubleSide,
      })
    );
    rippleMesh.rotation.x = -Math.PI / 2;
    rippleMesh.position.set(0, targetTopY + 0.015, 0);
    pourGroup.add(rippleMesh);
  } else if (style === 'scoop_rice') {
    // Soft saffron rice grain sprinkle settling from the wide biryani spoon
    const dropGeo = new THREE.CapsuleGeometry(0.0105, 0.034, 4, 6);
    const dropMat = new THREE.MeshStandardMaterial({ color: 0xf6c94c, roughness: 0.45 });
    const rand = seededRand(131);
    const numDrops = 24;
    for (let i = 0; i < numDrops; i++) {
      const m = new THREE.Mesh(dropGeo, dropMat);
      m.rotation.set(rand() * 3, rand() * 3, rand() * 3);
      m.visible = false;
      pourGroup.add(m);
      droplets.push({
        mesh: m,
        startOffset: (i / numDrops) * 0.45,
        radialX: (rand() - 0.5) * bowlRadius * 0.62,
        radialZ: (rand() - 0.5) * bowlRadius * 0.62,
      });
    }
  }

  return {
    id,
    kind,
    style,
    targetX,
    targetZ,
    targetTopY,
    bowlRadius,
    startTime: performance.now(),
    durationMs: style === 'scoop_sweet' ? 900 : 1200,
    foodGroup,
    pourGroup,
    streamMesh,
    utensilGroup,
    rippleMesh,
    subItems,
    droplets,
  };
}

/**
 * Feathered translucent warm steam wisps using radial CanvasTexture sprites
 * instead of solid white spheres.
 */
export function createSteamWispsForDish(
  x: number,
  topY: number,
  z: number,
  seed: number
): SteamParticle[] {
  const rand = seededRand(seed);
  const texture = getSoftSteamTexture();
  const particles: SteamParticle[] = [];
  for (let i = 0; i < 3; i++) {
    const mat = new THREE.SpriteMaterial({
      map: texture,
      color: 0xfff8eb,
      transparent: true,
      opacity: 0.16,
      depthWrite: false,
    });
    const sprite = new THREE.Sprite(mat);
    sprite.position.set(x + (rand() - 0.5) * 0.18, topY + 0.08, z + (rand() - 0.5) * 0.18);
    sprite.scale.set(0.22, 0.22, 1);
    particles.push({
      sprite,
      baseX: sprite.position.x,
      baseY: topY + 0.06,
      baseZ: sprite.position.z,
      phase: rand() * Math.PI * 2,
      speed: 0.42 + rand() * 0.26,
    });
  }
  return particles;
}

export function disposeObject3D(root: THREE.Object3D): void {
  root.traverse((obj) => {
    if (obj instanceof THREE.Mesh || obj instanceof THREE.InstancedMesh) {
      obj.geometry.dispose();
      if (Array.isArray(obj.material)) {
        obj.material.forEach((m) => m.dispose());
      } else {
        obj.material.dispose();
      }
    } else if (obj instanceof THREE.Sprite) {
      obj.material.dispose();
    }
  });
}
