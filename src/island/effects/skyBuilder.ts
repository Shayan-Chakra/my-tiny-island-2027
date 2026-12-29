import * as THREE from 'three';
import { ThemeMode } from '../types';

export interface SkyHandle {
  group: THREE.Group;
  sunLight: THREE.DirectionalLight;
  hemiLight: THREE.HemisphereLight;
  fog: THREE.Fog;
  skyColor: THREE.Color;
  sunDirection: THREE.Vector3;
  updateSky: (
    warmth: number,
    themeMode: ThemeMode,
    elapsed: number,
    reducedMotion: boolean
  ) => void;
}

const SKY_VERT = /* glsl */ `
  varying vec3 vDir;
  void main() {
    vDir = normalize(position);
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const SKY_FRAG = /* glsl */ `
  uniform vec3 uTopColor;
  uniform vec3 uMidColor;
  uniform vec3 uHorizonColor;
  varying vec3 vDir;

  void main() {
    float h = clamp(vDir.y, 0.0, 1.0);
    vec3 col = mix(uHorizonColor, uMidColor, smoothstep(0.0, 0.28, h));
    col = mix(col, uTopColor, smoothstep(0.24, 0.88, h));
    gl_FragColor = vec4(col, 1.0);
  }
`;

export function createSky(scene: THREE.Scene): SkyHandle {
  const group = new THREE.Group();
  group.name = 'skySystem';

  const topColor = new THREE.Color('#0c1528');
  const midColor = new THREE.Color('#192848');
  const horizonColor = new THREE.Color('#24385c');

  const skyMat = new THREE.ShaderMaterial({
    uniforms: {
      uTopColor: { value: topColor },
      uMidColor: { value: midColor },
      uHorizonColor: { value: horizonColor },
    },
    vertexShader: SKY_VERT,
    fragmentShader: SKY_FRAG,
    side: THREE.BackSide,
    depthWrite: false,
  });

  const dome = new THREE.Mesh(new THREE.SphereGeometry(220, 24, 16), skyMat);
  group.add(dome);

  // Starfield
  const starCount = 320;
  const starPos = new Float32Array(starCount * 3);
  for (let i = 0; i < starCount; i++) {
    const theta = Math.random() * Math.PI * 2;
    const phi = Math.random() * Math.PI * 0.44;
    const r = 175;
    starPos[i * 3] = Math.sin(phi) * Math.cos(theta) * r;
    starPos[i * 3 + 1] = Math.cos(phi) * r;
    starPos[i * 3 + 2] = Math.sin(phi) * Math.sin(theta) * r;
  }
  const starGeo = new THREE.BufferGeometry();
  starGeo.setAttribute('position', new THREE.BufferAttribute(starPos, 3));
  const starMat = new THREE.PointsMaterial({
    color: '#eef6ff',
    size: 1.35,
    transparent: true,
    opacity: 0.85,
    depthWrite: false,
  });
  const stars = new THREE.Points(starGeo, starMat);
  group.add(stars);

  // Rising Moon
  const moonMat = new THREE.MeshBasicMaterial({ color: '#fff4d4' });
  const moon = new THREE.Mesh(new THREE.SphereGeometry(3.2, 16, 12), moonMat);
  moon.position.set(-48, 34, -95);
  group.add(moon);

  // Sun disc
  const sunDiscMat = new THREE.MeshBasicMaterial({ color: '#ffe08a' });
  const sunDisc = new THREE.Mesh(new THREE.SphereGeometry(4.2, 16, 12), sunDiscMat);
  sunDisc.position.set(54, 42, -88);
  group.add(sunDisc);

  // Fluffy low-poly drifting clouds
  const cloudMat = new THREE.MeshStandardMaterial({
    color: '#ffffff',
    roughness: 0.9,
    metalness: 0.0,
    transparent: true,
    opacity: 0.9,
  });

  const clouds: { mesh: THREE.Group; baseX: number; speed: number; radius: number }[] =
    [];
  const cloudCoords: [number, number, number, number][] = [
    [-26, 20, -24, 1.3],
    [22, 23, -32, 1.6],
    [-8, 25, -42, 1.15],
    [34, 18, -14, 1.2],
    [-36, 19, 8, 1.05],
  ];
  for (let i = 0; i < cloudCoords.length; i++) {
    const [cx, cy, cz, cs] = cloudCoords[i];
    const cGroup = new THREE.Group();
    cGroup.position.set(cx, cy, cz);
    cGroup.scale.setScalar(cs);
    for (let j = 0; j < 4; j++) {
      const puff = new THREE.Mesh(
        new THREE.SphereGeometry(j === 1 ? 2.1 : 1.5, 8, 7),
        cloudMat
      );
      puff.position.set((j - 1.5) * 1.45, j === 1 ? 0.55 : 0, (j % 2) * 0.45);
      puff.scale.set(1.25, 0.72, 1.0);
      cGroup.add(puff);
    }
    group.add(cGroup);
    clouds.push({ mesh: cGroup, baseX: cx, speed: 0.28 + i * 0.07, radius: 55 });
  }

  // Lighting & Fog
  const hemiLight = new THREE.HemisphereLight('#a8c7ff', '#25354f', 0.75);
  scene.add(hemiLight);

  const sunLight = new THREE.DirectionalLight('#fff2da', 1.4);
  sunLight.position.set(20, 28, 18);
  sunLight.castShadow = true;
  sunLight.shadow.mapSize.set(1024, 1024);
  sunLight.shadow.camera.near = 2;
  sunLight.shadow.camera.far = 90;
  sunLight.shadow.camera.left = -22;
  sunLight.shadow.camera.right = 22;
  sunLight.shadow.camera.top = 22;
  sunLight.shadow.camera.bottom = -22;
  sunLight.shadow.bias = -0.0005;
  scene.add(sunLight);

  const fog = new THREE.Fog('#1f2f4d', 58, 185);
  scene.fog = fog;
  scene.add(group);

  const sunDirection = new THREE.Vector3(0.45, 0.65, 0.45).normalize();

  // Palette anchors
  const cNightTop = new THREE.Color('#091122');
  const cNightMid = new THREE.Color('#16233d');
  const cNightHor = new THREE.Color('#223354');

  const cDawnTop = new THREE.Color('#282158');
  const cDawnMid = new THREE.Color('#80588d');
  const cDawnHor = new THREE.Color('#f2a58c');

  const cWarmTop = new THREE.Color('#5a9be8');
  const cWarmMid = new THREE.Color('#9cd1ff');
  const cWarmHor = new THREE.Color('#ffe0c2');

  const cCloudNight = new THREE.Color('#5a6d91');
  const cCloudDawn = new THREE.Color('#ffc4b5');
  const cCloudWarm = new THREE.Color('#ffffff');

  return {
    group,
    sunLight,
    hemiLight,
    fog,
    skyColor: horizonColor,
    sunDirection,
    updateSky(
      warmth: number,
      themeMode: ThemeMode,
      elapsed: number,
      reducedMotion: boolean
    ) {
      let w = THREE.MathUtils.clamp(warmth / 100, 0, 1);
      if (themeMode === 'night') {
        w = Math.min(w, 0.16);
      } else if (themeMode === 'day') {
        w = Math.max(w, 0.85);
      }

      if (w < 0.45) {
        const t = w / 0.45;
        topColor.copy(cNightTop).lerp(cDawnTop, t);
        midColor.copy(cNightMid).lerp(cDawnMid, t);
        horizonColor.copy(cNightHor).lerp(cDawnHor, t);
        cloudMat.color.copy(cCloudNight).lerp(cCloudDawn, t);
      } else {
        const t = (w - 0.45) / 0.55;
        topColor.copy(cDawnTop).lerp(cWarmTop, t);
        midColor.copy(cDawnMid).lerp(cWarmMid, t);
        horizonColor.copy(cDawnHor).lerp(cWarmHor, t);
        cloudMat.color.copy(cCloudDawn).lerp(cCloudWarm, t);
      }

      fog.color.copy(horizonColor);

      // Stars & moon fade out as day warms
      const nightness = 1 - THREE.MathUtils.smoothstep(w, 0.18, 0.72);
      starMat.opacity = nightness * 0.88;
      stars.visible = nightness > 0.03;
      moon.visible = nightness > 0.05;
      moon.position.y = 22 + nightness * 22;

      sunDisc.visible = w > 0.28;
      sunDisc.position.y = 14 + w * 34;

      // Directional & hemisphere lights
      hemiLight.intensity = 0.58 + w * 0.52;
      hemiLight.color.copy(midColor).lerp(cCloudWarm, 0.45);
      sunLight.intensity = 0.75 + w * 1.15;
      sunLight.color
        .set('#8db4ff')
        .lerp(new THREE.Color('#ffcb9e'), Math.min(1, w * 1.5))
        .lerp(new THREE.Color('#fff5e0'), Math.max(0, (w - 0.4) / 0.6));

      sunLight.position.set(14 + w * 10, 18 + w * 14, 18);
      sunDirection.copy(sunLight.position).normalize();

      if (!reducedMotion) {
        for (const c of clouds) {
          c.mesh.position.x =
            ((c.baseX + elapsed * c.speed + c.radius) % (c.radius * 2)) - c.radius;
        }
      }
    },
  };
}
