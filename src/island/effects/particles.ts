import * as THREE from 'three';

export interface ParticlesHandle {
  group: THREE.Group;
  triggerBurst: (origin: THREE.Vector3, count?: number) => void;
  updateParticles: (dt: number, elapsed: number, warmth: number, reducedMotion: boolean) => void;
}

interface BurstParticle {
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  life: number;
  maxLife: number;
  r: number;
  g: number;
  b: number;
}

const BURST_COLORS = [
  new THREE.Color('#ffd15c'),
  new THREE.Color('#ff7a64'),
  new THREE.Color('#6ed3cf'),
  new THREE.Color('#9bb8ff'),
  new THREE.Color('#ff85b3'),
  new THREE.Color('#9ee884'),
];

export function createParticles(): ParticlesHandle {
  const group = new THREE.Group();
  group.name = 'islandParticles';

  // --- 1. Falling Snow System (when cold) ---
  const snowCount = 220;
  const snowPos = new Float32Array(snowCount * 3);
  const snowSpeeds = new Float32Array(snowCount);
  for (let i = 0; i < snowCount; i++) {
    snowPos[i * 3] = (Math.random() - 0.5) * 32;
    snowPos[i * 3 + 1] = Math.random() * 18;
    snowPos[i * 3 + 2] = (Math.random() - 0.5) * 32;
    snowSpeeds[i] = 1.1 + Math.random() * 1.4;
  }
  const snowGeo = new THREE.BufferGeometry();
  snowGeo.setAttribute('position', new THREE.BufferAttribute(snowPos, 3));
  const snowMat = new THREE.PointsMaterial({
    color: '#eef6ff',
    size: 0.22,
    transparent: true,
    opacity: 0.8,
    depthWrite: false,
  });
  const snowPoints = new THREE.Points(snowGeo, snowMat);
  group.add(snowPoints);

  // --- 2. Warm Fireflies / Golden Sparkles (when warm) ---
  const fireflyCount = 70;
  const ffPos = new Float32Array(fireflyCount * 3);
  const ffSeeds = new Float32Array(fireflyCount);
  for (let i = 0; i < fireflyCount; i++) {
    const a = Math.random() * Math.PI * 2;
    const r = 2 + Math.random() * 9.5;
    ffPos[i * 3] = Math.cos(a) * r;
    ffPos[i * 3 + 1] = 1.1 + Math.random() * 4.5;
    ffPos[i * 3 + 2] = Math.sin(a) * r;
    ffSeeds[i] = Math.random() * 100;
  }
  const ffGeo = new THREE.BufferGeometry();
  ffGeo.setAttribute('position', new THREE.BufferAttribute(ffPos, 3));
  const ffMat = new THREE.PointsMaterial({
    color: '#ffe27a',
    size: 0.26,
    transparent: true,
    opacity: 0,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const fireflyPoints = new THREE.Points(ffGeo, ffMat);
  group.add(fireflyPoints);

  // --- 3. On-Demand Confetti / Sparkle Burst System ---
  const maxBurst = 160;
  const burstPos = new Float32Array(maxBurst * 3);
  const burstCol = new Float32Array(maxBurst * 3);
  const burstGeo = new THREE.BufferGeometry();
  burstGeo.setAttribute('position', new THREE.BufferAttribute(burstPos, 3));
  burstGeo.setAttribute('color', new THREE.BufferAttribute(burstCol, 3));
  const burstMat = new THREE.PointsMaterial({
    size: 0.34,
    vertexColors: true,
    transparent: true,
    opacity: 0.95,
    depthWrite: false,
  });
  const burstPoints = new THREE.Points(burstGeo, burstMat);
  group.add(burstPoints);

  const activeBursts: BurstParticle[] = [];

  return {
    group,
    triggerBurst(origin: THREE.Vector3, count = 24) {
      for (let i = 0; i < count; i++) {
        if (activeBursts.length >= maxBurst) activeBursts.shift();
        const angle = Math.random() * Math.PI * 2;
        const speed = 1.6 + Math.random() * 3.4;
        const c = BURST_COLORS[i % BURST_COLORS.length];
        activeBursts.push({
          x: origin.x + (Math.random() - 0.5) * 0.6,
          y: origin.y + 0.4,
          z: origin.z + (Math.random() - 0.5) * 0.6,
          vx: Math.cos(angle) * speed,
          vy: 2.8 + Math.random() * 3.2,
          vz: Math.sin(angle) * speed,
          life: 0,
          maxLife: 0.85 + Math.random() * 0.55,
          r: c.r,
          g: c.g,
          b: c.b,
        });
      }
    },
    updateParticles(dt: number, elapsed: number, warmth: number, reducedMotion: boolean) {
      const w = THREE.MathUtils.clamp(warmth / 100, 0, 1);

      // Snow intensity fades out as warmth rises above 50
      const snowAlpha = THREE.MathUtils.clamp(1 - w * 1.65, 0, 1);
      snowPoints.visible = snowAlpha > 0.04;
      snowMat.opacity = snowAlpha * 0.82;

      if (snowPoints.visible && !reducedMotion) {
        const pos = snowGeo.attributes.position as THREE.BufferAttribute;
        for (let i = 0; i < snowCount; i++) {
          let y = pos.getY(i) - snowSpeeds[i] * dt;
          let x = pos.getX(i) + Math.sin(elapsed * 0.8 + i) * 0.25 * dt;
          if (y < 0.2) {
            y = 17 + Math.random() * 2;
            x = (Math.random() - 0.5) * 32;
          }
          pos.setXY(i, x, y);
        }
        pos.needsUpdate = true;
      }

      // Fireflies appear when warm (>= 45)
      const ffAlpha = THREE.MathUtils.clamp((w - 0.42) / 0.4, 0, 1);
      fireflyPoints.visible = ffAlpha > 0.03;
      ffMat.opacity = ffAlpha * 0.85;
      if (fireflyPoints.visible && !reducedMotion) {
        const pos = ffGeo.attributes.position as THREE.BufferAttribute;
        for (let i = 0; i < fireflyCount; i++) {
          const seed = ffSeeds[i];
          const y = 1.4 + ((seed + elapsed * 0.35) % 4.5);
          const x = pos.getX(i) + Math.sin(elapsed * 1.4 + seed) * 0.15 * dt;
          const z = pos.getZ(i) + Math.cos(elapsed * 1.2 + seed) * 0.15 * dt;
          pos.setXYZ(i, x, y, z);
        }
        pos.needsUpdate = true;
      }

      // Burst particles
      for (let i = activeBursts.length - 1; i >= 0; i--) {
        const p = activeBursts[i];
        p.life += dt;
        if (p.life >= p.maxLife) {
          activeBursts.splice(i, 1);
          continue;
        }
        p.vy -= 7.2 * dt;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.z += p.vz * dt;
      }

      for (let i = 0; i < maxBurst; i++) {
        if (i < activeBursts.length) {
          const p = activeBursts[i];
          burstPos[i * 3] = p.x;
          burstPos[i * 3 + 1] = p.y;
          burstPos[i * 3 + 2] = p.z;
          const fade = 1 - p.life / p.maxLife;
          burstCol[i * 3] = p.r * fade;
          burstCol[i * 3 + 1] = p.g * fade;
          burstCol[i * 3 + 2] = p.b * fade;
        } else {
          burstPos[i * 3] = 0;
          burstPos[i * 3 + 1] = -999;
          burstPos[i * 3 + 2] = 0;
        }
      }
      burstGeo.attributes.position.needsUpdate = true;
      burstGeo.attributes.color.needsUpdate = true;
      burstPoints.visible = activeBursts.length > 0;
    },
  };
}
