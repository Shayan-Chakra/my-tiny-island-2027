import * as THREE from 'three';
import { patchSnowMaterial, SnowShaderUniforms } from '../shaders/snowPatch';
import { growFromXp } from '../types';

export interface NatureHandle {
  group: THREE.Group;
  updateNature: (xp: number, warmth: number, time: number) => void;
}

interface ProgressiveProp {
  mesh: THREE.Object3D;
  needGrow: number;
  baseScale: number;
}

export function createNature(uniforms: SnowShaderUniforms): NatureHandle {
  const group = new THREE.Group();
  group.name = 'islandNature';

  const trunkMat = patchSnowMaterial(
    new THREE.MeshStandardMaterial({ color: '#7a5238', roughness: 0.9 }),
    uniforms,
    { snowStrength: 0.45 }
  );

  const bareMat = patchSnowMaterial(
    new THREE.MeshStandardMaterial({ color: '#5c4b44', roughness: 0.92 }),
    uniforms,
    { snowStrength: 0.85 }
  );

  const pineMat = patchSnowMaterial(
    new THREE.MeshStandardMaterial({
      color: '#3f8c5c',
      roughness: 0.85,
      flatShading: true,
    }),
    uniforms,
    { snowStrength: 1.0 }
  );

  const leafMat = patchSnowMaterial(
    new THREE.MeshStandardMaterial({
      color: '#6ec462',
      roughness: 0.84,
      flatShading: true,
    }),
    uniforms,
    { snowStrength: 0.95 }
  );

  const blossomMat = patchSnowMaterial(
    new THREE.MeshStandardMaterial({
      color: '#f9a8c4',
      roughness: 0.8,
      flatShading: true,
    }),
    uniforms,
    { snowStrength: 0.7 }
  );

  const tentMat = patchSnowMaterial(
    new THREE.MeshStandardMaterial({
      color: '#f7f5f2',
      roughness: 0.65,
    }),
    uniforms,
    { snowStrength: 0.75 }
  );

  const tentDoorMat = new THREE.MeshStandardMaterial({
    color: '#ffcf7d',
    emissive: new THREE.Color('#ffaa4c'),
    emissiveIntensity: 0.8,
    roughness: 0.5,
  });

  // --- 1. Day 1 Starting Camp (Tent + Flickering Campfire + 4 Bare Winter Trees) ---
  const campGroup = new THREE.Group();
  campGroup.position.set(-1.9, 0.92, 6.9);

  // White A-frame tent (extruded/rotated 3-sided prism)
  const tentBody = new THREE.Mesh(
    new THREE.CylinderGeometry(0.95, 0.95, 1.55, 3),
    tentMat
  );
  tentBody.rotation.z = Math.PI / 2;
  tentBody.rotation.y = Math.PI / 2;
  tentBody.rotation.x = Math.PI / 6;
  tentBody.scale.set(1.0, 1.0, 1.15);
  tentBody.position.set(-0.7, 0.45, -0.3);
  tentBody.castShadow = true;
  tentBody.receiveShadow = true;
  campGroup.add(tentBody);

  // Warm tent opening triangle
  const tentOpening = new THREE.Mesh(
    new THREE.ConeGeometry(0.45, 0.72, 3),
    tentDoorMat
  );
  tentOpening.position.set(-0.7, 0.36, 0.48);
  tentOpening.rotation.y = Math.PI;
  campGroup.add(tentOpening);

  // Campfire logs & flames
  const fireGroup = new THREE.Group();
  fireGroup.position.set(1.1, 0.05, 0.55);

  const logGeo = new THREE.CylinderGeometry(0.08, 0.09, 0.82, 6);
  for (let i = 0; i < 3; i++) {
    const log = new THREE.Mesh(logGeo, trunkMat);
    log.rotation.z = Math.PI / 2.2;
    log.rotation.y = (i * Math.PI) / 3;
    log.position.y = 0.06;
    log.castShadow = true;
    fireGroup.add(log);
  }

  const flameMatOuter = new THREE.MeshBasicMaterial({ color: '#ff7b3b' });
  const flameMatInner = new THREE.MeshBasicMaterial({ color: '#ffe078' });
  const flameOuter = new THREE.Mesh(
    new THREE.ConeGeometry(0.24, 0.6, 6),
    flameMatOuter
  );
  flameOuter.position.y = 0.34;
  fireGroup.add(flameOuter);

  const flameInner = new THREE.Mesh(
    new THREE.ConeGeometry(0.14, 0.4, 6),
    flameMatInner
  );
  flameInner.position.y = 0.28;
  fireGroup.add(flameInner);

  const fireLight = new THREE.PointLight('#ff9a42', 1.4, 9);
  fireLight.position.set(0, 0.75, 0);
  fireGroup.add(fireLight);

  campGroup.add(fireGroup);
  group.add(campGroup);

  // 4 Bare Winter Trees for Day 1 plateau
  const bareTreePositions: [number, number, number, number][] = [
    [-6.9, 0.9, 2.2, 1.0],
    [-4.3, 0.9, -4.4, 0.9],
    [5.8, 0.9, 2.4, 0.95],
    [4.1, 0.9, -4.2, 1.05],
  ];
  const bareTreesGroup = new THREE.Group();
  for (const [x, y, z, s] of bareTreePositions) {
    const tree = new THREE.Group();
    tree.position.set(x, y, z);
    tree.scale.setScalar(s);

    const trunk = new THREE.Mesh(
      new THREE.CylinderGeometry(0.09, 0.16, 1.65, 6),
      bareMat
    );
    trunk.position.y = 0.8;
    trunk.castShadow = true;
    tree.add(trunk);

    const b1 = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.08, 0.9, 5), bareMat);
    b1.position.set(0.26, 1.32, 0.06);
    b1.rotation.z = -0.68;
    b1.castShadow = true;
    tree.add(b1);

    const b2 = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.07, 0.82, 5), bareMat);
    b2.position.set(-0.24, 1.18, -0.08);
    b2.rotation.z = 0.65;
    b2.castShadow = true;
    tree.add(b2);

    const b3 = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.06, 0.68, 5), bareMat);
    b3.position.set(0.04, 1.48, 0.22);
    b3.rotation.x = 0.58;
    tree.add(b3);

    bareTreesGroup.add(tree);
  }
  group.add(bareTreesGroup);

  // --- 2. Progressive Lush Trees, Cherry Blossoms, Wildflowers & Lanterns ---
  const props: ProgressiveProp[] = [];

  function makePineTree(x: number, y: number, z: number, scale: number, needGrow: number) {
    const t = new THREE.Group();
    t.position.set(x, y, z);
    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.18, 0.9, 6), trunkMat);
    trunk.position.y = 0.45;
    trunk.castShadow = true;
    t.add(trunk);

    for (let i = 0; i < 3; i++) {
      const cone = new THREE.Mesh(
        new THREE.ConeGeometry(0.85 - i * 0.18, 1.05 - i * 0.12, 7),
        pineMat
      );
      cone.position.y = 1.05 + i * 0.58;
      cone.castShadow = true;
      cone.receiveShadow = true;
      t.add(cone);
    }
    group.add(t);
    props.push({ mesh: t, needGrow, baseScale: scale });
  }

  function makeLeafTree(
    x: number,
    y: number,
    z: number,
    scale: number,
    needGrow: number,
    blossom = false
  ) {
    const t = new THREE.Group();
    t.position.set(x, y, z);
    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.17, 1.1, 6), trunkMat);
    trunk.position.y = 0.55;
    trunk.castShadow = true;
    t.add(trunk);

    const mat = blossom ? blossomMat : leafMat;
    const crown1 = new THREE.Mesh(new THREE.DodecahedronGeometry(0.76, 1), mat);
    crown1.position.y = 1.48;
    crown1.castShadow = true;
    crown1.receiveShadow = true;
    t.add(crown1);

    const crown2 = new THREE.Mesh(new THREE.DodecahedronGeometry(0.52, 1), mat);
    crown2.position.set(0.36, 1.32, 0.22);
    crown2.castShadow = true;
    t.add(crown2);

    group.add(t);
    props.push({ mesh: t, needGrow, baseScale: scale });
  }

  // Pines & leafy trees distributed across plateaus
  makePineTree(-8.3, 0.9, -0.4, 0.95, 0.08);
  makePineTree(-4.8, 1.9, -5.2, 1.05, 0.24);
  makePineTree(3.2, 1.9, -6.1, 1.0, 0.28);
  makePineTree(7.8, 0.9, -3.9, 0.92, 0.16);
  makePineTree(-2.7, 3.6, -4.6, 0.88, 0.55);

  makeLeafTree(-7.6, 0.9, 5.6, 0.9, 0.12, false);
  makeLeafTree(7.5, 0.9, 4.9, 0.95, 0.2, false);
  makeLeafTree(-3.2, 1.9, 1.4, 0.85, 0.34, true);
  makeLeafTree(2.9, 1.9, 1.7, 0.9, 0.42, true);
  makeLeafTree(2.7, 3.6, -1.3, 0.82, 0.62, true);
  makeLeafTree(-5.2, 0.9, 6.7, 0.8, 0.48, false);

  // Wildflower clusters
  const flowerColors = ['#ffd15c', '#ff85a1', '#a5d8ff', '#fff0a6'];
  const flowerCoords: [number, number, number][] = [
    [-3.8, 0.92, 6.4],
    [3.4, 0.92, 6.1],
    [-7.1, 0.92, 1.5],
    [6.7, 0.92, 2.2],
    [-2.5, 1.95, 3.3],
    [2.8, 1.95, 3.2],
    [-1.4, 3.62, -0.6],
  ];
  for (let i = 0; i < flowerCoords.length; i++) {
    const [fx, fy, fz] = flowerCoords[i];
    const cluster = new THREE.Group();
    cluster.position.set(fx, fy, fz);
    for (let j = 0; j < 4; j++) {
      const petal = new THREE.Mesh(
        new THREE.SphereGeometry(0.11, 6, 5),
        new THREE.MeshStandardMaterial({
          color: flowerColors[(i + j) % flowerColors.length],
          roughness: 0.6,
        })
      );
      petal.position.set(
        Math.cos(j * 1.6) * 0.26,
        0.08,
        Math.sin(j * 1.6) * 0.26
      );
      cluster.add(petal);
    }
    group.add(cluster);
    props.push({ mesh: cluster, needGrow: 0.1 + i * 0.06, baseScale: 1 });
  }

  // Street Lanterns (glow warm at night or high warmth)
  const lanternBulbMat = new THREE.MeshStandardMaterial({
    color: '#ffe49e',
    emissive: new THREE.Color('#ffbe55'),
    emissiveIntensity: 1.1,
    roughness: 0.3,
  });
  const lanternCoords: [number, number, number, number][] = [
    [-3.1, 0.9, 5.2, 0.15],
    [3.1, 0.9, 5.0, 0.25],
    [-1.8, 1.9, 2.4, 0.38],
    [2.2, 1.9, 2.2, 0.5],
  ];
  for (const [lx, ly, lz, need] of lanternCoords) {
    const lGroup = new THREE.Group();
    lGroup.position.set(lx, ly, lz);

    const pole = new THREE.Mesh(
      new THREE.CylinderGeometry(0.05, 0.07, 1.35, 6),
      bareMat
    );
    pole.position.y = 0.67;
    pole.castShadow = true;
    lGroup.add(pole);

    const lamp = new THREE.Mesh(
      new THREE.SphereGeometry(0.16, 8, 6),
      lanternBulbMat
    );
    lamp.position.y = 1.4;
    lGroup.add(lamp);

    group.add(lGroup);
    props.push({ mesh: lGroup, needGrow: need, baseScale: 1 });
  }

  return {
    group,
    updateNature(xp: number, warmth: number, time: number) {
      const g = growFromXp(xp);
      const w = THREE.MathUtils.clamp(warmth / 100, 0, 1);

      // Day 1 Camp stays visible on early island (g < 0.16) or on cold days (warmth < 28)
      const campActive = g < 0.18 || w < 0.28;
      campGroup.visible = campActive;

      // Flickering campfire animation
      if (campActive) {
        const flicker =
          0.9 + Math.sin(time * 13.0) * 0.12 + Math.cos(time * 21.0) * 0.08;
        flameOuter.scale.set(1, flicker, 1);
        flameInner.scale.set(1, flicker * 1.08, 1);
        fireLight.intensity = 1.1 + flicker * 0.55;
        tentDoorMat.emissiveIntensity = 0.45 + w * 0.65;
      }

      // Bare winter trees fade out as town grows & snow melts
      const bareScale = THREE.MathUtils.clamp(1 - g * 3.5, 0, 1);
      bareTreesGroup.visible = bareScale > 0.03;
      bareTreesGroup.scale.setScalar(Math.max(0.01, bareScale));

      // Progressive trees, blossoms, wildflowers & lanterns
      for (const prop of props) {
        const t = THREE.MathUtils.clamp((g - prop.needGrow) / 0.12, 0, 1);
        prop.mesh.visible = t > 0.01;
        if (prop.mesh.visible) {
          prop.mesh.scale.setScalar(prop.baseScale * t);
        }
      }

      lanternBulbMat.emissiveIntensity = 0.45 + w * 1.2;
    },
  };
}
