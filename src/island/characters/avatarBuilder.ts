import * as THREE from 'three';
import { AvatarConfig } from '../types';

export interface AvatarHandle {
  group: THREE.Group;
  hitbox: THREE.Mesh;
  updateConfig: (config: AvatarConfig) => void;
  wave: (cheer?: boolean) => void;
  updateAnimation: (dt: number, elapsed: number, reducedMotion: boolean) => void;
  getWorldAnchor: () => THREE.Vector3;
}

function makeMat(color: string, roughness = 0.72, metalness = 0.04) {
  return new THREE.MeshStandardMaterial({ color, roughness, metalness });
}

export function createAvatar(initialConfig: AvatarConfig): AvatarHandle {
  const group = new THREE.Group();
  group.name = 'playerAvatar';

  const bodyRoot = new THREE.Group();
  group.add(bodyRoot);

  let rightArmPivot = new THREE.Group();
  let leftArmPivot = new THREE.Group();
  let headPivot = new THREE.Group();

  let waveTimer = 0;
  let cheerMode = false;

  const hitbox = new THREE.Mesh(
    new THREE.CylinderGeometry(0.45, 0.45, 1.55, 8),
    new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false })
  );
  hitbox.position.y = 0.8;
  hitbox.userData = {
    kind: 'avatar',
    id: 'avatar',
    label: 'You',
  };
  group.add(hitbox);

  let lastKey = '';

  function rebuild(cfg: AvatarConfig) {
    const key = JSON.stringify(cfg);
    if (key === lastKey) return;
    lastKey = key;

    while (bodyRoot.children.length > 0) {
      bodyRoot.remove(bodyRoot.children[0]);
    }

    const skinMat = makeMat(cfg.skin || '#f2c1a0', 0.65);
    const hairMat = makeMat(cfg.hairColor || '#4b3224', 0.82);
    const outfitMat = makeMat(cfg.outfitColor || '#e8604c', 0.75);
    const pantsMat = makeMat(
      cfg.outfit === 'tuxedo'
        ? '#1d2230'
        : cfg.outfit === 'astronaut'
          ? '#f0f4fa'
          : cfg.outfit === 'overalls'
            ? '#3c6ca8'
            : '#34415c',
      0.8
    );
    const shoeMat = makeMat('#2b2528', 0.7);
    const eyeMat = makeMat('#1f1a24', 0.3);
    const whiteMat = makeMat('#ffffff', 0.4);
    const goldMat = makeMat('#ffd15c', 0.3, 0.35);

    const isGirl = cfg.gender === 'girl';

    // Legs & Shoes
    for (const sx of [-0.12, 0.12]) {
      const leg = new THREE.Mesh(
        new THREE.CylinderGeometry(0.08, 0.07, 0.42, 8),
        pantsMat
      );
      leg.position.set(sx, 0.25, 0);
      leg.castShadow = true;
      bodyRoot.add(leg);

      const shoe = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.1, 0.24), shoeMat);
      shoe.position.set(sx, 0.05, 0.04);
      shoe.castShadow = true;
      bodyRoot.add(shoe);
    }

    // Torso & Outfit variations across all 21 outfits
    const torsoW = isGirl ? 0.36 : 0.42;
    const torsoMat =
      cfg.outfit === 'astronaut'
        ? whiteMat
        : cfg.outfit === 'chef'
          ? whiteMat
          : cfg.outfit === 'tuxedo'
            ? makeMat('#1a1f2e', 0.7)
            : outfitMat;

    const torso = new THREE.Mesh(
      new THREE.CylinderGeometry(torsoW * 0.48, torsoW * 0.56, 0.52, 10),
      torsoMat
    );
    torso.position.y = 0.7;
    torso.castShadow = true;
    bodyRoot.add(torso);

    // Outfit visual accents
    if (cfg.outfit === 'hoodie' || cfg.outfit === 'parka') {
      const hood = new THREE.Mesh(
        new THREE.TorusGeometry(0.18, 0.06, 6, 12),
        outfitMat
      );
      hood.rotation.x = Math.PI / 2.2;
      hood.position.set(0, 0.94, -0.05);
      bodyRoot.add(hood);
    } else if (cfg.outfit === 'puffer') {
      for (const py of [0.58, 0.72, 0.86]) {
        const puff = new THREE.Mesh(
          new THREE.CylinderGeometry(0.24, 0.24, 0.1, 10),
          outfitMat
        );
        puff.position.y = py;
        bodyRoot.add(puff);
      }
    } else if (cfg.outfit === 'jersey' || cfg.outfit === 'varsity') {
      const stripe = new THREE.Mesh(
        new THREE.CylinderGeometry(torsoW * 0.53, torsoW * 0.53, 0.12, 10),
        whiteMat
      );
      stripe.position.y = 0.72;
      bodyRoot.add(stripe);
    } else if (cfg.outfit === 'biker' || cfg.outfit === 'blazer') {
      const lapel = new THREE.Mesh(
        new THREE.BoxGeometry(0.16, 0.34, 0.08),
        makeMat('#252936', 0.6)
      );
      lapel.position.set(0, 0.74, 0.18);
      bodyRoot.add(lapel);
    } else if (cfg.outfit === 'overalls') {
      for (const sx of [-0.1, 0.1]) {
        const strap = new THREE.Mesh(
          new THREE.BoxGeometry(0.06, 0.35, 0.06),
          pantsMat
        );
        strap.position.set(sx, 0.78, 0.18);
        bodyRoot.add(strap);
      }
    } else if (cfg.outfit === 'tuxedo') {
      const bowtie = new THREE.Mesh(
        new THREE.BoxGeometry(0.16, 0.07, 0.05),
        makeMat('#e85342', 0.5)
      );
      bowtie.position.set(0, 0.9, 0.2);
      bodyRoot.add(bowtie);
    } else if (cfg.outfit === 'wizard' || cfg.outfit === 'robe' || cfg.outfit === 'kimono') {
      const skirt = new THREE.Mesh(
        new THREE.CylinderGeometry(0.22, 0.32, 0.36, 10),
        outfitMat
      );
      skirt.position.y = 0.42;
      bodyRoot.add(skirt);
    }

    // Arms
    leftArmPivot = new THREE.Group();
    leftArmPivot.position.set(-(torsoW * 0.55 + 0.06), 0.9, 0);
    const lSleeve = new THREE.Mesh(
      new THREE.CylinderGeometry(0.065, 0.06, 0.36, 8),
      cfg.outfit === 'tshirt' || cfg.outfit === 'jersey' ? skinMat : torsoMat
    );
    lSleeve.position.y = -0.16;
    lSleeve.castShadow = true;
    leftArmPivot.add(lSleeve);
    const lHand = new THREE.Mesh(new THREE.SphereGeometry(0.065, 7, 6), skinMat);
    lHand.position.y = -0.36;
    leftArmPivot.add(lHand);
    bodyRoot.add(leftArmPivot);

    rightArmPivot = new THREE.Group();
    rightArmPivot.position.set(torsoW * 0.55 + 0.06, 0.9, 0);
    const rSleeve = lSleeve.clone();
    rightArmPivot.add(rSleeve);
    const rHand = lHand.clone();
    rightArmPivot.add(rHand);
    bodyRoot.add(rightArmPivot);

    // Head Pivot
    headPivot = new THREE.Group();
    headPivot.position.set(0, 1.16, 0);

    const head = new THREE.Mesh(new THREE.SphereGeometry(0.24, 14, 12), skinMat);
    head.castShadow = true;
    headPivot.add(head);

    // Eyes & expression
    for (const ex of [-0.08, 0.08]) {
      if (cfg.face === 'wink' && ex > 0) {
        const wink = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.015, 0.02), eyeMat);
        wink.position.set(ex, 0.03, 0.22);
        headPivot.add(wink);
      } else {
        const eye = new THREE.Mesh(new THREE.SphereGeometry(0.028, 6, 5), eyeMat);
        eye.position.set(ex, 0.03, 0.215);
        headPivot.add(eye);
      }
    }

    // Smile
    const mouth = new THREE.Mesh(
      new THREE.TorusGeometry(0.045, 0.012, 5, 8, Math.PI),
      makeMat('#a34e45', 0.6)
    );
    mouth.rotation.z = Math.PI;
    mouth.position.set(0, -0.05, 0.215);
    headPivot.add(mouth);

    // Facial Hair
    if (cfg.beard && cfg.beard !== 'none') {
      if (cfg.beard === 'mustache') {
        const stache = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.03, 0.04), hairMat);
        stache.position.set(0, -0.02, 0.225);
        headPivot.add(stache);
      } else if (cfg.beard === 'goatee') {
        const goatee = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.1, 0.06), hairMat);
        goatee.position.set(0, -0.13, 0.2);
        headPivot.add(goatee);
      } else {
        const beard = new THREE.Mesh(
          new THREE.SphereGeometry(0.23, 10, 8, 0, Math.PI * 2, Math.PI * 0.56, Math.PI * 0.44),
          hairMat
        );
        beard.position.set(0, -0.02, 0.02);
        headPivot.add(beard);
      }
    }

    // Hairstyles
    if (cfg.hat === 'none' || cfg.hat === 'headband' || cfg.hat === 'crown' || cfg.hat === 'flower') {
      const capHair = new THREE.Mesh(
        new THREE.SphereGeometry(0.255, 12, 10, 0, Math.PI * 2, 0, Math.PI * 0.58),
        hairMat
      );
      capHair.position.y = 0.02;
      headPivot.add(capHair);

      if (cfg.hair === 'curly' || cfg.hair === 'afro') {
        const puffScale = cfg.hair === 'afro' ? 1.32 : 1.08;
        const curls = new THREE.Mesh(
          new THREE.DodecahedronGeometry(0.26 * puffScale, 1),
          hairMat
        );
        curls.position.set(0, 0.08, -0.02);
        headPivot.add(curls);
      } else if (cfg.hair === 'bun' || cfg.hair === 'ponytail') {
        const bun = new THREE.Mesh(new THREE.SphereGeometry(0.11, 8, 6), hairMat);
        bun.position.set(0, cfg.hair === 'bun' ? 0.27 : 0.08, -0.22);
        headPivot.add(bun);
      } else if (cfg.hair === 'long' || cfg.hair === 'wavy' || cfg.hair === 'bob' || cfg.hair === 'braids') {
        const len = cfg.hair === 'bob' ? 0.22 : 0.38;
        const backHair = new THREE.Mesh(
          new THREE.BoxGeometry(0.42, len, 0.16),
          hairMat
        );
        backHair.position.set(0, -len * 0.35, -0.17);
        headPivot.add(backHair);
      } else if (cfg.hair === 'spiky') {
        for (let i = 0; i < 5; i++) {
          const spike = new THREE.Mesh(new THREE.ConeGeometry(0.06, 0.16, 5), hairMat);
          spike.position.set((i - 2) * 0.07, 0.26, 0.02);
          spike.rotation.z = (2 - i) * 0.22;
          headPivot.add(spike);
        }
      }
    }

    // Hats (17 options)
    if (cfg.hat && cfg.hat !== 'none') {
      const hatColor =
        cfg.hat === 'crown'
          ? '#ffd15c'
          : cfg.hat === 'santa'
            ? '#e8483c'
            : cfg.hat === 'wizardhat'
              ? '#5a4bb5'
              : cfg.hat === 'grad'
                ? '#252b3b'
                : cfg.hat === 'party'
                  ? '#ff7eb6'
                  : '#3e6bb5';
      const hatMat = makeMat(hatColor, 0.65, cfg.hat === 'crown' ? 0.35 : 0.05);

      if (cfg.hat === 'crown') {
        const crown = new THREE.Mesh(
          new THREE.CylinderGeometry(0.18, 0.14, 0.14, 6),
          goldMat
        );
        crown.position.y = 0.26;
        headPivot.add(crown);
      } else if (cfg.hat === 'party' || cfg.hat === 'wizardhat' || cfg.hat === 'santa') {
        const cone = new THREE.Mesh(
          new THREE.ConeGeometry(cfg.hat === 'wizardhat' ? 0.26 : 0.18, 0.34, 10),
          hatMat
        );
        cone.position.y = 0.34;
        headPivot.add(cone);
      } else if (cfg.hat === 'grad') {
        const board = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.04, 0.42), hatMat);
        board.position.y = 0.26;
        headPivot.add(board);
      } else if (cfg.hat === 'sunhat' || cfg.hat === 'cowboy' || cfg.hat === 'bucket') {
        const brim = new THREE.Mesh(
          new THREE.CylinderGeometry(0.34, 0.36, 0.04, 12),
          hatMat
        );
        brim.position.y = 0.19;
        headPivot.add(brim);
        const top = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.2, 0.16, 10), hatMat);
        top.position.y = 0.28;
        headPivot.add(top);
      } else if (cfg.hat === 'tophat') {
        const brim = new THREE.Mesh(
          new THREE.CylinderGeometry(0.28, 0.28, 0.04, 12),
          makeMat('#1d202b')
        );
        brim.position.y = 0.2;
        headPivot.add(brim);
        const cyl = new THREE.Mesh(
          new THREE.CylinderGeometry(0.18, 0.18, 0.28, 12),
          makeMat('#1d202b')
        );
        cyl.position.y = 0.35;
        headPivot.add(cyl);
      } else if (cfg.hat === 'flower') {
        for (let i = 0; i < 6; i++) {
          const fl = new THREE.Mesh(
            new THREE.SphereGeometry(0.055, 6, 5),
            makeMat(i % 2 === 0 ? '#ff85a1' : '#ffd15c')
          );
          const a = (i * Math.PI) / 3;
          fl.position.set(Math.cos(a) * 0.23, 0.17, Math.sin(a) * 0.23);
          headPivot.add(fl);
        }
      } else {
        // Beanie / Cap / Beret / Helmet / Bandana / Sailor
        const cap = new THREE.Mesh(
          new THREE.SphereGeometry(0.255, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.52),
          hatMat
        );
        cap.position.y = 0.05;
        headPivot.add(cap);
        if (cfg.hat === 'cap') {
          const visor = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.03, 0.18), hatMat);
          visor.position.set(0, 0.14, 0.22);
          headPivot.add(visor);
        }
      }
    }

    // Extras (12 options)
    if (cfg.extra === 'glasses' || cfg.extra === 'sunglasses') {
      const gMat =
        cfg.extra === 'sunglasses' ? makeMat('#1a1c26', 0.2) : makeMat('#c8d4e8', 0.3);
      for (const gx of [-0.08, 0.08]) {
        const lens = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.07, 0.03), gMat);
        lens.position.set(gx, 0.03, 0.24);
        headPivot.add(lens);
      }
    } else if (cfg.extra === 'headphones') {
      const band = new THREE.Mesh(
        new THREE.TorusGeometry(0.26, 0.03, 6, 14, Math.PI),
        makeMat('#ff7a64')
      );
      band.position.y = 0.04;
      headPivot.add(band);
      for (const hx of [-0.26, 0.26]) {
        const cup = new THREE.Mesh(
          new THREE.CylinderGeometry(0.08, 0.08, 0.06, 8),
          makeMat('#282e3d')
        );
        cup.rotation.z = Math.PI / 2;
        cup.position.set(hx, 0.02, 0);
        headPivot.add(cup);
      }
    } else if (cfg.extra === 'scarf') {
      const scarf = new THREE.Mesh(
        new THREE.TorusGeometry(0.2, 0.055, 6, 12),
        makeMat('#ffd15c')
      );
      scarf.rotation.x = Math.PI / 2;
      scarf.position.y = 0.96;
      bodyRoot.add(scarf);
    } else if (cfg.extra === 'backpack') {
      const pack = new THREE.Mesh(
        new THREE.BoxGeometry(0.32, 0.38, 0.16),
        makeMat('#5b83c9')
      );
      pack.position.set(0, 0.72, -0.22);
      pack.castShadow = true;
      bodyRoot.add(pack);
    } else if (cfg.extra === 'wings') {
      for (const wx of [-1, 1]) {
        const wing = new THREE.Mesh(
          new THREE.BoxGeometry(0.35, 0.42, 0.04),
          whiteMat
        );
        wing.position.set(wx * 0.26, 0.78, -0.18);
        wing.rotation.y = wx * 0.35;
        bodyRoot.add(wing);
      }
    } else if (cfg.extra === 'coffee' || cfg.extra === 'book' || cfg.extra === 'lantern') {
      const prop = new THREE.Mesh(
        cfg.extra === 'book'
          ? new THREE.BoxGeometry(0.18, 0.22, 0.06)
          : new THREE.CylinderGeometry(0.07, 0.06, 0.14, 8),
        makeMat(cfg.extra === 'lantern' ? '#ffd15c' : '#8b5e3c')
      );
      prop.position.set(0, -0.38, 0.08);
      leftArmPivot.add(prop);
    }

    bodyRoot.add(headPivot);
  }

  rebuild(initialConfig);

  return {
    group,
    hitbox,
    updateConfig: rebuild,
    wave(cheer = false) {
      waveTimer = 1.6;
      cheerMode = cheer;
    },
    getWorldAnchor() {
      const v = new THREE.Vector3();
      group.getWorldPosition(v);
      v.y += 1.0;
      return v;
    },
    updateAnimation(dt: number, elapsed: number, reducedMotion: boolean) {
      if (reducedMotion) {
        bodyRoot.position.y = 0;
        rightArmPivot.rotation.z = 0;
        leftArmPivot.rotation.z = 0;
        return;
      }

      // Gentle idle breathing
      bodyRoot.position.y = Math.sin(elapsed * 2.2) * 0.02;
      headPivot.rotation.y = Math.sin(elapsed * 0.9) * 0.08;

      if (waveTimer > 0) {
        waveTimer = Math.max(0, waveTimer - dt);
        const phase = (1.6 - waveTimer) * 14.0;
        rightArmPivot.rotation.z = 2.4 + Math.sin(phase) * 0.45;
        if (cheerMode) {
          leftArmPivot.rotation.z = -2.4 - Math.sin(phase) * 0.45;
          bodyRoot.position.y = Math.abs(Math.sin(phase * 0.6)) * 0.24;
        }
      } else {
        rightArmPivot.rotation.z = THREE.MathUtils.lerp(
          rightArmPivot.rotation.z,
          Math.sin(elapsed * 2.0) * 0.06,
          0.14
        );
        leftArmPivot.rotation.z = THREE.MathUtils.lerp(
          leftArmPivot.rotation.z,
          -Math.sin(elapsed * 2.0) * 0.06,
          0.14
        );
      }
    },
  };
}
