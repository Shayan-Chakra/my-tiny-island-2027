import * as THREE from 'three';
import { PetConfig, PetType } from '../types';

export interface PetHandle {
  group: THREE.Group;
  hitbox: THREE.Mesh;
  updateConfig: (config: PetConfig) => void;
  hop: () => void;
  updateAnimation: (
    dt: number,
    elapsed: number,
    warmth: number,
    reducedMotion: boolean
  ) => void;
  getWorldAnchor: () => THREE.Vector3;
}

function makeMat(color: string, roughness = 0.78) {
  return new THREE.MeshStandardMaterial({ color, roughness });
}

export function createPet(initialConfig: PetConfig): PetHandle {
  const group = new THREE.Group();
  group.name = 'companionPet';

  const petRoot = new THREE.Group();
  group.add(petRoot);

  const hitbox = new THREE.Mesh(
    new THREE.SphereGeometry(0.55, 8, 6),
    new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false })
  );
  hitbox.position.y = 0.35;
  hitbox.userData = {
    kind: 'pet',
    id: initialConfig.type,
    label: initialConfig.name || initialConfig.type,
  };
  group.add(hitbox);

  let tailPivot = new THREE.Group();
  let headPivot = new THREE.Group();
  let hopTimer = 0;
  let currentType: PetType | '' = '';

  function buildPet(cfg: PetConfig) {
    hitbox.userData = {
      kind: 'pet',
      id: cfg.type,
      label: cfg.name || cfg.type,
    };

    if (cfg.type === currentType) return;
    currentType = cfg.type;

    while (petRoot.children.length > 0) {
      petRoot.remove(petRoot.children[0]);
    }

    if (cfg.type === 'none') {
      group.visible = false;
      return;
    }
    group.visible = true;

    const palette: Record<
      Exclude<PetType, 'none'>,
      { body: string; accent: string; nose: string }
    > = {
      dog: { body: '#e0a96d', accent: '#fff4e4', nose: '#2d2320' },
      cat: { body: '#f2b880', accent: '#fff7ee', nose: '#ff8da1' },
      bunny: { body: '#f7f4f0', accent: '#ffc2d1', nose: '#ff85a1' },
      fox: { body: '#e86f38', accent: '#fff5ea', nose: '#241c1a' },
      penguin: { body: '#2f3d56', accent: '#ffffff', nose: '#ffb742' },
    };

    const colors = palette[cfg.type];
    const bodyMat = makeMat(colors.body);
    const accentMat = makeMat(colors.accent);
    const noseMat = makeMat(colors.nose);
    const eyeMat = makeMat('#1a1822', 0.3);

    if (cfg.type === 'penguin') {
      const torso = new THREE.Mesh(
        new THREE.CylinderGeometry(0.18, 0.22, 0.44, 10),
        bodyMat
      );
      torso.position.y = 0.24;
      torso.castShadow = true;
      petRoot.add(torso);

      const belly = new THREE.Mesh(
        new THREE.CylinderGeometry(0.14, 0.17, 0.36, 10),
        accentMat
      );
      belly.position.set(0, 0.22, 0.06);
      petRoot.add(belly);

      headPivot = new THREE.Group();
      headPivot.position.set(0, 0.48, 0);
      const head = new THREE.Mesh(new THREE.SphereGeometry(0.16, 10, 8), bodyMat);
      headPivot.add(head);

      const beak = new THREE.Mesh(new THREE.ConeGeometry(0.055, 0.12, 6), noseMat);
      beak.rotation.x = Math.PI / 2;
      beak.position.set(0, -0.01, 0.18);
      headPivot.add(beak);

      for (const ex of [-0.06, 0.06]) {
        const eye = new THREE.Mesh(new THREE.SphereGeometry(0.022, 6, 5), eyeMat);
        eye.position.set(ex, 0.03, 0.14);
        headPivot.add(eye);
      }
      petRoot.add(headPivot);

      tailPivot = new THREE.Group();
      petRoot.add(tailPivot);
      return;
    }

    // Quadruped body (dog / cat / bunny / fox)
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.24, 0.46), bodyMat);
    body.position.set(0, 0.2, 0);
    body.castShadow = true;
    petRoot.add(body);

    const chest = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.2, 0.14), accentMat);
    chest.position.set(0, 0.2, 0.2);
    petRoot.add(chest);

    for (const [lx, lz] of [
      [-0.1, 0.16],
      [0.1, 0.16],
      [-0.1, -0.16],
      [0.1, -0.16],
    ]) {
      const leg = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.14, 0.08), bodyMat);
      leg.position.set(lx, 0.07, lz);
      leg.castShadow = true;
      petRoot.add(leg);
    }

    headPivot = new THREE.Group();
    headPivot.position.set(0, 0.36, 0.24);
    const head = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.24, 0.24), bodyMat);
    head.castShadow = true;
    headPivot.add(head);

    const snout = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.1, 0.1), accentMat);
    snout.position.set(0, -0.04, 0.14);
    headPivot.add(snout);

    const nose = new THREE.Mesh(new THREE.SphereGeometry(0.03, 6, 5), noseMat);
    nose.position.set(0, -0.01, 0.19);
    headPivot.add(nose);

    for (const ex of [-0.07, 0.07]) {
      const eye = new THREE.Mesh(new THREE.SphereGeometry(0.025, 6, 5), eyeMat);
      eye.position.set(ex, 0.04, 0.125);
      headPivot.add(eye);
    }

    // Ears by species
    if (cfg.type === 'bunny') {
      for (const ex of [-0.07, 0.07]) {
        const ear = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.26, 0.05), bodyMat);
        ear.position.set(ex, 0.22, -0.02);
        ear.rotation.z = ex > 0 ? -0.12 : 0.12;
        headPivot.add(ear);
      }
    } else if (cfg.type === 'dog') {
      for (const ex of [-0.14, 0.14]) {
        const ear = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.16, 0.08), makeMat('#a86b3a'));
        ear.position.set(ex, 0.02, 0);
        ear.rotation.z = ex > 0 ? -0.25 : 0.25;
        headPivot.add(ear);
      }
    } else {
      // Cat or Fox pointed ears
      for (const ex of [-0.08, 0.08]) {
        const ear = new THREE.Mesh(new THREE.ConeGeometry(0.06, 0.14, 4), bodyMat);
        ear.position.set(ex, 0.17, 0);
        headPivot.add(ear);
      }
    }

    petRoot.add(headPivot);

    // Tail
    tailPivot = new THREE.Group();
    tailPivot.position.set(0, 0.26, -0.24);
    const tail = new THREE.Mesh(
      cfg.type === 'bunny'
        ? new THREE.SphereGeometry(0.08, 7, 6)
        : new THREE.BoxGeometry(0.09, 0.09, 0.28),
      cfg.type === 'fox' ? accentMat : bodyMat
    );
    tail.position.set(0, 0.04, -0.1);
    tail.rotation.x = 0.45;
    tailPivot.add(tail);
    petRoot.add(tailPivot);
  }

  buildPet(initialConfig);

  // Default spot near camp
  const homeSpot = new THREE.Vector3(-0.2, 0.92, 6.75);
  group.position.copy(homeSpot);

  return {
    group,
    hitbox,
    updateConfig: buildPet,
    hop() {
      hopTimer = 0.85;
    },
    getWorldAnchor() {
      const v = new THREE.Vector3();
      group.getWorldPosition(v);
      v.y += 0.5;
      return v;
    },
    updateAnimation(
      dt: number,
      elapsed: number,
      warmth: number,
      reducedMotion: boolean
    ) {
      if (!group.visible) return;

      if (reducedMotion) {
        group.position.copy(homeSpot);
        petRoot.position.y = 0;
        petRoot.scale.set(1, 1, 1);
        return;
      }

      if (hopTimer > 0) {
        hopTimer = Math.max(0, hopTimer - dt);
        const p = (0.85 - hopTimer) / 0.85;
        petRoot.position.y = Math.sin(p * Math.PI) * 0.65;
        petRoot.rotation.y = p * Math.PI * 2;
      } else {
        petRoot.rotation.y = 0;
        if (warmth < 50) {
          // Curled-up beside the campfire
          group.position.lerp(homeSpot, 0.08);
          petRoot.scale.set(1.06, 0.72, 0.86);
          petRoot.position.y = Math.sin(elapsed * 1.8) * 0.012;
          group.rotation.y = 0.6;
          tailPivot.rotation.y = 0.35;
        } else {
          // Running happily in a playful loop around the plaza
          petRoot.scale.set(1, 1, 1);
          const angle = elapsed * 0.95;
          const tx = -0.3 + Math.cos(angle) * 2.2;
          const tz = 6.2 + Math.sin(angle) * 1.35;
          const dx = tx - group.position.x;
          const dz = tz - group.position.z;
          group.position.x = tx;
          group.position.z = tz;
          group.position.y = 0.92;
          group.rotation.y = Math.atan2(dx, dz);
          petRoot.position.y = Math.abs(Math.sin(elapsed * 9.0)) * 0.1;
          tailPivot.rotation.y = Math.sin(elapsed * 14.0) * 0.45;
        }
      }
    },
  };
}
