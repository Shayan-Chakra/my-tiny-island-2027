import * as THREE from 'three';
import { patchSnowMaterial, SnowShaderUniforms } from '../shaders/snowPatch';
import { FriendIslandSnapshot, growFromXp } from '../types';

export interface LandmarksHandle {
  group: THREE.Group;
  hitboxes: THREE.Object3D[];
  getChestAnchor: () => THREE.Vector3;
  getFriendAnchor: (friendId: string) => THREE.Vector3 | null;
  updateLandmarks: (params: {
    xp: number;
    warmth: number;
    collectibles: string[];
    hasBeachChest: boolean;
    friends: FriendIslandSnapshot[];
    showFriendIslands: boolean;
    elapsed: number;
    reducedMotion: boolean;
  }) => void;
}

export function createLandmarks(uniforms: SnowShaderUniforms): LandmarksHandle {
  const group = new THREE.Group();
  group.name = 'islandLandmarks';

  const hitboxes: THREE.Object3D[] = [];

  const makeMat = (color: string, snowStrength = 0.75) =>
    patchSnowMaterial(
      new THREE.MeshStandardMaterial({ color, roughness: 0.78 }),
      uniforms,
      { snowStrength }
    );

  // --- 1. Pastel Neighbor Houses ---
  const neighborConfigs: {
    pos: [number, number, number];
    rot: number;
    wall: string;
    roof: string;
    need: number;
  }[] = [
    { pos: [-7.9, 0.9, 3.6], rot: 0.8, wall: '#ffe8d6', roof: '#f4a261', need: 0.3 },
    { pos: [7.8, 0.9, 2.2], rot: -0.9, wall: '#e2ece9', roof: '#6d9dc5', need: 0.45 },
    { pos: [-3.9, 1.9, -4.6], rot: 0.3, wall: '#fde2e4', roof: '#e07a5f', need: 0.56 },
    { pos: [2.4, 1.9, -5.6], rot: -0.4, wall: '#ede7f6', roof: '#8e7dbe', need: 0.7 },
  ];

  const neighborHouses: { mesh: THREE.Group; need: number }[] = [];
  for (const cfg of neighborConfigs) {
    const h = new THREE.Group();
    h.position.set(...cfg.pos);
    h.rotation.y = cfg.rot;

    const body = new THREE.Mesh(
      new THREE.BoxGeometry(1.15, 0.95, 1.0),
      makeMat(cfg.wall, 0.3)
    );
    body.position.y = 0.475;
    body.castShadow = true;
    body.receiveShadow = true;
    h.add(body);

    const roof = new THREE.Mesh(
      new THREE.ConeGeometry(0.9, 0.65, 4),
      makeMat(cfg.roof, 0.9)
    );
    roof.position.y = 1.25;
    roof.rotation.y = Math.PI / 4;
    roof.castShadow = true;
    h.add(roof);

    group.add(h);
    neighborHouses.push({ mesh: h, need: cfg.need });
  }

  // --- 2. Rotating Windmill (18,000 XP / Lv 9, needGrow ~ 0.60) ---
  const windmillGroup = new THREE.Group();
  windmillGroup.position.set(-4.3, 1.9, -1.5);
  windmillGroup.rotation.y = 0.6;

  const wmBody = new THREE.Mesh(
    new THREE.CylinderGeometry(0.56, 0.84, 2.5, 8),
    makeMat('#fff6ea', 0.35)
  );
  wmBody.position.y = 1.25;
  wmBody.castShadow = true;
  windmillGroup.add(wmBody);

  const wmRoof = new THREE.Mesh(
    new THREE.ConeGeometry(0.7, 0.75, 8),
    makeMat('#e8604c', 0.9)
  );
  wmRoof.position.y = 2.85;
  wmRoof.castShadow = true;
  windmillGroup.add(wmRoof);

  const wmRotor = new THREE.Group();
  wmRotor.position.set(0, 2.25, 0.68);
  const sailMat = makeMat('#fffdf8', 0.3);
  const sparMat = makeMat('#7d5336', 0.2);

  for (let i = 0; i < 4; i++) {
    const arm = new THREE.Group();
    arm.rotation.z = (i * Math.PI) / 2;

    const spar = new THREE.Mesh(new THREE.BoxGeometry(0.08, 1.4, 0.08), sparMat);
    spar.position.y = 0.7;
    arm.add(spar);

    const sail = new THREE.Mesh(new THREE.BoxGeometry(0.36, 1.05, 0.03), sailMat);
    sail.position.set(0.18, 0.82, 0.02);
    sail.castShadow = true;
    arm.add(sail);

    wmRotor.add(arm);
  }
  windmillGroup.add(wmRotor);
  group.add(windmillGroup);

  // --- 3. Rotating Glowing Ferris Wheel (35,000 XP / Lv 11, needGrow ~ 0.82) ---
  const ferrisGroup = new THREE.Group();
  ferrisGroup.position.set(8.6, 0.9, -4.4);
  ferrisGroup.rotation.y = -0.65;

  const legMat = makeMat('#dce4f2', 0.4);
  for (const lx of [-0.65, 0.65]) {
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.1, 2.6, 6), legMat);
    leg.position.set(lx, 1.2, 0);
    leg.rotation.z = lx > 0 ? 0.24 : -0.24;
    leg.castShadow = true;
    ferrisGroup.add(leg);
  }

  const ferrisWheel = new THREE.Group();
  ferrisWheel.position.set(0, 2.35, 0.18);

  const rimMat = makeMat('#ffd15c', 0.3);
  const rim = new THREE.Mesh(new THREE.TorusGeometry(1.55, 0.06, 8, 24), rimMat);
  ferrisWheel.add(rim);

  for (let i = 0; i < 8; i++) {
    const spoke = new THREE.Mesh(new THREE.BoxGeometry(0.05, 3.1, 0.05), rimMat);
    spoke.rotation.z = (i * Math.PI) / 4;
    ferrisWheel.add(spoke);
  }

  const gondolaColors = [
    '#ff7a8a',
    '#ffd15c',
    '#6ed3cf',
    '#9bb8ff',
    '#ff9f6e',
    '#b89cff',
    '#7ad98b',
    '#ffb5d6',
  ];
  const gondolas: THREE.Mesh[] = [];
  for (let i = 0; i < 8; i++) {
    const angle = (i * Math.PI) / 4;
    const gMat = new THREE.MeshStandardMaterial({
      color: gondolaColors[i],
      emissive: new THREE.Color(gondolaColors[i]),
      emissiveIntensity: 0.5,
      roughness: 0.4,
    });
    const gondola = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.36, 0.32), gMat);
    gondola.position.set(Math.cos(angle) * 1.55, Math.sin(angle) * 1.55, 0);
    gondola.castShadow = true;
    ferrisWheel.add(gondola);
    gondolas.push(gondola);
  }

  ferrisGroup.add(ferrisWheel);
  group.add(ferrisGroup);

  // --- 4. Beach Collectibles & Scenic Props ---
  // a) Yellow beach umbrella & towel ('umbrella')
  const umbrellaGroup = new THREE.Group();
  umbrellaGroup.position.set(-8.9, 0.45, 7.3);
  const towel = new THREE.Mesh(
    new THREE.BoxGeometry(1.15, 0.04, 0.68),
    makeMat('#ff85a1', 0.2)
  );
  towel.rotation.y = 0.4;
  umbrellaGroup.add(towel);

  const uPole = new THREE.Mesh(
    new THREE.CylinderGeometry(0.04, 0.04, 1.35, 6),
    makeMat('#f6f0e6', 0.2)
  );
  uPole.position.set(-0.2, 0.68, -0.15);
  uPole.rotation.z = 0.14;
  umbrellaGroup.add(uPole);

  const uCanopy = new THREE.Mesh(
    new THREE.ConeGeometry(0.85, 0.35, 8),
    makeMat('#ffd15c', 0.35)
  );
  uCanopy.position.set(-0.28, 1.32, -0.15);
  uCanopy.rotation.z = 0.14;
  uCanopy.castShadow = true;
  umbrellaGroup.add(uCanopy);
  group.add(umbrellaGroup);

  // b) Pink flamingo float ('swan')
  const flamingoGroup = new THREE.Group();
  flamingoGroup.position.set(-13.8, 0.06, 5.1);
  const flamingoMat = new THREE.MeshStandardMaterial({
    color: '#ff74a4',
    roughness: 0.35,
  });
  const fRing = new THREE.Mesh(
    new THREE.TorusGeometry(0.45, 0.16, 8, 18),
    flamingoMat
  );
  fRing.rotation.x = Math.PI / 2;
  flamingoGroup.add(fRing);
  const fNeck = new THREE.Mesh(
    new THREE.CylinderGeometry(0.07, 0.09, 0.62, 6),
    flamingoMat
  );
  fNeck.position.set(0.35, 0.32, 0);
  fNeck.rotation.z = -0.25;
  flamingoGroup.add(fNeck);
  const fHead = new THREE.Mesh(new THREE.SphereGeometry(0.13, 8, 6), flamingoMat);
  fHead.position.set(0.44, 0.62, 0);
  flamingoGroup.add(fHead);
  group.add(flamingoGroup);

  // c) Sailboat by the dock ('sailboat')
  const sailboatGroup = new THREE.Group();
  sailboatGroup.position.set(12.8, 0.05, 9.6);
  sailboatGroup.rotation.y = -0.5;
  const hull = new THREE.Mesh(
    new THREE.BoxGeometry(0.95, 0.36, 2.05),
    makeMat('#b87447', 0.2)
  );
  hull.castShadow = true;
  sailboatGroup.add(hull);
  const mast = new THREE.Mesh(
    new THREE.CylinderGeometry(0.04, 0.05, 2.1, 6),
    makeMat('#e8dfd1', 0.1)
  );
  mast.position.y = 1.1;
  sailboatGroup.add(mast);
  const sailShape = new THREE.Shape();
  sailShape.moveTo(0, 0);
  sailShape.lineTo(0, 1.55);
  sailShape.lineTo(1.05, 0.1);
  sailShape.closePath();
  const sailMesh = new THREE.Mesh(
    new THREE.ShapeGeometry(sailShape),
    new THREE.MeshStandardMaterial({
      color: '#ffffff',
      side: THREE.DoubleSide,
      roughness: 0.5,
    })
  );
  sailMesh.position.set(0.04, 0.42, 0);
  sailMesh.rotation.y = Math.PI / 2;
  sailboatGroup.add(sailMesh);
  group.add(sailboatGroup);

  // d) Floating Hot Air Balloon ('balloon')
  const balloonGroup = new THREE.Group();
  balloonGroup.position.set(-7.5, 8.8, -6.0);
  const envMat = new THREE.MeshStandardMaterial({
    color: '#ff7a64',
    roughness: 0.55,
  });
  const envStripeMat = new THREE.MeshStandardMaterial({
    color: '#ffd15c',
    roughness: 0.55,
  });
  const env = new THREE.Mesh(new THREE.SphereGeometry(0.95, 12, 10), envMat);
  env.scale.set(1, 1.25, 1);
  env.castShadow = true;
  balloonGroup.add(env);
  const band = new THREE.Mesh(
    new THREE.CylinderGeometry(0.97, 0.9, 0.42, 12),
    envStripeMat
  );
  band.position.y = 0.05;
  balloonGroup.add(band);
  const basket = new THREE.Mesh(
    new THREE.BoxGeometry(0.45, 0.35, 0.45),
    makeMat('#9c6b45', 0.1)
  );
  basket.position.y = -1.55;
  balloonGroup.add(basket);
  group.add(balloonGroup);

  // e) Crown & Party collectibles monument markers (visible near plaza/dock when collected)
  const crownMarker = new THREE.Group();
  crownMarker.position.set(2.4, 0.92, 6.2);
  const crownMesh = new THREE.Mesh(
    new THREE.CylinderGeometry(0.32, 0.24, 0.28, 6),
    new THREE.MeshStandardMaterial({
      color: '#ffd15c',
      emissive: '#ffb700',
      emissiveIntensity: 0.35,
      metalness: 0.35,
      roughness: 0.3,
    })
  );
  crownMesh.position.y = 0.32;
  crownMarker.add(crownMesh);
  group.add(crownMarker);

  const partyMarker = new THREE.Group();
  partyMarker.position.set(-3.2, 0.92, 5.8);
  const partyCone = new THREE.Mesh(
    new THREE.ConeGeometry(0.24, 0.52, 8),
    new THREE.MeshStandardMaterial({ color: '#a882ff', roughness: 0.4 })
  );
  partyCone.position.y = 0.3;
  partyMarker.add(partyCone);
  group.add(partyMarker);

  // --- 5. Washed-Up Beach Gift Chest ---
  const chestGroup = new THREE.Group();
  const chestAnchor = new THREE.Vector3(4.2, 0.45, 10.9);
  chestGroup.position.copy(chestAnchor);
  chestGroup.rotation.y = -0.35;

  const chestWood = new THREE.Mesh(
    new THREE.BoxGeometry(0.92, 0.58, 0.66),
    makeMat('#9c5d36', 0.2)
  );
  chestWood.position.y = 0.29;
  chestWood.castShadow = true;
  chestGroup.add(chestWood);

  const chestGold = new THREE.Mesh(
    new THREE.BoxGeometry(0.96, 0.14, 0.7),
    new THREE.MeshStandardMaterial({
      color: '#ffd15c',
      emissive: new THREE.Color('#ffaa2b'),
      emissiveIntensity: 0.5,
      metalness: 0.4,
      roughness: 0.3,
    })
  );
  chestGold.position.y = 0.48;
  chestGroup.add(chestGold);

  const chestHitbox = new THREE.Mesh(
    new THREE.BoxGeometry(1.4, 1.2, 1.2),
    new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false })
  );
  chestHitbox.position.y = 0.5;
  chestHitbox.userData = {
    kind: 'chest',
    id: 'chest',
    label: 'Gift chest',
  };
  chestGroup.add(chestHitbox);
  hitboxes.push(chestHitbox);
  group.add(chestGroup);

  // --- 6. Friend Islands in Surrounding Ocean ---
  const friendGroup = new THREE.Group();
  group.add(friendGroup);
  const friendEntries = new Map<
    string,
    {
      container: THREE.Group;
      hitbox: THREE.Mesh;
      beaconMat: THREE.MeshStandardMaterial;
      anchor: THREE.Vector3;
    }
  >();

  let lastFriendKey = '';

  function syncFriends(friends: FriendIslandSnapshot[], visible: boolean) {
    friendGroup.visible = visible && friends.length > 0;
    const key = friends.map((f) => `${f.id}:${f.name}:${f.xp}`).join('|');
    if (key === lastFriendKey) return;
    lastFriendKey = key;

    // Clear previous friend islands & hitboxes
    for (const entry of friendEntries.values()) {
      const idx = hitboxes.indexOf(entry.hitbox);
      if (idx !== -1) hitboxes.splice(idx, 1);
    }
    friendEntries.clear();
    while (friendGroup.children.length > 0) {
      friendGroup.remove(friendGroup.children[0]);
    }

    const maxFriends = Math.min(friends.length, 6);
    for (let i = 0; i < maxFriends; i++) {
      const f = friends[i];
      const angle = Math.PI + (i - (maxFriends - 1) / 2) * 0.48;
      const dist = 25 + (i % 2) * 3.5;
      const fx = Math.sin(angle) * dist;
      const fz = Math.cos(angle) * dist;

      const fIsle = new THREE.Group();
      fIsle.position.set(fx, 0, fz);

      const sand = new THREE.Mesh(
        new THREE.CylinderGeometry(2.6, 3.0, 0.45, 16),
        makeMat('#f0d69b', 0.65)
      );
      sand.position.y = 0.05;
      fIsle.add(sand);

      const grass = new THREE.Mesh(
        new THREE.CylinderGeometry(2.05, 2.25, 0.5, 14),
        makeMat('#7ac76c', 0.85)
      );
      grass.position.y = 0.4;
      fIsle.add(grass);

      const house = new THREE.Mesh(
        new THREE.BoxGeometry(0.9, 0.72, 0.82),
        makeMat('#fff0da', 0.3)
      );
      house.position.set(-0.3, 0.95, 0);
      fIsle.add(house);

      const roof = new THREE.Mesh(
        new THREE.ConeGeometry(0.76, 0.55, 4),
        makeMat('#e8604c', 0.8)
      );
      roof.position.set(-0.3, 1.55, 0);
      roof.rotation.y = Math.PI / 4;
      fIsle.add(roof);

      const beaconMat = new THREE.MeshStandardMaterial({
        color: '#ffe38f',
        emissive: new THREE.Color('#ffbe42'),
        emissiveIntensity: 0.4,
        roughness: 0.3,
      });
      const beacon = new THREE.Mesh(new THREE.SphereGeometry(0.24, 8, 6), beaconMat);
      beacon.position.set(0.6, 1.15, 0.35);
      fIsle.add(beacon);

      const fHitbox = new THREE.Mesh(
        new THREE.CylinderGeometry(2.8, 2.8, 2.6, 10),
        new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false })
      );
      fHitbox.position.y = 1.0;
      fHitbox.userData = {
        kind: 'friend',
        id: f.id,
        label: `${f.name}'s island`,
      };
      fIsle.add(fHitbox);
      hitboxes.push(fHitbox);

      friendGroup.add(fIsle);
      friendEntries.set(f.id, {
        container: fIsle,
        hitbox: fHitbox,
        beaconMat,
        anchor: new THREE.Vector3(fx, 1.2, fz),
      });
    }
  }

  return {
    group,
    hitboxes,
    getChestAnchor() {
      return chestAnchor.clone();
    },
    getFriendAnchor(friendId: string) {
      return friendEntries.get(friendId)?.anchor.clone() ?? null;
    },
    updateLandmarks({
      xp,
      warmth,
      collectibles,
      hasBeachChest,
      friends,
      showFriendIslands,
      elapsed,
      reducedMotion,
    }) {
      const g = growFromXp(xp);
      const w = THREE.MathUtils.clamp(warmth / 100, 0, 1);

      // Neighbor houses
      for (const nh of neighborHouses) {
        const t = THREE.MathUtils.clamp((g - nh.need) / 0.14, 0, 1);
        nh.mesh.visible = t > 0.02;
        if (nh.mesh.visible) nh.mesh.scale.setScalar(t);
      }

      // Windmill (18,000 XP / Lv 9 -> g >= 0.60)
      const wmT = THREE.MathUtils.clamp((g - 0.58) / 0.12, 0, 1);
      windmillGroup.visible = wmT > 0.02;
      if (windmillGroup.visible) {
        windmillGroup.scale.setScalar(wmT);
        if (!reducedMotion) {
          wmRotor.rotation.z = elapsed * 0.95;
        }
      }

      // Ferris Wheel (35,000 XP / Lv 11 -> g >= 0.82)
      const fwT = THREE.MathUtils.clamp((g - 0.8) / 0.12, 0, 1);
      ferrisGroup.visible = fwT > 0.02;
      if (ferrisGroup.visible) {
        ferrisGroup.scale.setScalar(fwT);
        if (!reducedMotion) {
          ferrisWheel.rotation.z = elapsed * 0.38;
        }
        for (const gon of gondolas) {
          gon.rotation.z = -ferrisWheel.rotation.z;
          const m = gon.material as THREE.MeshStandardMaterial;
          m.emissiveIntensity = 0.3 + w * 0.9;
        }
      }

      // Collectibles (shown if explicitly unlocked OR at high year progress)
      const has = (id: string) => collectibles.includes(id) || g >= 0.88;
      umbrellaGroup.visible = has('umbrella') || g >= 0.25;
      flamingoGroup.visible = has('swan') || g >= 0.48;
      sailboatGroup.visible = has('sailboat') || g >= 0.36;
      balloonGroup.visible = has('balloon') || g >= 0.72;
      crownMarker.visible = collectibles.includes('crown');
      partyMarker.visible = collectibles.includes('party');

      if (!reducedMotion) {
        flamingoGroup.position.y = 0.06 + Math.sin(elapsed * 1.8) * 0.06;
        sailboatGroup.position.y = 0.05 + Math.sin(elapsed * 1.4 + 1.0) * 0.05;
        sailboatGroup.rotation.z = Math.sin(elapsed * 1.1) * 0.04;

        balloonGroup.position.x = -7.5 + Math.sin(elapsed * 0.25) * 2.4;
        balloonGroup.position.y = 8.6 + Math.sin(elapsed * 0.6) * 0.45;
        balloonGroup.position.z = -6.0 + Math.cos(elapsed * 0.25) * 1.8;

        crownMesh.rotation.y = elapsed * 0.9;
      }

      // Beach Gift Chest
      chestGroup.visible = hasBeachChest;
      if (hasBeachChest && !reducedMotion) {
        chestGroup.position.y = 0.45 + Math.abs(Math.sin(elapsed * 2.2)) * 0.1;
      }

      // Friend islands
      syncFriends(friends, showFriendIslands);
      for (const f of friends) {
        const entry = friendEntries.get(f.id);
        if (entry) {
          const fw = THREE.MathUtils.clamp(f.warmth / 100, 0, 1);
          entry.beaconMat.emissiveIntensity = 0.2 + fw * 1.5;
          if (!reducedMotion) {
            entry.container.position.y = Math.sin(elapsed * 0.9 + entry.anchor.x) * 0.06;
          }
        }
      }
    },
  };
}
