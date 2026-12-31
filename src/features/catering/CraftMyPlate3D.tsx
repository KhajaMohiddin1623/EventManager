import { useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import {
  Check,
  ChefHat,
  Flame,
  Play,
  Plus,
  RotateCcw,
  Search,
  ShoppingBag,
  Sparkles,
  Soup,
  UtensilsCrossed,
} from 'lucide-react';
import type { CatalogItem, Recipe } from '../../types/database';
import {
  calculateCraftedPlateCost,
  resolveRecipePlatePrice,
} from '../../lib/visualAssets';
import { formatCurrency } from '../../lib/formatters';
import { Button } from '../../components/ui/Button';
import { Input } from '../../components/ui/Input';
import { FeastShowcase3D } from './FeastShowcase3D';
import {
  buildDishFood3D,
  classifyDishVisual,
  createCurvedBowlGeometry,
  createHammeredMetalBumpMap,
  createPourEffectRig,
  createSteamWispsForDish,
  createTableLinenTexture,
  disposeObject3D,
  type PourAnimationState,
  type SteamParticle,
} from './plateFood3D';

type CameraPreset = 'hero' | 'top' | 'side';

interface PlateSlotItem {
  recipe: Recipe;
  price: number;
}

function isCenterpieceDish(recipe: Recipe): boolean {
  const n = recipe.name.toLowerCase();
  const c = recipe.category.toLowerCase();
  return n.includes('biryani') || n.includes('rice') || c.includes('biryani') || c.includes('rice');
}

function renderDishBadge(recipe: Recipe) {
  const kind = classifyDishVisual(recipe);
  if (kind === 'chicken_biryani' || kind === 'mutton_biryani' || kind === 'bagara_rice' || kind === 'generic_rice') {
    return (
      <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-amber-100 text-amber-800 dark:bg-amber-900/50 dark:text-amber-300">
        <ChefHat className="h-5 w-5" />
      </span>
    );
  }
  if (kind === 'chicken_fry' || kind === 'generic_dry') {
    return (
      <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-rose-100 text-rose-800 dark:bg-rose-900/50 dark:text-rose-300">
        <Flame className="h-5 w-5" />
      </span>
    );
  }
  if (kind === 'bread_halwa' || kind === 'generic_sweet') {
    return (
      <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-orange-100 text-orange-800 dark:bg-orange-900/50 dark:text-orange-300">
        <Sparkles className="h-5 w-5" />
      </span>
    );
  }
  if (kind === 'rumali_roti') {
    return (
      <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-yellow-100 text-yellow-800 dark:bg-yellow-900/50 dark:text-yellow-300">
        <UtensilsCrossed className="h-5 w-5" />
      </span>
    );
  }
  return (
    <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-red-100 text-red-800 dark:bg-red-900/50 dark:text-red-300">
      <Soup className="h-5 w-5" />
    </span>
  );
}

function Plate3DCanvas({
  items,
  cameraPreset,
  zoom,
  replaySignal,
  isDragOver,
  onDropRecipeId,
  onDragLeave,
  onDragOver,
}: {
  items: PlateSlotItem[];
  cameraPreset: CameraPreset;
  zoom: number;
  replaySignal: number;
  isDragOver: boolean;
  onDropRecipeId: (recipeId: string) => void;
  onDragLeave: () => void;
  onDragOver: (e: React.DragEvent<HTMLDivElement>) => void;
}) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const plateGroupRef = useRef<THREE.Group | null>(null);
  const dishesGroupRef = useRef<THREE.Group | null>(null);
  const pourEffectsGroupRef = useRef<THREE.Group | null>(null);
  const steamGroupRef = useRef<THREE.Group | null>(null);
  const activePoursRef = useRef<PourAnimationState[]>([]);
  const steamParticlesRef = useRef<SteamParticle[]>([]);
  const prevIdsRef = useRef<string[]>([]);
  const prevReplayRef = useRef<number>(replaySignal);

  const orbitRef = useRef({
    yaw: 0.25,
    pitch: 0.66,
    targetYaw: 0.25,
    targetPitch: 0.66,
    zoom: 1,
    targetZoom: 1,
    dragging: false,
    lastX: 0,
    lastY: 0,
    autoSpin: true,
  });

  useEffect(() => {
    orbitRef.current.targetZoom = zoom;
  }, [zoom]);

  useEffect(() => {
    if (cameraPreset === 'top') {
      orbitRef.current.targetPitch = 1.48;
      orbitRef.current.targetYaw = 0;
      orbitRef.current.autoSpin = false;
    } else if (cameraPreset === 'side') {
      orbitRef.current.targetPitch = 0.34;
      orbitRef.current.autoSpin = true;
    } else {
      orbitRef.current.targetPitch = 0.66;
      orbitRef.current.autoSpin = true;
    }
  }, [cameraPreset]);

  // Initialize Three.js WebGL scene once
  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const width = Math.max(container.clientWidth, 320);
    const height = Math.max(container.clientHeight, 380);

    const scene = new THREE.Scene();

    const camera = new THREE.PerspectiveCamera(38, width / height, 0.1, 50);
    camera.position.set(0, 4.2, 5.1);
    camera.lookAt(0, 0.15, 0);

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    } catch {
      return;
    }

    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(width, height);
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.18;

    container.appendChild(renderer.domElement);

    // Warm hospitality studio 3-point lighting for rich specular sheen on gravies & rice grains
    const hemiLight = new THREE.HemisphereLight(0xfff9ee, 0x3b2314, 1.45);
    scene.add(hemiLight);

    const keyLight = new THREE.DirectionalLight(0xfff4df, 2.35);
    keyLight.position.set(3.8, 6.8, 4.4);
    keyLight.castShadow = true;
    keyLight.shadow.mapSize.width = 1024;
    keyLight.shadow.mapSize.height = 1024;
    keyLight.shadow.camera.near = 1;
    keyLight.shadow.camera.far = 18;
    keyLight.shadow.bias = -0.0005;
    scene.add(keyLight);

    const goldRimLight = new THREE.PointLight(0xf59e0b, 1.8, 14);
    goldRimLight.position.set(-3.6, 3.0, -3.2);
    scene.add(goldRimLight);

    const frontSpecLight = new THREE.PointLight(0xfffbeb, 1.1, 12);
    frontSpecLight.position.set(0.8, 2.6, 4.2);
    scene.add(frontSpecLight);

    // Banquet woven linen tablecloth beneath plate
    const linen = createTableLinenTexture();
    const tableMat = new THREE.MeshStandardMaterial({
      map: linen.map,
      bumpMap: linen.bumpMap,
      bumpScale: 0.008,
      roughness: 0.88,
      metalness: 0.02,
    });
    const tableDisk = new THREE.Mesh(new THREE.CylinderGeometry(3.45, 3.55, 0.08, 72), tableMat);
    tableDisk.position.y = -0.14;
    tableDisk.receiveShadow = true;
    scene.add(tableDisk);

    const tableGoldTrim = new THREE.Mesh(
      new THREE.TorusGeometry(3.42, 0.02, 16, 80),
      new THREE.MeshStandardMaterial({ color: 0xd4a038, metalness: 0.84, roughness: 0.22 })
    );
    tableGoldTrim.rotation.x = Math.PI / 2;
    tableGoldTrim.position.y = -0.095;
    scene.add(tableGoldTrim);

    // Master rotating plate group
    const plateGroup = new THREE.Group();
    plateGroupRef.current = plateGroup;
    scene.add(plateGroup);

    // Outer royal gold charger plate
    const goldMaterial = new THREE.MeshStandardMaterial({
      color: 0xd9a441,
      metalness: 0.86,
      roughness: 0.2,
    });
    const ivoryCeramicMaterial = new THREE.MeshStandardMaterial({
      color: 0xfcf8ef,
      roughness: 0.16,
      metalness: 0.05,
    });

    const chargerBase = new THREE.Mesh(
      new THREE.CylinderGeometry(2.42, 2.08, 0.1, 72),
      goldMaterial
    );
    chargerBase.position.y = -0.02;
    chargerBase.castShadow = true;
    chargerBase.receiveShadow = true;
    plateGroup.add(chargerBase);

    const chargerRim = new THREE.Mesh(new THREE.TorusGeometry(2.39, 0.055, 20, 96), goldMaterial);
    chargerRim.rotation.x = Math.PI / 2;
    chargerRim.position.y = 0.035;
    chargerRim.castShadow = true;
    plateGroup.add(chargerRim);

    // Inner ivory porcelain dining plate
    const innerPlate = new THREE.Mesh(
      new THREE.CylinderGeometry(2.15, 1.88, 0.08, 72),
      ivoryCeramicMaterial
    );
    innerPlate.position.y = 0.04;
    innerPlate.receiveShadow = true;
    plateGroup.add(innerPlate);

    const innerGoldFiligree = new THREE.Mesh(
      new THREE.TorusGeometry(2.0, 0.018, 12, 96),
      goldMaterial
    );
    innerGoldFiligree.rotation.x = Math.PI / 2;
    innerGoldFiligree.position.y = 0.082;
    plateGroup.add(innerGoldFiligree);

    const dishesGroup = new THREE.Group();
    dishesGroupRef.current = dishesGroup;
    plateGroup.add(dishesGroup);

    const pourEffectsGroup = new THREE.Group();
    pourEffectsGroupRef.current = pourEffectsGroup;
    plateGroup.add(pourEffectsGroup);

    const steamGroup = new THREE.Group();
    steamGroupRef.current = steamGroup;
    plateGroup.add(steamGroup);

    const onResize = () => {
      if (!container) return;
      const w = Math.max(container.clientWidth, 260);
      const h = Math.max(container.clientHeight, 260);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };
    window.addEventListener('resize', onResize);
    const resizeObserver =
      typeof ResizeObserver !== 'undefined' ? new ResizeObserver(onResize) : null;
    resizeObserver?.observe(container);

    let rafId = 0;
    const clock = new THREE.Clock();

    const animate = () => {
      rafId = requestAnimationFrame(animate);
      const dt = Math.min(clock.getDelta(), 0.05);
      const elapsedSec = clock.elapsedTime;
      const orb = orbitRef.current;

      if (orb.autoSpin && !orb.dragging) {
        orb.targetYaw += dt * 0.16;
      }

      orb.yaw += (orb.targetYaw - orb.yaw) * 0.1;
      orb.pitch += (orb.targetPitch - orb.pitch) * 0.1;
      orb.zoom += (orb.targetZoom - orb.zoom) * 0.1;

      const radius = 6.25 / Math.max(0.65, Math.min(1.6, orb.zoom));
      const clampedPitch = Math.max(0.24, Math.min(1.5, orb.pitch));
      camera.position.set(
        Math.sin(orb.yaw) * Math.cos(clampedPitch) * radius,
        Math.sin(clampedPitch) * radius,
        Math.cos(orb.yaw) * Math.cos(clampedPitch) * radius
      );
      camera.lookAt(0, 0.2, 0);

      // Run physically natural per-dish serving animations
      const now = performance.now();
      const remainingPours: PourAnimationState[] = [];
      for (const pour of activePoursRef.current) {
        const t = Math.min(1, (now - pour.startTime) / pour.durationMs);

        if (pour.style === 'place_stack' || pour.style === 'place_pieces') {
          // Roti/Naan placed one by one; Chicken Fry/Dry pieces placed gently with tiny bounce
          for (const item of pour.subItems) {
            const localT = (t - item.delay) / item.duration;
            if (localT <= 0) {
              item.object.visible = false;
            } else if (localT >= 1) {
              item.object.visible = true;
              item.object.position.copy(item.targetPos);
              item.object.rotation.copy(item.targetRot);
            } else {
              item.object.visible = true;
              const ease = 1 - Math.pow(1 - localT, 3);
              // Gentle arc/settle without stretching or pouring
              const settleBounce =
                pour.style === 'place_pieces' && localT > 0.72
                  ? Math.sin(((localT - 0.72) / 0.28) * Math.PI) * 0.022
                  : 0;
              item.object.position.lerpVectors(item.startPos, item.targetPos, ease);
              item.object.position.y += settleBounce;
              item.object.rotation.set(
                item.startRot.x + (item.targetRot.x - item.startRot.x) * ease,
                item.startRot.y + (item.targetRot.y - item.startRot.y) * ease,
                item.startRot.z + (item.targetRot.z - item.startRot.z) * ease
              );
            }
          }
        } else {
          // Utensil-based serving: pour_gravy, scoop_rice, scoop_sweet
          const fillEase = 1 - Math.pow(1 - Math.min(1, t / 0.85), 3);
          const minScaleY = pour.style === 'pour_gravy' ? 0.35 : 0.65;
          pour.foodGroup.scale.set(
            0.94 + 0.06 * fillEase,
            minScaleY + (1 - minScaleY) * fillEase,
            0.94 + 0.06 * fillEase
          );

          if (pour.utensilGroup) {
            const slideIn = Math.min(1, t / 0.22);
            const liftOut = t > 0.74 ? (t - 0.74) / 0.26 : 0;
            const actionPhase =
              t >= 0.16 && t <= 0.78 ? Math.sin(((t - 0.16) / 0.62) * Math.PI) : 0;
            const baseHeight = pour.targetTopY + (pour.style === 'pour_gravy' ? 0.72 : 0.44);
            pour.utensilGroup.position.x =
              0.14 + (1 - slideIn) * 0.85 + liftOut * 0.95;
            pour.utensilGroup.position.y =
              baseHeight + (1 - slideIn) * 0.25 + liftOut * 0.65;
            pour.utensilGroup.rotation.z =
              actionPhase * (pour.style === 'pour_gravy' ? 0.72 : 0.42);
          }

          if (pour.streamMesh) {
            const streamVis =
              t >= 0.18 && t <= 0.76 ? Math.sin(((t - 0.18) / 0.58) * Math.PI) : 0;
            pour.streamMesh.scale.set(
              0.55 + 0.45 * streamVis,
              Math.max(0.01, streamVis),
              0.55 + 0.45 * streamVis
            );
            const streamMat = pour.streamMesh.material as THREE.MeshStandardMaterial;
            streamMat.opacity = 0.94 * streamVis;
          }

          if (pour.rippleMesh) {
            const rPhase = (t * 2.1) % 1;
            const rScale = 0.5 + rPhase * (pour.bowlRadius * 4.8);
            pour.rippleMesh.scale.set(rScale, rScale, 1);
            const rMat = pour.rippleMesh.material as THREE.MeshBasicMaterial;
            rMat.opacity = (1 - rPhase) * 0.6 * (1 - t);
          }

          for (const drop of pour.droplets) {
            const localT = (t - 0.15 - drop.startOffset) / 0.42;
            if (localT >= 0 && localT <= 1) {
              drop.mesh.visible = true;
              const fallY = pour.targetTopY + 0.52 * (1 - localT * localT);
              drop.mesh.position.set(
                drop.radialX * localT,
                Math.max(pour.targetTopY + 0.02, fallY),
                drop.radialZ * localT
              );
              drop.mesh.rotation.x += dt * 4;
            } else {
              drop.mesh.visible = false;
            }
          }
        }

        if (t < 1) {
          remainingPours.push(pour);
        } else {
          for (const item of pour.subItems) {
            item.object.visible = true;
            item.object.position.copy(item.targetPos);
            item.object.rotation.copy(item.targetRot);
          }
          pour.foodGroup.scale.set(1, 1, 1);
          pourEffectsGroup.remove(pour.pourGroup);
          disposeObject3D(pour.pourGroup);
        }
      }
      activePoursRef.current = remainingPours;

      // Soft feathered warm steam wisps rising gently
      for (const s of steamParticlesRef.current) {
        const cycle = (elapsedSec * s.speed + s.phase) % 1;
        s.sprite.position.y = s.baseY + cycle * 0.48;
        s.sprite.position.x = s.baseX + Math.sin(elapsedSec * 1.6 + s.phase) * 0.05;
        const size = 0.2 + cycle * 0.34;
        s.sprite.scale.set(size, size, 1);
        s.sprite.material.opacity = Math.sin(cycle * Math.PI) * 0.18;
      }

      renderer.render(scene, camera);
    };
    animate();

    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('resize', onResize);
      resizeObserver?.disconnect();
      activePoursRef.current = [];
      steamParticlesRef.current = [];
      disposeObject3D(scene);
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, []);

  // Rebuild 3D food bowls and trigger realistic pouring/serving animation on newly added dishes
  useEffect(() => {
    const dishesGroup = dishesGroupRef.current;
    const pourEffectsGroup = pourEffectsGroupRef.current;
    const steamGroup = steamGroupRef.current;
    if (!dishesGroup || !pourEffectsGroup || !steamGroup) return;

    while (dishesGroup.children.length > 0) {
      const child = dishesGroup.children[0];
      dishesGroup.remove(child);
      disposeObject3D(child);
    }
    while (pourEffectsGroup.children.length > 0) {
      const child = pourEffectsGroup.children[0];
      pourEffectsGroup.remove(child);
      disposeObject3D(child);
    }
    while (steamGroup.children.length > 0) {
      const child = steamGroup.children[0];
      steamGroup.remove(child);
      disposeObject3D(child);
    }
    activePoursRef.current = [];
    steamParticlesRef.current = [];

    const currentIds = items.map((i) => i.recipe.id);
    const replayTriggered = replaySignal !== prevReplayRef.current;
    prevReplayRef.current = replaySignal;
    const newlyAdded = replayTriggered
      ? currentIds
      : currentIds.filter((id) => !prevIdsRef.current.includes(id));
    prevIdsRef.current = currentIds;

    if (items.length === 0) return;

    const hammeredBump = createHammeredMetalBumpMap();
    const copperMaterial = new THREE.MeshStandardMaterial({
      color: 0xc87533,
      bumpMap: hammeredBump,
      bumpScale: 0.012,
      metalness: 0.82,
      roughness: 0.24,
    });
    const brassRimMaterial = new THREE.MeshStandardMaterial({
      color: 0xe6b85c,
      bumpMap: hammeredBump,
      bumpScale: 0.008,
      metalness: 0.88,
      roughness: 0.18,
    });
    const sidePlateMat = new THREE.MeshStandardMaterial({
      color: 0xfaf4e6,
      roughness: 0.18,
      metalness: 0.04,
    });

    const centerIdx = items.findIndex((item) => isCenterpieceDish(item.recipe));
    const effectiveCenterIdx = centerIdx >= 0 ? centerIdx : items.length >= 3 ? 0 : -1;
    const outerItems = items.filter((_, idx) => idx !== effectiveCenterIdx);

    const buildDishMesh = (
      item: PlateSlotItem,
      x: number,
      z: number,
      radius: number,
      height: number,
      isCenter: boolean
    ) => {
      const holder = new THREE.Group();
      holder.name = item.recipe.id;
      holder.position.set(x, 0, z);

      const kind = classifyDishVisual(item.recipe);
      const isFlatBread = kind === 'rumali_roti';
      const vesselHeight = isFlatBread ? 0.035 : isCenter ? 0.14 : height;
      const foodBaseY = 0.085 + vesselHeight;

      if (isFlatBread) {
        // Low bone-china side plate with fine gold rim for folded Rumali Rotis
        const platter = new THREE.Mesh(
          new THREE.CylinderGeometry(radius * 0.99, radius * 0.84, vesselHeight, 48),
          sidePlateMat
        );
        platter.position.y = 0.085 + vesselHeight / 2;
        platter.receiveShadow = true;
        holder.add(platter);

        const platterGoldRim = new THREE.Mesh(
          new THREE.TorusGeometry(radius * 0.96, 0.01, 10, 52),
          brassRimMaterial
        );
        platterGoldRim.rotation.x = Math.PI / 2;
        platterGoldRim.position.y = 0.085 + vesselHeight + 0.002;
        holder.add(platterGoldRim);
      } else {
        // Curved hammered copper / royal brass katori or shallow biryani handi (LatheGeometry)
        const bowl = new THREE.Mesh(
          createCurvedBowlGeometry(radius, vesselHeight, isCenter),
          isCenter ? brassRimMaterial : copperMaterial
        );
        bowl.position.y = 0.085;
        bowl.castShadow = true;
        bowl.receiveShadow = true;
        holder.add(bowl);

        const rim = new THREE.Mesh(
          new THREE.TorusGeometry(radius * 1.0, 0.016, 12, 52),
          brassRimMaterial
        );
        rim.rotation.x = Math.PI / 2;
        rim.position.y = 0.085 + vesselHeight;
        holder.add(rim);
      }

      // True sculpted 3D food inside vessel (no 2D photo circles!)
      const { group: foodGroup, kind: resolvedKind } = buildDishFood3D(
        item.recipe,
        radius,
        foodBaseY
      );
      holder.add(foodGroup);
      dishesGroup.add(holder);

      // Gentle soft steam wisps on warm dishes
      if (!isFlatBread) {
        const wisps = createSteamWispsForDish(
          x,
          foodBaseY + (isCenter ? radius * 0.42 : 0.06),
          z,
          item.recipe.name.length * 13
        );
        wisps.forEach((w) => {
          steamGroup.add(w.sprite);
          steamParticlesRef.current.push(w);
        });
      }

      // Trigger realistic serving / pouring animation when newly dropped/added
      if (newlyAdded.includes(item.recipe.id)) {
        const rig = createPourEffectRig({
          id: item.recipe.id,
          kind: resolvedKind,
          targetX: x,
          targetZ: z,
          targetTopY: foodBaseY,
          bowlRadius: radius,
          foodGroup,
        });
        pourEffectsGroup.add(rig.pourGroup);
        activePoursRef.current.push(rig);
      }
    };

    if (effectiveCenterIdx >= 0) {
      buildDishMesh(items[effectiveCenterIdx], 0, 0, 0.76, 0.14, true);
    }

    const ringRadius = effectiveCenterIdx >= 0 ? 1.34 : outerItems.length <= 2 ? 0.86 : 1.16;
    const bowlRadius = outerItems.length <= 3 ? 0.5 : outerItems.length <= 5 ? 0.44 : 0.38;

    outerItems.forEach((item, idx) => {
      const angle = (idx / Math.max(outerItems.length, 1)) * Math.PI * 2 - Math.PI / 2;
      const x = Math.cos(angle) * ringRadius;
      const z = Math.sin(angle) * ringRadius;
      buildDishMesh(item, x, z, bowlRadius, 0.2, false);
    });
  }, [items, replaySignal]);

  return (
    <div
      ref={containerRef}
      onDragOver={onDragOver}
      onDragLeave={onDragLeave}
      onDrop={(e) => {
        e.preventDefault();
        const recipeId = e.dataTransfer.getData('text/plain');
        if (recipeId) onDropRecipeId(recipeId);
      }}
      onPointerDown={(e) => {
        orbitRef.current.dragging = true;
        orbitRef.current.autoSpin = false;
        orbitRef.current.lastX = e.clientX;
        orbitRef.current.lastY = e.clientY;
      }}
      onPointerMove={(e) => {
        if (!orbitRef.current.dragging) return;
        const dx = e.clientX - orbitRef.current.lastX;
        const dy = e.clientY - orbitRef.current.lastY;
        orbitRef.current.lastX = e.clientX;
        orbitRef.current.lastY = e.clientY;
        orbitRef.current.targetYaw += dx * 0.008;
        orbitRef.current.targetPitch = Math.max(
          0.24,
          Math.min(1.5, orbitRef.current.targetPitch + dy * 0.006)
        );
      }}
      onPointerUp={() => {
        orbitRef.current.dragging = false;
      }}
      onPointerLeave={() => {
        orbitRef.current.dragging = false;
      }}
      className={`relative h-[300px] sm:h-[380px] lg:h-[440px] w-full touch-none select-none overflow-hidden rounded-2xl sm:rounded-3xl border transition-all cursor-grab active:cursor-grabbing ${
        isDragOver
          ? 'border-amber-400 ring-4 ring-amber-400/30 bg-gradient-to-b from-stone-900 via-amber-950/70 to-stone-950'
          : 'border-[var(--border-subtle)] bg-gradient-to-b from-stone-900 via-[#1f1512] to-stone-950'
      }`}
    >
      {items.length === 0 && (
        <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center px-6 text-center">
          <div className="rounded-2xl border border-amber-400/30 bg-black/55 px-6 py-4 backdrop-blur-md">
            <Sparkles className="mx-auto mb-2 h-6 w-6 text-amber-300" />
            <p className="font-editorial text-lg font-bold text-amber-100">
              Your 3D Banquet Plate is Ready
            </p>
            <p className="mt-1 text-xs text-stone-300">
              Drag any dish here or click to watch it served &amp; poured in 3D onto your plate.
            </p>
          </div>
        </div>
      )}

      {isDragOver && (
        <div className="pointer-events-none absolute inset-0 flex items-center justify-center bg-amber-500/15 backdrop-blur-[1px]">
          <div className="rounded-2xl border-2 border-dashed border-amber-300 bg-stone-950/85 px-6 py-3 text-sm font-semibold text-amber-200 shadow-xl">
            Drop dish to serve onto your 3D Plate
          </div>
        </div>
      )}
    </div>
  );
}

export function CraftMyPlate3D({
  recipes,
  catalogItems = [],
  guestCount,
  currencySymbol,
  currencyCode,
  eventLabel,
  canAddToEvent = false,
  onAddCraftedPlate,
}: {
  recipes: Recipe[];
  catalogItems?: CatalogItem[];
  guestCount: number;
  currencySymbol: string;
  currencyCode: string;
  eventLabel?: string;
  canAddToEvent?: boolean;
  onAddCraftedPlate?: (payload: {
    plateName: string;
    perPlatePrice: number;
    selectedRecipes: Recipe[];
  }) => Promise<void>;
}) {
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [search, setSearch] = useState('');
  const [cameraPreset, setCameraPreset] = useState<CameraPreset>('hero');
  const [studioMode, setStudioMode] = useState<'feast' | 'plate'>('feast');
  const [replaySignal, setReplaySignal] = useState(0);
  const [isDragOver, setIsDragOver] = useState(false);
  const [plateName, setPlateName] = useState('Custom Banquet Plate');
  const [saving, setSaving] = useState(false);

  const filteredRecipes = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return recipes;
    return recipes.filter(
      (r) => r.name.toLowerCase().includes(q) || r.category.toLowerCase().includes(q)
    );
  }, [recipes, search]);

  const selectedItems: PlateSlotItem[] = useMemo(() => {
    return selectedIds
      .map((id) => recipes.find((r) => r.id === id))
      .filter((r): r is Recipe => Boolean(r))
      .map((recipe) => ({
        recipe,
        price: resolveRecipePlatePrice(recipe, catalogItems),
      }));
  }, [selectedIds, recipes, catalogItems]);

  const totals = useMemo(
    () => calculateCraftedPlateCost(selectedItems, guestCount),
    [selectedItems, guestCount]
  );

  const toggleDish = (recipeId: string) => {
    setSelectedIds((prev) =>
      prev.includes(recipeId) ? prev.filter((id) => id !== recipeId) : [...prev, recipeId]
    );
  };

  const addDishById = (recipeId: string) => {
    setSelectedIds((prev) => (prev.includes(recipeId) ? prev : [...prev, recipeId]));
  };

  const handleSaveToEvent = async () => {
    if (!onAddCraftedPlate || selectedItems.length === 0) return;
    setSaving(true);
    try {
      await onAddCraftedPlate({
        plateName: plateName.trim() || `Custom Plate (${selectedItems.length} Dishes)`,
        perPlatePrice: totals.perPlateCost,
        selectedRecipes: selectedItems.map((i) => i.recipe),
      });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="grid grid-cols-1 gap-5 xl:grid-cols-12">
      {/* Left: Simple Dish Picker (Drag or Click) */}
      <div className="xl:col-span-4 space-y-3 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4">
        <div className="flex items-center justify-between">
          <h3 className="font-display text-sm font-bold">Select Dishes</h3>
          <span className="text-[11px] text-[var(--text-muted)]">Drag onto plate or click</span>
        </div>

        <div className="relative">
          <Input
            placeholder="Search dishes..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
          <Search className="pointer-events-none absolute right-3 top-2.5 h-4 w-4 text-[var(--text-muted)]" />
        </div>

        <div className="max-h-[260px] xl:max-h-[460px] space-y-2 overflow-y-auto pr-1">
          {filteredRecipes.length === 0 ? (
            <p className="py-8 text-center text-xs text-[var(--text-muted)]">No dishes found.</p>
          ) : (
            filteredRecipes.map((recipe) => {
              const isSelected = selectedIds.includes(recipe.id);
              const price = resolveRecipePlatePrice(recipe, catalogItems);
              return (
                <div
                  key={recipe.id}
                  draggable
                  onDragStart={(e) => {
                    e.dataTransfer.setData('text/plain', recipe.id);
                    e.dataTransfer.effectAllowed = 'copy';
                  }}
                  onClick={() => toggleDish(recipe.id)}
                  className={`flex items-center gap-3 rounded-2xl border p-2.5 transition-all cursor-grab active:cursor-grabbing ${
                    isSelected
                      ? 'border-champagne-600 bg-champagne-50/75 dark:bg-champagne-950/35'
                      : 'border-[var(--border-subtle)] hover:border-champagne-400 hover:bg-[var(--bg-subtle)]/60'
                  }`}
                >
                  {renderDishBadge(recipe)}
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-semibold">{recipe.name}</p>
                    <p className="font-mono-num text-xs font-bold text-champagne-700 dark:text-champagne-300">
                      {formatCurrency(price, currencySymbol, currencyCode)} / plate
                    </p>
                  </div>
                  <span
                    className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full ${
                      isSelected
                        ? 'bg-emerald-600 text-white'
                        : 'bg-[var(--bg-subtle)] text-[var(--text-secondary)]'
                    }`}
                  >
                    {isSelected ? (
                      <Check className="h-3.5 w-3.5" />
                    ) : (
                      <Plus className="h-3.5 w-3.5" />
                    )}
                  </span>
                </div>
              );
            })
          )}
        </div>
      </div>

      {/* Right: 3D Feast Studio (12-Stage) / Interactive Serving Plate + Cost Bar */}
      <div className="xl:col-span-8 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="inline-flex rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-1 text-xs">
            <button
              type="button"
              onClick={() => setStudioMode('feast')}
              className={`rounded-lg px-3 py-1.5 font-semibold transition-all cursor-pointer ${
                studioMode === 'feast'
                  ? 'bg-[#1c1917] text-[#faf8f4] dark:bg-champagne-400 dark:text-[#111110]'
                  : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
              }`}
            >
              12-Stage Feast Studio
            </button>
            <button
              type="button"
              onClick={() => setStudioMode('plate')}
              className={`rounded-lg px-3 py-1.5 font-semibold transition-all cursor-pointer ${
                studioMode === 'plate'
                  ? 'bg-[#1c1917] text-[#faf8f4] dark:bg-champagne-400 dark:text-[#111110]'
                  : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
              }`}
            >
              Interactive Serving Plate
            </button>
          </div>
          <p className="text-[11px] text-[var(--text-muted)]">
            {selectedItems.length > 0
              ? `Live menu synced (${selectedItems.length} selected dishes)`
              : 'Showing signature feast — select dishes on the left to update the 3D menu'}
          </p>
        </div>

        {studioMode === 'feast' ? (
          <FeastShowcase3D
            menuItems={selectedItems.map((i) => ({ name: i.recipe.name, price: i.price }))}
            guestCount={guestCount}
            currencySymbol={currencySymbol}
          />
        ) : (
        <div className="relative">
          <Plate3DCanvas
            items={selectedItems}
            cameraPreset={cameraPreset}
            zoom={1}
            replaySignal={replaySignal}
            isDragOver={isDragOver}
            onDragOver={(e) => {
              e.preventDefault();
              if (!isDragOver) setIsDragOver(true);
            }}
            onDragLeave={() => setIsDragOver(false)}
            onDropRecipeId={(id) => {
              setIsDragOver(false);
              addDishById(id);
            }}
          />

          {/* Compact View, Replay Pour & Clear Controls */}
          <div className="absolute right-3 top-3 flex items-center gap-1 rounded-xl border border-white/15 bg-black/55 p-1 backdrop-blur-md">
            <button
              type="button"
              onClick={() => setCameraPreset((p) => (p === 'top' ? 'hero' : 'top'))}
              className="rounded-lg px-2.5 py-1 text-[11px] font-medium text-stone-100 hover:bg-white/10 cursor-pointer"
            >
              {cameraPreset === 'top' ? '3D View' : 'Top View'}
            </button>
            {selectedItems.length > 0 && (
              <>
                <button
                  type="button"
                  onClick={() => setReplaySignal((s) => s + 1)}
                  className="flex items-center gap-1 rounded-lg px-2 py-1 text-[11px] font-medium text-amber-200 hover:bg-white/10 cursor-pointer"
                  title="Replay Serving Pour"
                >
                  <Play className="h-3 w-3" /> Serve
                </button>
                <button
                  type="button"
                  onClick={() => setSelectedIds([])}
                  className="rounded-lg p-1.5 text-rose-300 hover:bg-rose-950/60 cursor-pointer"
                  title="Clear Plate"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                </button>
              </>
            )}
          </div>
        </div>
        )}

        {/* Clean Plate Summary & Add Button */}
        <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4 flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
          <div className="w-full lg:w-64">
            <Input
              label={eventLabel ? `Plate Name (${eventLabel})` : 'Plate Name'}
              value={plateName}
              onChange={(e) => setPlateName(e.target.value)}
            />
          </div>

          <div className="flex flex-wrap items-center justify-between sm:justify-start gap-4 sm:gap-5">
            <div>
              <p className="text-[11px] text-[var(--text-muted)]">
                Per Plate ({selectedItems.length} {selectedItems.length === 1 ? 'dish' : 'dishes'})
              </p>
              <p className="font-mono-num text-lg sm:text-xl font-extrabold text-champagne-700 dark:text-champagne-300">
                {formatCurrency(totals.perPlateCost, currencySymbol, currencyCode)}
              </p>
            </div>
            <div>
              <p className="text-[11px] text-[var(--text-muted)]">{guestCount} Guests Total</p>
              <p className="font-mono-num text-lg sm:text-xl font-bold">
                {formatCurrency(totals.eventTotal, currencySymbol, currencyCode)}
              </p>
            </div>

            {canAddToEvent && onAddCraftedPlate && (
              <Button
                className="w-full sm:w-auto"
                loading={saving}
                disabled={selectedItems.length === 0}
                icon={<ShoppingBag className="h-4 w-4" />}
                onClick={() => void handleSaveToEvent()}
              >
                Add Plate to Event
              </Button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
