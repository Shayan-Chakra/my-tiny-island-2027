import * as THREE from 'three';
import { patchSnowMaterial, SnowShaderUniforms } from '../shaders/snowPatch';
import { growFromXp } from '../types';

export interface TerrainHandle {
  group: THREE.Group;
  updateTerrain: (xp: number, warmth: number, time: number) => void;
}

export function createTerrain(uniforms: SnowShaderUniforms): TerrainHandle {
  const group = new THREE.Group();
  group.name = 'islandTerrain';

  // Shared snow-patched materials
  const grassMat = patchSnowMaterial(
    new THREE.MeshStandardMaterial({
      color: '#7ac76c',
      roughness: 0.86,
      metalness: 0.02,
      flatShading: true,
    }),
    uniforms,
    { snowStrength: 1.0, snowColor: '#d4e2f4' }
  );

  const upperGrassMat = patchSnowMaterial(
    new THREE.MeshStandardMaterial({
      color: '#86d475',
      roughness: 0.85,
      metalness: 0.02,
      flatShading: true,
    }),
    uniforms,
    { snowStrength: 1.0, snowColor: '#dae7f7' }
  );

  const cliffMat = patchSnowMaterial(
    new THREE.MeshStandardMaterial({
      color: '#8e7c6d',
      roughness: 0.92,
      flatShading: true,
    }),
    uniforms,
    { snowStrength: 0.45 }
  );

  const sandMat = patchSnowMaterial(
    new THREE.MeshStandardMaterial({
      color: '#f0d69b',
      roughness: 0.9,
      flatShading: true,
    }),
    uniforms,
    { snowStrength: 0.72, snowColor: '#cfdcf0' }
  );

  const stoneMat = patchSnowMaterial(
    new THREE.MeshStandardMaterial({
      color: '#a8b0bc',
      roughness: 0.88,
      flatShading: true,
    }),
    uniforms,
    { snowStrength: 0.8 }
  );

  const woodMat = patchSnowMaterial(
    new THREE.MeshStandardMaterial({
      color: '#9c6b45',
      roughness: 0.82,
    }),
    uniforms,
    { snowStrength: 0.5 }
  );

  // 1. Turquoise coastal shallow water halo ring around the beach
  const haloGeo = new THREE.CylinderGeometry(14.8, 15.6, 0.14, 48);
  const haloMat = new THREE.MeshStandardMaterial({
    color: '#46d3d6',
    roughness: 0.25,
    metalness: 0.08,
    transparent: true,
    opacity: 0.42,
  });
  const waterHalo = new THREE.Mesh(haloGeo, haloMat);
  waterHalo.position.set(0, -0.05, 0);
  waterHalo.receiveShadow = true;
  group.add(waterHalo);

  // 2. Golden sandy beach rim
  const beachBase = new THREE.Mesh(
    new THREE.CylinderGeometry(12.2, 13.4, 0.75, 42),
    sandMat
  );
  beachBase.position.set(0, 0.05, 0);
  beachBase.receiveShadow = true;
  beachBase.castShadow = true;
  group.add(beachBase);

  // Subtle submerged rocky skirt below beach
  const skirt = new THREE.Mesh(
    new THREE.CylinderGeometry(13.2, 11.4, 1.4, 24),
    cliffMat
  );
  skirt.position.set(0, -0.85, 0);
  group.add(skirt);

  // 3. Base circular island plateau (Day 1 grassy/snowy plateau)
  const basePlateau = new THREE.Mesh(
    new THREE.CylinderGeometry(10.5, 11.1, 0.9, 36),
    grassMat
  );
  basePlateau.position.set(0, 0.45, 0);
  basePlateau.castShadow = true;
  basePlateau.receiveShadow = true;
  group.add(basePlateau);

  // 4. Concentric raised hill tier 1 (mid terrace)
  const tier1Group = new THREE.Group();
  tier1Group.position.set(0, 0.9, -0.8);

  const tier1Cliff = new THREE.Mesh(
    new THREE.CylinderGeometry(6.8, 7.6, 1.0, 28),
    cliffMat
  );
  tier1Cliff.position.set(0, 0.4, 0);
  tier1Cliff.castShadow = true;
  tier1Cliff.receiveShadow = true;
  tier1Group.add(tier1Cliff);

  const tier1Top = new THREE.Mesh(
    new THREE.CylinderGeometry(6.75, 6.95, 0.35, 28),
    upperGrassMat
  );
  tier1Top.position.set(0, 0.9, 0);
  tier1Top.castShadow = true;
  tier1Top.receiveShadow = true;
  tier1Group.add(tier1Top);

  // Stone staircase 1 (base -> tier 1)
  for (let i = 0; i < 5; i++) {
    const step = new THREE.Mesh(
      new THREE.BoxGeometry(1.75, 0.22, 0.45),
      stoneMat
    );
    step.position.set(0, 0.1 + i * 0.21, 7.55 - i * 0.35);
    step.castShadow = true;
    step.receiveShadow = true;
    tier1Group.add(step);
  }
  group.add(tier1Group);

  // 5. Concentric raised hill tier 2 (summit peak for Observatory & Lighthouse)
  const tier2Group = new THREE.Group();
  tier2Group.position.set(0.2, 1.9, -2.5);

  const tier2Cliff = new THREE.Mesh(
    new THREE.CylinderGeometry(3.7, 4.4, 1.65, 24),
    cliffMat
  );
  tier2Cliff.position.set(0, 0.8, 0);
  tier2Cliff.castShadow = true;
  tier2Cliff.receiveShadow = true;
  tier2Group.add(tier2Cliff);

  const tier2Top = new THREE.Mesh(
    new THREE.CylinderGeometry(3.65, 3.8, 0.32, 24),
    upperGrassMat
  );
  tier2Top.position.set(0, 1.65, 0);
  tier2Top.castShadow = true;
  tier2Top.receiveShadow = true;
  tier2Group.add(tier2Top);

  // Stone staircase 2 (tier 1 -> tier 2)
  for (let i = 0; i < 6; i++) {
    const step = new THREE.Mesh(
      new THREE.BoxGeometry(1.4, 0.24, 0.42),
      stoneMat
    );
    step.position.set(-0.3, 0.15 + i * 0.27, 4.25 - i * 0.32);
    step.castShadow = true;
    step.receiveShadow = true;
    tier2Group.add(step);
  }
  group.add(tier2Group);

  // 6. Shoreline pebbles & coastal boulders
  const pebblePositions: [number, number, number, number][] = [
    [-11.8, 0.28, 3.2, 0.45],
    [-11.2, 0.24, 4.1, 0.28],
    [-10.4, 0.26, -6.2, 0.52],
    [-9.8, 0.22, -7.0, 0.3],
    [11.4, 0.28, 2.7, 0.42],
    [11.8, 0.24, 3.6, 0.26],
    [9.4, 0.28, -7.5, 0.5],
    [3.8, 0.24, 11.4, 0.36],
    [-4.5, 0.24, 11.2, 0.34],
    [0.6, 0.25, -12.1, 0.55],
  ];
  const pebbleGeo = new THREE.DodecahedronGeometry(1, 0);
  for (const [x, y, z, s] of pebblePositions) {
    const rock = new THREE.Mesh(pebbleGeo, stoneMat);
    rock.position.set(x, y, z);
    rock.scale.set(s * 1.2, s * 0.72, s);
    rock.rotation.set(x * 0.3, z * 0.5, 0.1);
    rock.castShadow = true;
    rock.receiveShadow = true;
    group.add(rock);
  }

  // 7. Wooden Dock extending from front-right beach into coastal shallows
  const dockGroup = new THREE.Group();
  dockGroup.position.set(9.4, 0.25, 7.2);
  dockGroup.rotation.y = -0.62;

  for (let i = 0; i < 7; i++) {
    const plank = new THREE.Mesh(
      new THREE.BoxGeometry(1.65, 0.12, 0.46),
      woodMat
    );
    plank.position.set(0, 0.18, i * 0.54);
    plank.castShadow = true;
    plank.receiveShadow = true;
    dockGroup.add(plank);
  }
  const railLeft = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.1, 3.6), woodMat);
  railLeft.position.set(-0.74, 0.1, 1.65);
  dockGroup.add(railLeft);
  const railRight = railLeft.clone();
  railRight.position.x = 0.74;
  dockGroup.add(railRight);

  const postPositions: [number, number][] = [
    [-0.78, 0.2],
    [0.78, 0.2],
    [-0.78, 1.8],
    [0.78, 1.8],
    [-0.78, 3.3],
    [0.78, 3.3],
  ];
  for (const [px, pz] of postPositions) {
    const post = new THREE.Mesh(
      new THREE.CylinderGeometry(0.11, 0.13, 1.2, 8),
      woodMat
    );
    post.position.set(px, -0.02, pz);
    post.castShadow = true;
    dockGroup.add(post);
  }
  group.add(dockGroup);

  return {
    group,
    updateTerrain(xp: number, warmth: number, time: number) {
      const g = growFromXp(xp);

      // Reveal concentric hill tiers smoothly with grow(xp)
      const t1 = THREE.MathUtils.clamp((g - 0.08) / 0.22, 0, 1);
      const t2 = THREE.MathUtils.clamp((g - 0.36) / 0.28, 0, 1);

      tier1Group.visible = t1 > 0.01;
      tier1Group.scale.set(
        0.72 + 0.28 * t1,
        Math.max(0.01, t1),
        0.72 + 0.28 * t1
      );

      tier2Group.visible = t2 > 0.01;
      tier2Group.scale.set(
        0.72 + 0.28 * t2,
        Math.max(0.01, t2),
        0.72 + 0.28 * t2
      );

      // Subtle coastal water halo shimmer & warmth brightness
      const w = THREE.MathUtils.clamp(warmth / 100, 0, 1);
      haloMat.opacity = 0.24 + w * 0.26 + Math.sin(time * 1.4) * 0.03;
      haloMat.color.set(w > 0.45 ? '#42d8da' : '#2f7da3');
    },
  };
}
