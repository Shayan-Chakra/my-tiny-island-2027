import * as THREE from 'three';
import { patchSnowMaterial, SnowShaderUniforms } from '../shaders/snowPatch';
import {
  BUILDING_DEFS,
  BUILDING_LIST,
  BuildingId,
  growFromXp,
  isBuildingUnlocked,
  springLerp,
} from '../types';

export interface BuildingEntry {
  id: BuildingId;
  group: THREE.Group;
  hitbox: THREE.Mesh;
  windowMaterials: THREE.MeshStandardMaterial[];
  focusAnchor: THREE.Vector3;
  scale: number;
  velocity: number;
}

export interface BuildingsHandle {
  group: THREE.Group;
  hitboxes: THREE.Object3D[];
  getAnchor: (id: BuildingId) => THREE.Vector3 | null;
  updateBuildings: (
    xp: number,
    warmth: number,
    litBuildings: Partial<Record<BuildingId, boolean>> | undefined,
    goalCompleted: boolean,
    dt: number,
    elapsed: number,
    reducedMotion: boolean
  ) => void;
}

function makeHitbox(
  id: BuildingId,
  name: string,
  w: number,
  h: number,
  d: number
): THREE.Mesh {
  const mat = new THREE.MeshBasicMaterial({
    transparent: true,
    opacity: 0,
    depthWrite: false,
  });
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
  mesh.position.y = h / 2;
  mesh.userData = {
    kind: 'building',
    id,
    label: name,
  };
  return mesh;
}

function makeGableRoof(
  width: number,
  height: number,
  depth: number,
  material: THREE.Material
): THREE.Mesh {
  const shape = new THREE.Shape();
  shape.moveTo(-width / 2, 0);
  shape.lineTo(0, height);
  shape.lineTo(width / 2, 0);
  shape.closePath();

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth,
    bevelEnabled: false,
  });
  geo.translate(0, 0, -depth / 2);
  const mesh = new THREE.Mesh(geo, material);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}

export function createBuildings(uniforms: SnowShaderUniforms): BuildingsHandle {
  const group = new THREE.Group();
  group.name = 'islandBuildings';

  const entries = new Map<BuildingId, BuildingEntry>();
  const hitboxes: THREE.Object3D[] = [];

  const makeMat = (color: string, snowStrength = 0.72) =>
    patchSnowMaterial(
      new THREE.MeshStandardMaterial({
        color,
        roughness: 0.75,
        metalness: 0.04,
      }),
      uniforms,
      { snowStrength }
    );

  const makeWindowMat = () =>
    new THREE.MeshStandardMaterial({
      color: '#ffefc2',
      emissive: new THREE.Color('#ffbe55'),
      emissiveIntensity: 0.12,
      roughness: 0.25,
    });

  // 1. HOME (Your home, 150 XP)
  {
    const def = BUILDING_DEFS.home;
    const bGroup = new THREE.Group();
    bGroup.position.set(...def.position);
    bGroup.rotation.y = def.rotationY;

    const wallMat = makeMat(def.wallColor, 0.25);
    const trimMat = makeMat(def.wallSecondaryColor, 0.35);
    const roofMat = makeMat(def.roofColor, 0.95);
    const winMat = makeWindowMat();

    const base = new THREE.Mesh(new THREE.BoxGeometry(2.1, 1.55, 1.75), wallMat);
    base.position.y = 0.775;
    base.castShadow = true;
    base.receiveShadow = true;
    bGroup.add(base);

    const porch = new THREE.Mesh(new THREE.BoxGeometry(2.26, 0.18, 1.9), trimMat);
    porch.position.y = 0.09;
    porch.receiveShadow = true;
    bGroup.add(porch);

    const roof = makeGableRoof(2.38, 0.95, 1.95, roofMat);
    roof.position.y = 1.55;
    bGroup.add(roof);

    const chimney = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.7, 0.3), trimMat);
    chimney.position.set(0.65, 2.05, -0.35);
    chimney.castShadow = true;
    bGroup.add(chimney);

    const door = new THREE.Mesh(
      new THREE.BoxGeometry(0.42, 0.72, 0.08),
      makeMat('#8c5339', 0.1)
    );
    door.position.set(0, 0.42, 0.88);
    bGroup.add(door);

    for (const [wx, wy, wz] of [
      [-0.58, 0.85, 0.88],
      [0.58, 0.85, 0.88],
      [-0.58, 0.85, -0.88],
      [0.58, 0.85, -0.88],
    ]) {
      const win = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.38, 0.08), winMat);
      win.position.set(wx, wy, wz);
      bGroup.add(win);
    }

    const hitbox = makeHitbox(def.id, def.name, 2.5, 2.7, 2.2);
    bGroup.add(hitbox);
    hitboxes.push(hitbox);
    group.add(bGroup);

    entries.set(def.id, {
      id: def.id,
      group: bGroup,
      hitbox,
      windowMaterials: [winMat],
      focusAnchor: new THREE.Vector3(...def.position).add(new THREE.Vector3(0, 1.2, 0)),
      scale: 0,
      velocity: 0,
    });
  }

  // 2. LIBRARY (The library, 2500 XP) — cream + royal blue roof + stacked books on roof
  {
    const def = BUILDING_DEFS.library;
    const bGroup = new THREE.Group();
    bGroup.position.set(...def.position);
    bGroup.rotation.y = def.rotationY;

    const wallMat = makeMat(def.wallColor, 0.25);
    const trimMat = makeMat(def.wallSecondaryColor, 0.35);
    const roofMat = makeMat(def.roofColor, 0.95);
    const winMat = makeWindowMat();

    const body = new THREE.Mesh(new THREE.BoxGeometry(2.35, 1.85, 1.85), wallMat);
    body.position.y = 0.925;
    body.castShadow = true;
    body.receiveShadow = true;
    bGroup.add(body);

    const baseStep = new THREE.Mesh(new THREE.BoxGeometry(2.55, 0.2, 2.05), trimMat);
    baseStep.position.y = 0.1;
    bGroup.add(baseStep);

    const roof = makeGableRoof(2.6, 0.9, 2.05, roofMat);
    roof.position.y = 1.85;
    bGroup.add(roof);

    // Stacked colorful books on roof ridge
    const bookColors = ['#c8554a', '#d99a3c', '#4f8a68'];
    for (let i = 0; i < 3; i++) {
      const book = new THREE.Mesh(
        new THREE.BoxGeometry(0.75 - i * 0.08, 0.2, 0.52 - i * 0.04),
        makeMat(bookColors[i], 0.4)
      );
      book.position.set(0, 2.75 + i * 0.21, 0);
      book.rotation.y = (i - 1) * 0.18;
      book.castShadow = true;
      bGroup.add(book);
    }

    const door = new THREE.Mesh(
      new THREE.BoxGeometry(0.5, 0.82, 0.1),
      makeMat('#4b3529', 0.1)
    );
    door.position.set(0, 0.5, 0.93);
    bGroup.add(door);

    for (const [wx, wy] of [
      [-0.68, 1.25],
      [0.68, 1.25],
      [-0.68, 0.65],
      [0.68, 0.65],
    ]) {
      const win = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.42, 0.08), winMat);
      win.position.set(wx, wy, 0.94);
      bGroup.add(win);
    }

    const hitbox = makeHitbox(def.id, def.name, 2.7, 3.3, 2.2);
    bGroup.add(hitbox);
    hitboxes.push(hitbox);
    group.add(bGroup);

    entries.set(def.id, {
      id: def.id,
      group: bGroup,
      hitbox,
      windowMaterials: [winMat],
      focusAnchor: new THREE.Vector3(...def.position).add(new THREE.Vector3(0, 1.4, 0)),
      scale: 0,
      velocity: 0,
    });
  }

  // 3. GYM (The gym, 2500 XP) — mint + teal roof + giant dumbbell on roof
  {
    const def = BUILDING_DEFS.gym;
    const bGroup = new THREE.Group();
    bGroup.position.set(...def.position);
    bGroup.rotation.y = def.rotationY;

    const wallMat = makeMat(def.wallColor, 0.25);
    const roofMat = makeMat(def.roofColor, 0.95);
    const winMat = makeWindowMat();

    const body = new THREE.Mesh(new THREE.BoxGeometry(2.3, 1.7, 1.8), wallMat);
    body.position.y = 0.85;
    body.castShadow = true;
    body.receiveShadow = true;
    bGroup.add(body);

    const roof = new THREE.Mesh(new THREE.BoxGeometry(2.5, 0.28, 2.0), roofMat);
    roof.position.y = 1.84;
    roof.castShadow = true;
    bGroup.add(roof);

    // Giant roof dumbbell
    const barMat = makeMat('#ffd15c', 0.35);
    const plateMat = makeMat('#ff7a64', 0.35);
    const bar = new THREE.Mesh(
      new THREE.CylinderGeometry(0.11, 0.11, 1.5, 8),
      barMat
    );
    bar.rotation.z = Math.PI / 2;
    bar.position.y = 2.25;
    bar.castShadow = true;
    bGroup.add(bar);

    for (const sx of [-0.65, 0.65]) {
      const plate = new THREE.Mesh(
        new THREE.CylinderGeometry(0.32, 0.32, 0.22, 10),
        plateMat
      );
      plate.rotation.z = Math.PI / 2;
      plate.position.set(sx, 2.25, 0);
      plate.castShadow = true;
      bGroup.add(plate);
    }

    for (const wx of [-0.62, 0, 0.62]) {
      const win = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.56, 0.08), winMat);
      win.position.set(wx, 1.05, 0.91);
      bGroup.add(win);
    }

    const hitbox = makeHitbox(def.id, def.name, 2.6, 2.7, 2.1);
    bGroup.add(hitbox);
    hitboxes.push(hitbox);
    group.add(bGroup);

    entries.set(def.id, {
      id: def.id,
      group: bGroup,
      hitbox,
      windowMaterials: [winMat],
      focusAnchor: new THREE.Vector3(...def.position).add(new THREE.Vector3(0, 1.3, 0)),
      scale: 0,
      velocity: 0,
    });
  }

  // 4. CAFE (The café, 7500 XP) — coral walls + red/white striped awning + roof planters
  {
    const def = BUILDING_DEFS.cafe;
    const bGroup = new THREE.Group();
    bGroup.position.set(...def.position);
    bGroup.rotation.y = def.rotationY;

    const wallMat = makeMat(def.wallColor, 0.25);
    const trimMat = makeMat(def.wallSecondaryColor, 0.35);
    const redMat = makeMat(def.roofColor, 0.8);
    const whiteMat = makeMat('#fffdf9', 0.8);
    const plantMat = makeMat('#5bb865', 0.75);
    const winMat = makeWindowMat();

    const body = new THREE.Mesh(new THREE.BoxGeometry(2.2, 1.85, 1.8), wallMat);
    body.position.y = 0.925;
    body.castShadow = true;
    body.receiveShadow = true;
    bGroup.add(body);

    const parapet = new THREE.Mesh(new THREE.BoxGeometry(2.36, 0.24, 1.96), trimMat);
    parapet.position.y = 1.97;
    parapet.castShadow = true;
    bGroup.add(parapet);

    // Rooftop planters
    for (const px of [-0.65, 0.65]) {
      const box = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.22, 0.36), redMat);
      box.position.set(px, 2.2, 0.65);
      bGroup.add(box);
      const bush = new THREE.Mesh(new THREE.SphereGeometry(0.22, 7, 5), plantMat);
      bush.position.set(px, 2.38, 0.65);
      bGroup.add(bush);
    }

    // Red-and-white striped awning
    const awningGroup = new THREE.Group();
    awningGroup.position.set(0, 1.12, 1.12);
    awningGroup.rotation.x = 0.32;
    for (let i = 0; i < 6; i++) {
      const stripe = new THREE.Mesh(
        new THREE.BoxGeometry(0.36, 0.08, 0.68),
        i % 2 === 0 ? redMat : whiteMat
      );
      stripe.position.x = -0.9 + i * 0.36;
      stripe.castShadow = true;
      awningGroup.add(stripe);
    }
    bGroup.add(awningGroup);

    const cafeWin = new THREE.Mesh(new THREE.BoxGeometry(1.3, 0.68, 0.08), winMat);
    cafeWin.position.set(0, 0.65, 0.91);
    bGroup.add(cafeWin);

    const hitbox = makeHitbox(def.id, def.name, 2.5, 2.7, 2.4);
    bGroup.add(hitbox);
    hitboxes.push(hitbox);
    group.add(bGroup);

    entries.set(def.id, {
      id: def.id,
      group: bGroup,
      hitbox,
      windowMaterials: [winMat],
      focusAnchor: new THREE.Vector3(...def.position).add(new THREE.Vector3(0, 1.25, 0)),
      scale: 0,
      velocity: 0,
    });
  }

  // 5. OBSERVATORY (The observatory, 12000 XP) — lavender tower + blue dome + gold telescope
  {
    const def = BUILDING_DEFS.sky;
    const bGroup = new THREE.Group();
    bGroup.position.set(...def.position);
    bGroup.rotation.y = def.rotationY;

    const wallMat = makeMat(def.wallColor, 0.25);
    const trimMat = makeMat(def.wallSecondaryColor, 0.35);
    const domeMat = makeMat('#4c6cb8', 0.92);
    const goldMat = makeMat('#f5c451', 0.35);
    const winMat = makeWindowMat();

    const tower = new THREE.Mesh(
      new THREE.CylinderGeometry(1.05, 1.18, 2.05, 14),
      wallMat
    );
    tower.position.y = 1.025;
    tower.castShadow = true;
    tower.receiveShadow = true;
    bGroup.add(tower);

    const ring = new THREE.Mesh(
      new THREE.CylinderGeometry(1.16, 1.16, 0.22, 14),
      trimMat
    );
    ring.position.y = 2.05;
    bGroup.add(ring);

    const dome = new THREE.Mesh(
      new THREE.SphereGeometry(1.05, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.55),
      domeMat
    );
    dome.position.y = 2.1;
    dome.castShadow = true;
    bGroup.add(dome);

    const telescope = new THREE.Mesh(
      new THREE.CylinderGeometry(0.14, 0.19, 1.15, 8),
      goldMat
    );
    telescope.position.set(0, 2.75, 0.72);
    telescope.rotation.x = Math.PI / 3;
    telescope.castShadow = true;
    bGroup.add(telescope);

    for (let i = 0; i < 4; i++) {
      const angle = (i * Math.PI) / 2;
      const win = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.44, 0.1), winMat);
      win.position.set(Math.sin(angle) * 1.08, 1.25, Math.cos(angle) * 1.08);
      win.rotation.y = angle;
      bGroup.add(win);
    }

    const hitbox = makeHitbox(def.id, def.name, 2.4, 3.4, 2.4);
    bGroup.add(hitbox);
    hitboxes.push(hitbox);
    group.add(bGroup);

    entries.set(def.id, {
      id: def.id,
      group: bGroup,
      hitbox,
      windowMaterials: [winMat],
      focusAnchor: new THREE.Vector3(...def.position).add(new THREE.Vector3(0, 1.6, 0)),
      scale: 0,
      velocity: 0,
    });
  }

  // 6. GREENHOUSE (The greenhouse, 18000 XP) — mint base + translucent glass barrel vault
  {
    const def = BUILDING_DEFS.money;
    const bGroup = new THREE.Group();
    bGroup.position.set(...def.position);
    bGroup.rotation.y = def.rotationY;

    const baseMat = makeMat(def.wallColor, 0.35);
    const frameMat = makeMat('#eaf8ef', 0.45);
    const plantMat = makeMat('#5dc974', 0.3);
    const winMat = makeWindowMat();

    const base = new THREE.Mesh(new THREE.BoxGeometry(2.35, 0.72, 1.75), baseMat);
    base.position.y = 0.36;
    base.castShadow = true;
    base.receiveShadow = true;
    bGroup.add(base);

    const glassMat = new THREE.MeshStandardMaterial({
      color: '#bfefff',
      roughness: 0.12,
      metalness: 0.15,
      transparent: true,
      opacity: 0.56,
    });

    const vault = new THREE.Mesh(
      new THREE.CylinderGeometry(0.86, 0.86, 2.25, 14, 1, false, 0, Math.PI),
      glassMat
    );
    vault.rotation.z = Math.PI / 2;
    vault.rotation.x = Math.PI / 2;
    vault.position.y = 0.72;
    bGroup.add(vault);

    // Interior plants visible through glass
    for (const px of [-0.6, 0, 0.6]) {
      const plant = new THREE.Mesh(new THREE.SphereGeometry(0.26, 7, 6), plantMat);
      plant.position.set(px, 0.92, 0);
      bGroup.add(plant);
    }

    // Structural ribs
    for (const rx of [-1.05, 0, 1.05]) {
      const rib = new THREE.Mesh(
        new THREE.TorusGeometry(0.87, 0.04, 6, 14, Math.PI),
        frameMat
      );
      rib.rotation.y = Math.PI / 2;
      rib.position.set(rx, 0.72, 0);
      bGroup.add(rib);
    }

    const lantern = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.38, 0.08), winMat);
    lantern.position.set(0, 0.42, 0.88);
    bGroup.add(lantern);

    const hitbox = makeHitbox(def.id, def.name, 2.5, 2.0, 2.0);
    bGroup.add(hitbox);
    hitboxes.push(hitbox);
    group.add(bGroup);

    entries.set(def.id, {
      id: def.id,
      group: bGroup,
      hitbox,
      windowMaterials: [winMat],
      focusAnchor: new THREE.Vector3(...def.position).add(new THREE.Vector3(0, 1.0, 0)),
      scale: 0,
      velocity: 0,
    });
  }

  // 7. LIGHTHOUSE (The lighthouse, 26000 XP) — red/white striped tower + glowing lantern + rotating beam
  let lighthouseBeamPivot: THREE.Group | null = null;
  let lighthouseLanternMat: THREE.MeshStandardMaterial | null = null;
  let lighthouseBeamMat: THREE.MeshBasicMaterial | null = null;
  let lighthouseSpotLight: THREE.PointLight | null = null;

  {
    const def = BUILDING_DEFS.goal;
    const bGroup = new THREE.Group();
    bGroup.position.set(...def.position);
    bGroup.rotation.y = def.rotationY;

    const whiteMat = makeMat('#fff7f0', 0.45);
    const redMat = makeMat('#e85342', 0.45);
    const capMat = makeMat('#d94638', 0.9);

    const plinth = new THREE.Mesh(
      new THREE.CylinderGeometry(1.15, 1.32, 0.42, 14),
      makeMat('#a8b0bc', 0.7)
    );
    plinth.position.y = 0.21;
    plinth.receiveShadow = true;
    bGroup.add(plinth);

    // 4 alternating red/white stripes
    const radii = [
      [0.86, 0.96],
      [0.77, 0.86],
      [0.68, 0.77],
      [0.6, 0.68],
    ];
    for (let i = 0; i < 4; i++) {
      const [rt, rb] = radii[i];
      const seg = new THREE.Mesh(
        new THREE.CylinderGeometry(rt, rb, 0.9, 14),
        i % 2 === 0 ? whiteMat : redMat
      );
      seg.position.y = 0.86 + i * 0.9;
      seg.castShadow = true;
      seg.receiveShadow = true;
      bGroup.add(seg);
    }

    // Gallery deck
    const gallery = new THREE.Mesh(
      new THREE.CylinderGeometry(0.76, 0.76, 0.16, 14),
      redMat
    );
    gallery.position.y = 4.08;
    bGroup.add(gallery);

    // Lantern room
    lighthouseLanternMat = new THREE.MeshStandardMaterial({
      color: '#fff6c2',
      emissive: new THREE.Color('#ffd66b'),
      emissiveIntensity: 0.9,
      roughness: 0.2,
    });
    const lantern = new THREE.Mesh(
      new THREE.CylinderGeometry(0.48, 0.48, 0.65, 12),
      lighthouseLanternMat
    );
    lantern.position.y = 4.46;
    bGroup.add(lantern);

    const cap = new THREE.Mesh(new THREE.ConeGeometry(0.64, 0.62, 12), capMat);
    cap.position.y = 5.08;
    cap.castShadow = true;
    bGroup.add(cap);

    // Rotating volumetric beam
    lighthouseBeamPivot = new THREE.Group();
    lighthouseBeamPivot.position.y = 4.46;

    lighthouseBeamMat = new THREE.MeshBasicMaterial({
      color: '#fff1a8',
      transparent: true,
      opacity: 0.22,
      depthWrite: false,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
    });

    const beamGeo = new THREE.ConeGeometry(2.2, 12.0, 16, 1, true);
    beamGeo.translate(0, -6.0, 0);
    beamGeo.rotateX(-Math.PI / 2);

    const beam1 = new THREE.Mesh(beamGeo, lighthouseBeamMat);
    lighthouseBeamPivot.add(beam1);

    const beam2 = new THREE.Mesh(beamGeo, lighthouseBeamMat);
    beam2.rotation.y = Math.PI;
    lighthouseBeamPivot.add(beam2);

    lighthouseSpotLight = new THREE.PointLight('#ffe285', 1.4, 16);
    lighthouseBeamPivot.add(lighthouseSpotLight);

    bGroup.add(lighthouseBeamPivot);

    const hitbox = makeHitbox(def.id, def.name, 2.4, 5.5, 2.4);
    bGroup.add(hitbox);
    hitboxes.push(hitbox);
    group.add(bGroup);

    entries.set(def.id, {
      id: def.id,
      group: bGroup,
      hitbox,
      windowMaterials: [lighthouseLanternMat],
      focusAnchor: new THREE.Vector3(...def.position).add(new THREE.Vector3(0, 2.7, 0)),
      scale: 0,
      velocity: 0,
    });
  }

  return {
    group,
    hitboxes,
    getAnchor(id: BuildingId) {
      return entries.get(id)?.focusAnchor ?? null;
    },
    updateBuildings(
      xp: number,
      warmth: number,
      litBuildings: Partial<Record<BuildingId, boolean>> | undefined,
      goalCompleted: boolean,
      dt: number,
      elapsed: number,
      reducedMotion: boolean
    ) {
      const g = growFromXp(xp);
      const w = THREE.MathUtils.clamp(warmth / 100, 0, 1);

      for (const def of BUILDING_LIST) {
        const entry = entries.get(def.id);
        if (!entry) continue;

        const unlocked = isBuildingUnlocked(def.id, xp) || g >= def.needGrow;
        const targetScale = unlocked ? 1 : 0;

        if (reducedMotion) {
          entry.scale = targetScale;
          entry.velocity = 0;
        } else {
          const [nextScale, nextVel] = springLerp(
            entry.scale,
            targetScale,
            entry.velocity,
            Math.min(dt, 0.05),
            155,
            13
          );
          entry.scale = Math.max(0, nextScale);
          entry.velocity = nextVel;
        }

        entry.group.visible = entry.scale > 0.01;
        if (entry.group.visible) {
          entry.group.scale.setScalar(entry.scale);
        }

        // Glow windows when building's linked habit is done or island is warm
        const isLit = litBuildings?.[def.id] ?? false;
        const glow = isLit ? 1.45 : 0.15 + w * 0.95;
        for (const mat of entry.windowMaterials) {
          if (mat !== lighthouseLanternMat) {
            mat.emissiveIntensity = glow;
          }
        }
      }

      // Lighthouse beam & brightness
      if (lighthouseBeamPivot && lighthouseLanternMat && lighthouseBeamMat && lighthouseSpotLight) {
        const beamBoost = goalCompleted ? 1.0 : 0.35 + w * 0.4;
        lighthouseLanternMat.emissiveIntensity = 0.7 + beamBoost * 1.4;
        lighthouseBeamMat.opacity = goalCompleted ? 0.36 : 0.1 + w * 0.16;
        lighthouseSpotLight.intensity = goalCompleted ? 2.6 : 0.8 + w * 0.9;
        if (!reducedMotion) {
          lighthouseBeamPivot.rotation.y = elapsed * (goalCompleted ? 0.85 : 0.52);
        }
      }
    },
  };
}
