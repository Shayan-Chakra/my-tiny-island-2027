import * as THREE from 'three';

export interface OceanShaderUniforms {
  [uniform: string]: THREE.IUniform<unknown>;
  uTime: THREE.IUniform<number>;
  uCold: THREE.IUniform<number>;
  uDeepColor: THREE.IUniform<THREE.Color>;
  uShallowColor: THREE.IUniform<THREE.Color>;
  uSkyColor: THREE.IUniform<THREE.Color>;
  uFoamColor: THREE.IUniform<THREE.Color>;
  uSunDir: THREE.IUniform<THREE.Vector3>;
  uIslandRadius: THREE.IUniform<number>;
}

const OCEAN_VERTEX_SHADER = /* glsl */ `
  uniform float uTime;
  varying vec3 vWorldPos;
  varying vec2 vUv;

  void main() {
    vUv = uv;
    vec4 worldPos = modelMatrix * vec4(position, 1.0);
    float dist = length(worldPos.xz);
    float wave1 = sin(worldPos.x * 0.38 + uTime * 1.15) * cos(worldPos.z * 0.32 + uTime * 0.9);
    float wave2 = sin((worldPos.x + worldPos.z) * 0.55 - uTime * 1.45) * 0.5;
    float damp = smoothstep(10.0, 22.0, dist);
    worldPos.y += (wave1 + wave2) * 0.08 * (0.35 + 0.65 * damp);
    vWorldPos = worldPos.xyz;
    gl_Position = projectionMatrix * viewMatrix * worldPos;
  }
`;

const OCEAN_FRAGMENT_SHADER = /* glsl */ `
  uniform float uTime;
  uniform float uCold;
  uniform vec3 uDeepColor;
  uniform vec3 uShallowColor;
  uniform vec3 uSkyColor;
  uniform vec3 uFoamColor;
  uniform vec3 uSunDir;
  uniform float uIslandRadius;

  varying vec3 vWorldPos;
  varying vec2 vUv;

  void main() {
    float dist = length(vWorldPos.xz);

    // Multi-layered procedural wave normal perturbation
    float w1 = sin(vWorldPos.x * 0.65 + uTime * 1.35) * cos(vWorldPos.z * 0.58 - uTime * 1.05);
    float w2 = sin(vWorldPos.x * 1.45 - uTime * 1.8 + vWorldPos.z * 1.25);
    float w3 = cos(dist * 1.9 - uTime * 1.9);

    vec3 normal = normalize(vec3(
      (w1 * 0.06 + w2 * 0.035),
      1.0,
      (w1 * 0.055 - w2 * 0.035)
    ));

    vec3 viewDir = normalize(cameraPosition - vWorldPos);
    float fresnel = pow(1.0 - max(dot(viewDir, normal), 0.0), 3.2);

    // Turquoise shallow coastal halo transitioning into deep sea
    float shallowBand = 1.0 - smoothstep(uIslandRadius - 0.6, uIslandRadius + 5.8, dist);
    vec3 baseWater = mix(uDeepColor, uShallowColor, shallowBand * 0.85);

    // Subtle icy tint when cold
    vec3 coldDeep = vec3(0.06, 0.13, 0.24);
    vec3 coldShallow = vec3(0.22, 0.44, 0.58);
    vec3 coldWater = mix(coldDeep, coldShallow, shallowBand * 0.65);
    vec3 water = mix(baseWater, coldWater, uCold * 0.68);

    // Sky reflection
    water = mix(water, uSkyColor, clamp(fresnel * 0.62, 0.0, 0.65));

    // Specular sun/moon glint
    vec3 halfVec = normalize(normalize(uSunDir) + viewDir);
    float spec = pow(max(dot(normal, halfVec), 0.0), 48.0);
    water += mix(vec3(1.0, 0.92, 0.78), vec3(0.78, 0.88, 1.0), uCold) * spec * 0.48;

    // Gentle animated shoreline foam ring
    float shoreDist = dist - uIslandRadius;
    float foamWave = sin(shoreDist * 4.5 - uTime * 2.2 + w2 * 1.2) * 0.5 + 0.5;
    float shoreMask = (1.0 - smoothstep(0.0, 1.8, abs(shoreDist - 0.45))) * smoothstep(0.35, 0.9, foamWave);
    water = mix(water, uFoamColor, shoreMask * (0.45 - uCold * 0.15));

    // Distance fade into horizon fog
    float fogFactor = smoothstep(52.0, 165.0, dist);
    water = mix(water, uSkyColor, fogFactor * 0.85);

    gl_FragColor = vec4(water, 1.0);
  }
`;

export function createOceanMaterial(): {
  material: THREE.ShaderMaterial;
  uniforms: OceanShaderUniforms;
} {
  const uniforms: OceanShaderUniforms = {
    uTime: { value: 0 },
    uCold: { value: 1 },
    uDeepColor: { value: new THREE.Color('#1a5c88') },
    uShallowColor: { value: new THREE.Color('#39c2c9') },
    uSkyColor: { value: new THREE.Color('#19253d') },
    uFoamColor: { value: new THREE.Color('#f4fbff') },
    uSunDir: { value: new THREE.Vector3(0.45, 0.6, 0.55).normalize() },
    uIslandRadius: { value: 12.6 },
  };

  const material = new THREE.ShaderMaterial({
    uniforms,
    vertexShader: OCEAN_VERTEX_SHADER,
    fragmentShader: OCEAN_FRAGMENT_SHADER,
    side: THREE.FrontSide,
  });

  return { material, uniforms };
}
