import * as THREE from 'three';
import { createBuildings, BuildingsHandle } from './buildings/buildingsBuilder';
import { createLandmarks, LandmarksHandle } from './buildings/landmarksBuilder';
import { createAvatar, AvatarHandle } from './characters/avatarBuilder';
import { createPet, PetHandle } from './characters/petBuilder';
import { CameraController } from './controls/cameraController';
import { createParticles, ParticlesHandle } from './effects/particles';
import { createSky, SkyHandle } from './effects/skyBuilder';
import { createOceanMaterial, OceanShaderUniforms } from './shaders/oceanShader';
import { createSnowUniforms, SnowShaderUniforms } from './shaders/snowPatch';
import { createDigits2027, DigitsHandle } from './terrain/digits2027';
import { createNature, NatureHandle } from './terrain/natureBuilder';
import { createTerrain, TerrainHandle } from './terrain/terrainBuilder';
import {
  BUILDING_DEFS,
  BuildingId,
  IslandClickEvent,
  IslandHoverInfo,
  IslandObjectKind,
  IslandSceneCallbacks,
  IslandSceneHandle,
  IslandStateSnapshot,
  isBuildingUnlocked,
} from './types';

/**
 * Checks whether WebGL can be initialized in the current browser context.
 */
export function isWebGLAvailable(): boolean {
  if (typeof window === 'undefined' || typeof document === 'undefined') {
    return false;
  }
  try {
    const canvas = document.createElement('canvas');
    const gl =
      canvas.getContext('webgl2', { failIfMajorPerformanceCaveat: false }) ||
      canvas.getContext('webgl', { failIfMajorPerformanceCaveat: false }) ||
      canvas.getContext('experimental-webgl');
    return Boolean(gl);
  } catch {
    return false;
  }
}

function prefersReducedMotionQuery(): boolean {
  if (typeof window === 'undefined' || !window.matchMedia) return false;
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

export class IslandScene implements IslandSceneHandle {
  private container: HTMLElement;
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private cameraController: CameraController;

  private snowUniforms: SnowShaderUniforms;
  private oceanUniforms: OceanShaderUniforms;

  private sky: SkyHandle;
  private terrain: TerrainHandle;
  private digits: DigitsHandle;
  private nature: NatureHandle;
  private buildings: BuildingsHandle;
  private landmarks: LandmarksHandle;
  private avatar: AvatarHandle;
  private pet: PetHandle;
  private particles: ParticlesHandle;

  private state: IslandStateSnapshot;
  private callbacks: IslandSceneCallbacks;
  private dayProgressOverride: number | null = null;

  private raycaster = new THREE.Raycaster();
  private pointerNdc = new THREE.Vector2();
  private hitTargets: THREE.Object3D[] = [];

  private rafId: number | null = null;
  private clock = new THREE.Clock();
  private elapsed = 0;
  private disposed = false;
  private resizeObserver: ResizeObserver | null = null;
  private currentSnow = 1;
  private currentCold = 1;

  constructor(
    container: HTMLElement,
    initialState: IslandStateSnapshot,
    callbacks: IslandSceneCallbacks = {}
  ) {
    this.container = container;
    this.state = initialState;
    this.callbacks = callbacks;
    this.dayProgressOverride = initialState.dayProgress ?? null;

    const width = Math.max(container.clientWidth, 1);
    const height = Math.max(container.clientHeight, 1);

    this.renderer = new THREE.WebGLRenderer({
      antialias: true,
      alpha: false,
      powerPreference: 'high-performance',
      preserveDrawingBuffer: true,
    });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.setSize(width, height);
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.05;

    this.renderer.domElement.style.display = 'block';
    this.renderer.domElement.style.width = '100%';
    this.renderer.domElement.style.height = '100%';
    this.container.appendChild(this.renderer.domElement);

    this.renderer.domElement.addEventListener(
      'webglcontextlost',
      this.handleContextLost,
      false
    );

    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(32, width / height, 0.5, 420);

    // Uniforms & Sky
    this.snowUniforms = createSnowUniforms();
    this.sky = createSky(this.scene);

    // Ocean plane
    const ocean = createOceanMaterial();
    this.oceanUniforms = ocean.uniforms;
    const oceanMesh = new THREE.Mesh(
      new THREE.PlaneGeometry(360, 360, 96, 96),
      ocean.material
    );
    oceanMesh.rotation.x = -Math.PI / 2;
    oceanMesh.position.y = -0.05;
    oceanMesh.receiveShadow = true;
    this.scene.add(oceanMesh);

    // Terrain, Digits, Nature
    this.terrain = createTerrain(this.snowUniforms);
    this.scene.add(this.terrain.group);

    this.digits = createDigits2027(this.snowUniforms, initialState.year ?? 2027);
    this.scene.add(this.digits.group);

    this.nature = createNature(this.snowUniforms);
    this.scene.add(this.nature.group);

    // Buildings & Landmarks
    this.buildings = createBuildings(this.snowUniforms);
    this.scene.add(this.buildings.group);

    this.landmarks = createLandmarks(this.snowUniforms);
    this.scene.add(this.landmarks.group);

    // Avatar & Pet placed beside the starting camp / front plaza
    this.avatar = createAvatar(initialState.avatar);
    this.avatar.group.position.set(-1.35, 0.92, 8.15);
    this.avatar.group.rotation.y = 0.25;
    this.scene.add(this.avatar.group);

    this.pet = createPet(initialState.pet);
    this.scene.add(this.pet.group);

    // Particles
    this.particles = createParticles();
    this.scene.add(this.particles.group);

    // Camera controls & raycasting
    this.cameraController = new CameraController({
      camera: this.camera,
      domElement: this.renderer.domElement,
      onTap: this.handleTap,
      onHoverMove: this.handleHoverMove,
      onHoverLeave: this.handleHoverLeave,
    });

    this.rebuildHitTargets();
    this.observeResize();

    this.animate();
    this.callbacks.onReady?.();
  }

  private handleContextLost = (e: Event) => {
    e.preventDefault();
    this.callbacks.onContextLost?.();
  };

  private observeResize() {
    if (typeof ResizeObserver !== 'undefined') {
      this.resizeObserver = new ResizeObserver((entries) => {
        for (const entry of entries) {
          const w = Math.max(entry.contentRect.width, 1);
          const h = Math.max(entry.contentRect.height, 1);
          this.resize(w, h);
        }
      });
      this.resizeObserver.observe(this.container);
    }
  }

  private resize(width: number, height: number) {
    if (this.disposed) return;
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(width, height);
  }

  private rebuildHitTargets() {
    this.hitTargets = [
      ...this.buildings.hitboxes,
      ...this.landmarks.hitboxes,
      this.avatar.hitbox,
      this.pet.hitbox,
    ];
  }

  private getEffectiveMetrics(): {
    xp: number;
    warmth: number;
    goalCompleted: boolean;
    collectibles: string[];
  } {
    const preview = this.dayProgressOverride ?? this.state.dayProgress ?? null;
    if (preview !== null && preview !== undefined) {
      const p = THREE.MathUtils.clamp(preview, 0, 1);
      // Map Day 1 -> Day 365 preview cleanly across 0..45,000 XP and 5..100 warmth
      const previewXp = Math.round(Math.pow(p, 1.35) * 45000);
      const previewWarmth = Math.round(4 + p * 96);
      return {
        xp: previewXp,
        warmth: previewWarmth,
        goalCompleted: p >= 0.9,
        collectibles:
          p >= 0.75
            ? ['umbrella', 'sailboat', 'swan', 'balloon']
            : p >= 0.45
              ? ['umbrella', 'sailboat']
              : [],
      };
    }

    return {
      xp: this.state.xp,
      warmth: this.state.warmth,
      goalCompleted: Boolean(this.state.goalCompleted),
      collectibles: this.state.collectibles ?? [],
    };
  }

  private raycastAt(clientX: number, clientY: number) {
    const rect = this.renderer.domElement.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return null;

    this.pointerNdc.x = ((clientX - rect.left) / rect.width) * 2 - 1;
    this.pointerNdc.y = -((clientY - rect.top) / rect.height) * 2 + 1;

    this.raycaster.setFromCamera(this.pointerNdc, this.camera);
    // Keep hitTargets fresh in case friend islands changed
    this.rebuildHitTargets();

    const hits = this.raycaster.intersectObjects(this.hitTargets, false);
    for (const hit of hits) {
      const obj = hit.object;
      if (this.isObjectEffectivelyVisible(obj)) {
        return {
          obj,
          screenX: clientX - rect.left,
          screenY: clientY - rect.top,
        };
      }
    }
    return null;
  }

  private isObjectEffectivelyVisible(obj: THREE.Object3D): boolean {
    let curr: THREE.Object3D | null = obj;
    while (curr) {
      if (!curr.visible) return false;
      curr = curr.parent;
    }
    return true;
  }

  private handleHoverMove = (clientX: number, clientY: number) => {
    const hit = this.raycastAt(clientX, clientY);
    if (!hit) {
      this.renderer.domElement.style.cursor = 'grab';
      this.callbacks.onHover?.(null);
      return;
    }

    this.renderer.domElement.style.cursor = 'pointer';
    const data = hit.obj.userData as {
      kind: IslandObjectKind;
      id: string;
      label: string;
    };
    const { xp } = this.getEffectiveMetrics();
    const unlocked =
      data.kind === 'building'
        ? isBuildingUnlocked(data.id as BuildingId, xp)
        : true;

    const info: IslandHoverInfo = {
      kind: data.kind,
      id: data.id,
      label: data.label,
      subtitle:
        data.kind === 'building'
          ? unlocked
            ? BUILDING_DEFS[data.id as BuildingId]?.description
            : `Unlocks at ${BUILDING_DEFS[data.id as BuildingId]?.unlockXp.toLocaleString()} XP`
          : undefined,
      unlocked,
      screenX: hit.screenX,
      screenY: hit.screenY,
    };
    this.callbacks.onHover?.(info);
  };

  private handleHoverLeave = () => {
    this.renderer.domElement.style.cursor = 'grab';
    this.callbacks.onHover?.(null);
  };

  private handleTap = (clientX: number, clientY: number) => {
    const hit = this.raycastAt(clientX, clientY);
    if (!hit) return;

    const data = hit.obj.userData as {
      kind: IslandObjectKind;
      id: string;
      label: string;
    };
    const { xp } = this.getEffectiveMetrics();
    const unlocked =
      data.kind === 'building'
        ? isBuildingUnlocked(data.id as BuildingId, xp)
        : true;

    const evt: IslandClickEvent = {
      kind: data.kind,
      id: data.id,
      label: data.label,
      unlocked,
    };
    this.callbacks.onClick?.(evt);

    if (data.kind === 'building') {
      const bId = data.id as BuildingId;
      if (unlocked) {
        this.focusBuilding(bId);
        this.triggerBurst(bId, 16);
      }
      this.callbacks.onBuildingClick?.(bId, unlocked);
    } else if (data.kind === 'avatar') {
      this.waveAvatar(true);
      this.triggerBurst('avatar', 14);
      this.callbacks.onAvatarClick?.();
    } else if (data.kind === 'pet') {
      this.hopPet();
      this.triggerBurst('pet', 12);
      this.callbacks.onPetClick?.();
    } else if (data.kind === 'chest') {
      this.triggerBurst('chest', 28);
      this.callbacks.onChestClick?.();
    } else if (data.kind === 'friend') {
      const anchor = this.landmarks.getFriendAnchor(data.id);
      if (anchor) this.cameraController.focusOn(anchor);
      this.callbacks.onFriendClick?.(data.id);
    }
  };

  private animate = () => {
    if (this.disposed) return;
    this.rafId = requestAnimationFrame(this.animate);

    const dt = Math.min(this.clock.getDelta(), 0.05);
    this.elapsed += dt;

    const reducedMotion = Boolean(
      this.state.reducedMotion || prefersReducedMotionQuery()
    );
    this.cameraController.setReducedMotion(reducedMotion);

    const { xp, warmth, goalCompleted, collectibles } = this.getEffectiveMetrics();
    const themeMode = this.state.themeMode ?? 'auto';
    const hideIsland = Boolean(this.state.hideIsland);

    // Snow & cold transitions
    const wNorm = THREE.MathUtils.clamp(warmth / 100, 0, 1);
    const targetSnow = THREE.MathUtils.clamp(1 - wNorm * 1.18, 0, 1);
    const targetCold =
      themeMode === 'night'
        ? Math.max(0.55, 1 - wNorm * 0.5)
        : themeMode === 'day'
          ? Math.min(0.2, 1 - wNorm)
          : 1 - wNorm;

    const lerpRate = reducedMotion ? 1 : 1 - Math.exp(-3.5 * dt);
    this.currentSnow = THREE.MathUtils.lerp(this.currentSnow, targetSnow, lerpRate);
    this.currentCold = THREE.MathUtils.lerp(this.currentCold, targetCold, lerpRate);

    this.snowUniforms.uSnow.value = this.currentSnow;
    this.snowUniforms.uCold.value = this.currentCold;
    this.snowUniforms.uTime.value = this.elapsed;

    // Sky, Fog & Ocean
    this.sky.updateSky(warmth, themeMode, this.elapsed, reducedMotion);
    this.oceanUniforms.uTime.value = reducedMotion ? 0 : this.elapsed;
    this.oceanUniforms.uCold.value = this.currentCold;
    this.oceanUniforms.uSkyColor.value.copy(this.sky.skyColor);
    this.oceanUniforms.uSunDir.value.copy(this.sky.sunDirection);

    // Terrain & Year Digits
    this.terrain.updateTerrain(xp, warmth, this.elapsed);
    this.digits.setYear(this.state.year ?? 2027);
    this.digits.updateGlow(warmth);

    // Nature, Buildings, Landmarks
    this.nature.updateNature(xp, warmth, this.elapsed);
    this.buildings.updateBuildings(
      xp,
      warmth,
      this.state.litBuildings,
      goalCompleted,
      dt,
      this.elapsed,
      reducedMotion
    );
    this.landmarks.updateLandmarks({
      xp,
      warmth,
      collectibles,
      hasBeachChest: Boolean(this.state.hasBeachChest),
      friends: this.state.friends ?? [],
      showFriendIslands: !hideIsland && (this.state.showFriendIslands ?? true),
      elapsed: this.elapsed,
      reducedMotion,
    });

    // Characters & Particles
    this.avatar.updateConfig(this.state.avatar);
    this.avatar.updateAnimation(dt, this.elapsed, reducedMotion);
    this.pet.updateConfig(this.state.pet);
    this.pet.updateAnimation(dt, this.elapsed, warmth, reducedMotion);
    this.particles.updateParticles(dt, this.elapsed, warmth, reducedMotion);

    // Camera
    this.cameraController.update(dt);

    this.renderer.render(this.scene, this.camera);
  };

  // --- Public Imperative API ---

  public updateState(snapshot: IslandStateSnapshot) {
    this.state = snapshot;
    if (snapshot.dayProgress !== undefined) {
      this.dayProgressOverride = snapshot.dayProgress;
    }
  }

  public previewDayProgress(progress: number | null) {
    this.dayProgressOverride = progress;
  }

  public focusBuilding(id: BuildingId | string | null) {
    if (!id) {
      this.cameraController.focusOn(null);
      return;
    }
    const bAnchor = this.buildings.getAnchor(id as BuildingId);
    if (bAnchor) {
      this.cameraController.focusOn(bAnchor);
      return;
    }
    const fAnchor = this.landmarks.getFriendAnchor(id);
    if (fAnchor) {
      this.cameraController.focusOn(fAnchor);
    }
  }

  public triggerBurst(
    target: BuildingId | 'center' | 'avatar' | 'pet' | 'chest' = 'center',
    count = 24
  ) {
    let origin = new THREE.Vector3(0, 2.2, 0);
    if (target === 'avatar') {
      origin = this.avatar.getWorldAnchor();
    } else if (target === 'pet') {
      origin = this.pet.getWorldAnchor();
    } else if (target === 'chest') {
      origin = this.landmarks.getChestAnchor();
    } else if (target !== 'center') {
      const bAnchor = this.buildings.getAnchor(target as BuildingId);
      if (bAnchor) origin = bAnchor.clone();
    }
    this.particles.triggerBurst(origin, count);
  }

  public waveAvatar(cheer = false) {
    this.avatar.wave(cheer);
  }

  public hopPet() {
    this.pet.hop();
  }

  public zoomIn() {
    this.cameraController.zoomIn();
  }

  public zoomOut() {
    this.cameraController.zoomOut();
  }

  public captureSnapshot(): string | null {
    if (this.disposed) return null;
    try {
      this.renderer.render(this.scene, this.camera);
      return this.renderer.domElement.toDataURL('image/png');
    } catch {
      return null;
    }
  }

  public dispose() {
    if (this.disposed) return;
    this.disposed = true;

    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }

    this.resizeObserver?.disconnect();
    this.cameraController.dispose();
    this.renderer.domElement.removeEventListener(
      'webglcontextlost',
      this.handleContextLost
    );

    this.scene.traverse((obj) => {
      const mesh = obj as THREE.Mesh;
      if (mesh.geometry) {
        mesh.geometry.dispose();
      }
      const mat = mesh.material;
      if (Array.isArray(mat)) {
        mat.forEach((m) => m.dispose());
      } else if (mat) {
        mat.dispose();
      }
    });

    this.renderer.dispose();
    if (this.renderer.domElement.parentNode === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }
}
