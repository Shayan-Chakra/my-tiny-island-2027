import * as THREE from 'three';
import { patchSnowMaterial, SnowShaderUniforms } from '../shaders/snowPatch';

/**
 * 5x7 pixel-block glyph map for crisp toy-diorama 3D year digits.
 */
const GLYPHS: Record<string, string[]> = {
  '0': ['111', '101', '101', '101', '111'],
  '1': ['010', '110', '010', '010', '111'],
  '2': ['111', '001', '111', '100', '111'],
  '3': ['111', '001', '111', '001', '111'],
  '4': ['101', '101', '111', '001', '001'],
  '5': ['111', '100', '111', '001', '111'],
  '6': ['111', '100', '111', '101', '111'],
  '7': ['111', '001', '001', '010', '010'],
  '8': ['111', '101', '111', '101', '111'],
  '9': ['111', '101', '111', '001', '111'],
};

export interface DigitsHandle {
  group: THREE.Group;
  setYear: (year: number) => void;
  updateGlow: (warmth: number) => void;
}

export function createDigits2027(
  uniforms: SnowShaderUniforms,
  initialYear = 2027
): DigitsHandle {
  const group = new THREE.Group();
  group.name = 'digits2027';

  const blockMat = patchSnowMaterial(
    new THREE.MeshStandardMaterial({
      color: '#fbf9f5',
      roughness: 0.45,
      metalness: 0.05,
      emissive: new THREE.Color('#ffd49b'),
      emissiveIntensity: 0.05,
    }),
    uniforms,
    { snowStrength: 0.65 }
  );

  const plinthMat = patchSnowMaterial(
    new THREE.MeshStandardMaterial({
      color: '#8c92a4',
      roughness: 0.85,
    }),
    uniforms,
    { snowStrength: 0.85 }
  );

  const plinth = new THREE.Mesh(
    new THREE.BoxGeometry(5.6, 0.35, 1.0),
    plinthMat
  );
  plinth.position.set(0, -0.3, 0);
  plinth.castShadow = true;
  plinth.receiveShadow = true;
  group.add(plinth);

  const digitsContainer = new THREE.Group();
  group.add(digitsContainer);

  const blockGeo = new THREE.BoxGeometry(0.32, 0.32, 0.42);
  let currentYear = -1;

  function buildYear(year: number) {
    if (year === currentYear) return;
    currentYear = year;

    while (digitsContainer.children.length > 0) {
      digitsContainer.remove(digitsContainer.children[0]);
    }

    const str = String(year).slice(0, 4);
    const digitWidth = 3 * 0.32;
    const gap = 0.34;
    const totalWidth = str.length * digitWidth + (str.length - 1) * gap;
    const startX = -totalWidth / 2 + 0.16;

    for (let i = 0; i < str.length; i++) {
      const ch = str[i];
      const pattern = GLYPHS[ch] ?? GLYPHS['0'];
      const digitGroup = new THREE.Group();
      const ox = startX + i * (digitWidth + gap);

      for (let row = 0; row < pattern.length; row++) {
        for (let col = 0; col < pattern[row].length; col++) {
          if (pattern[row][col] === '1') {
            const cube = new THREE.Mesh(blockGeo, blockMat);
            cube.position.set(
              ox + col * 0.31,
              (pattern.length - 1 - row) * 0.31 + 0.05,
              0
            );
            cube.castShadow = true;
            cube.receiveShadow = true;
            digitGroup.add(cube);
          }
        }
      }
      digitsContainer.add(digitGroup);
    }
  }

  buildYear(initialYear);

  // Position at the front cliff edge facing the camera
  group.position.set(0, 0.68, 10.65);
  group.rotation.x = -0.1;

  return {
    group,
    setYear: buildYear,
    updateGlow(warmth: number) {
      const t = Math.max(0, Math.min(1, warmth / 100));
      blockMat.emissiveIntensity = 0.04 + t * 0.18;
    },
  };
}
