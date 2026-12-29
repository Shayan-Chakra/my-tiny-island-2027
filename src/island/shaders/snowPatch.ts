import * as THREE from 'three';

export interface SnowShaderUniforms {
  uSnow: THREE.IUniform<number>;
  uCold: THREE.IUniform<number>;
  uTime: THREE.IUniform<number>;
}

export function createSnowUniforms(): SnowShaderUniforms {
  return {
    uSnow: { value: 1 },
    uCold: { value: 1 },
    uTime: { value: 0 },
  };
}

let patchCounter = 0;

/**
 * Patches a MeshStandardMaterial or MeshLambertMaterial via onBeforeCompile
 * to smoothly blend procedural snow onto upward-facing world normals (uSnow)
 * and shift lighting temperature between cold winter blues and warm sunlight (uCold).
 */
export function patchSnowMaterial<
  T extends THREE.MeshStandardMaterial | THREE.MeshLambertMaterial
>(
  material: T,
  uniforms: SnowShaderUniforms,
  options?: {
    snowStrength?: number;
    snowColor?: string;
    coldTint?: string;
  }
): T {
  const snowStrength = options?.snowStrength ?? 1.0;
  const snowColor = new THREE.Color(options?.snowColor ?? '#c2d4ed');
  const coldTint = new THREE.Color(options?.coldTint ?? '#6e83a8');
  const cacheId = `snowPatch_${++patchCounter}_${snowStrength.toFixed(2)}`;

  material.customProgramCacheKey = () => cacheId;

  material.onBeforeCompile = (shader) => {
    shader.uniforms.uSnow = uniforms.uSnow;
    shader.uniforms.uCold = uniforms.uCold;
    shader.uniforms.uTime = uniforms.uTime;
    shader.uniforms.uSnowStrength = { value: snowStrength };
    shader.uniforms.uSnowColor = { value: snowColor };
    shader.uniforms.uColdTint = { value: coldTint };

    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
        varying vec3 vSnowWorldNormal;
        varying vec3 vSnowWorldPos;`
      )
      .replace(
        '#include <worldpos_vertex>',
        `#include <worldpos_vertex>
        vec4 snowWp = vec4(transformed, 1.0);
        #ifdef USE_INSTANCING
          snowWp = instanceMatrix * snowWp;
        #endif
        snowWp = modelMatrix * snowWp;
        vSnowWorldPos = snowWp.xyz;
        mat3 snowNormalMat = mat3(modelMatrix);
        #ifdef USE_INSTANCING
          snowNormalMat = snowNormalMat * mat3(instanceMatrix);
        #endif
        vSnowWorldNormal = normalize(snowNormalMat * objectNormal);`
      );

    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
        uniform float uSnow;
        uniform float uCold;
        uniform float uTime;
        uniform float uSnowStrength;
        uniform vec3 uSnowColor;
        uniform vec3 uColdTint;
        varying vec3 vSnowWorldNormal;
        varying vec3 vSnowWorldPos;`
      )
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
        float upDot = clamp(normalize(vSnowWorldNormal).y, 0.0, 1.0);
        float noiseEdge = sin(vSnowWorldPos.x * 1.35 + vSnowWorldPos.z * 1.15) * 0.06;
        float snowMask = smoothstep(0.28, 0.72, upDot + noiseEdge) * clamp(uSnow * uSnowStrength, 0.0, 1.0);
        diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * uColdTint, uCold * 0.28);
        diffuseColor.rgb = mix(diffuseColor.rgb, uSnowColor, snowMask);`
      );
  };

  material.needsUpdate = true;
  return material;
}
