import type { CSSProperties } from 'react';
import type { Vector3 } from 'three';

export type BuildingId =
  | 'home'
  | 'library'
  | 'gym'
  | 'cafe'
  | 'sky'
  | 'money'
  | 'goal';

export type PetType = 'dog' | 'cat' | 'bunny' | 'fox' | 'penguin' | 'none';

export type CollectibleId =
  | 'swan'
  | 'sailboat'
  | 'crown'
  | 'umbrella'
  | 'balloon'
  | 'party';

export type ThemeMode = 'auto' | 'day' | 'night';

export interface AvatarConfig {
  gender: 'guy' | 'girl';
  skin: string;
  hair: string;
  hairColor: string;
  face: string;
  beard: string;
  outfit: string;
  outfitColor: string;
  hat: string;
  extra: string;
}

export interface PetConfig {
  type: PetType;
  name?: string;
}

export interface FriendIslandSnapshot {
  id: string;
  name: string;
  warmth: number;
  xp: number;
  avatar?: Partial<AvatarConfig>;
  pet?: PetType;
}

export interface IslandStateSnapshot {
  xp: number;
  warmth: number; // 0..100
  /** Optional 0..1 override for the landing Day 1 -> Day 365 scrubber preview */
  dayProgress?: number | null;
  themeMode?: ThemeMode;
  year?: number;
  avatar: AvatarConfig;
  pet: PetConfig;
  litBuildings?: Partial<Record<BuildingId, boolean>>;
  goalCompleted?: boolean;
  hasBeachChest?: boolean;
  collectibles?: string[];
  friends?: FriendIslandSnapshot[];
  showFriendIslands?: boolean;
  hideIsland?: boolean;
  reducedMotion?: boolean;
}

export type IslandObjectKind =
  | 'building'
  | 'avatar'
  | 'pet'
  | 'chest'
  | 'friend';

export interface IslandHoverInfo {
  kind: IslandObjectKind;
  id: string;
  label: string;
  subtitle?: string;
  unlocked?: boolean;
  screenX: number;
  screenY: number;
}

export interface IslandClickEvent {
  kind: IslandObjectKind;
  id: string;
  label: string;
  unlocked?: boolean;
}

export interface BuildingDefinition {
  id: BuildingId;
  name: string;
  unlockLevel: number;
  unlockXp: number;
  needGrow: number;
  wallColor: string;
  wallSecondaryColor: string;
  roofColor: string;
  description: string;
  /** Local island coordinates [x, y, z] */
  position: [number, number, number];
  /** Rotation in radians around Y axis */
  rotationY: number;
}

export interface IslandSceneCallbacks {
  onHover?: (info: IslandHoverInfo | null) => void;
  onClick?: (event: IslandClickEvent) => void;
  onBuildingClick?: (id: BuildingId, unlocked: boolean) => void;
  onAvatarClick?: () => void;
  onPetClick?: () => void;
  onChestClick?: () => void;
  onFriendClick?: (friendId: string) => void;
  onReady?: () => void;
  onContextLost?: () => void;
}

export interface IslandSceneHandle {
  dispose: () => void;
  updateState: (snapshot: IslandStateSnapshot) => void;
  focusBuilding: (id: BuildingId | string | null) => void;
  triggerBurst: (
    target?: BuildingId | 'center' | 'avatar' | 'pet' | 'chest',
    count?: number
  ) => void;
  waveAvatar: (cheer?: boolean) => void;
  hopPet: () => void;
  zoomIn: () => void;
  zoomOut: () => void;
  previewDayProgress: (progress: number | null) => void;
  captureSnapshot: () => string | null;
}

export interface IslandCanvasProps {
  state: IslandStateSnapshot;
  className?: string;
  style?: CSSProperties;
  focusedBuilding?: BuildingId | string | null;
  forceFallback?: boolean;
  showBuiltInTooltip?: boolean;
  callbacks?: IslandSceneCallbacks;
  onBuildingClick?: (id: BuildingId, unlocked: boolean) => void;
  onAvatarClick?: () => void;
  onPetClick?: () => void;
  onChestClick?: () => void;
  onFriendClick?: (friendId: string) => void;
  onHoverChange?: (info: IslandHoverInfo | null) => void;
}

export const BUILDING_DEFS: Record<BuildingId, BuildingDefinition> = {
  home: {
    id: 'home',
    name: 'Your home',
    unlockLevel: 2,
    unlockXp: 150,
    needGrow: 0.05,
    wallColor: '#fff0da',
    wallSecondaryColor: '#ffd8c0',
    roofColor: '#e8604c',
    description: 'Cozy cottage & sleep log',
    position: [-5.6, 0.9, 4.1],
    rotationY: 0.45,
  },
  library: {
    id: 'library',
    name: 'The library',
    unlockLevel: 5,
    unlockXp: 2500,
    needGrow: 0.21,
    wallColor: '#fff3e0',
    wallSecondaryColor: '#ffe7cc',
    roofColor: '#5b83c9',
    description: 'Quiet shelves & book tracker',
    position: [0.3, 1.8, 3.6],
    rotationY: 0.05,
  },
  gym: {
    id: 'gym',
    name: 'The gym',
    unlockLevel: 5,
    unlockXp: 2500,
    needGrow: 0.21,
    wallColor: '#bfe3de',
    wallSecondaryColor: '#e2f3ee',
    roofColor: '#3f9a9a',
    description: 'Movement & weekly workouts',
    position: [-6.1, 1.55, -2.2],
    rotationY: 0.85,
  },
  cafe: {
    id: 'cafe',
    name: 'The café',
    unlockLevel: 7,
    unlockXp: 7500,
    needGrow: 0.37,
    wallColor: '#ffc9b5',
    wallSecondaryColor: '#ffe3cf',
    roofColor: '#e8604c',
    description: 'Warm drinks & people check-ins',
    position: [5.4, 0.9, 3.9],
    rotationY: -0.48,
  },
  sky: {
    id: 'sky',
    name: 'The observatory',
    unlockLevel: 8,
    unlockXp: 12000,
    needGrow: 0.48,
    wallColor: '#e4e2f8',
    wallSecondaryColor: '#fff3e0',
    roofColor: '#4c6cb8',
    description: '28-night star constellation log',
    position: [4.6, 2.55, -2.8],
    rotationY: -0.75,
  },
  money: {
    id: 'money',
    name: 'The greenhouse',
    unlockLevel: 9,
    unlockXp: 18000,
    needGrow: 0.6,
    wallColor: '#d8f0df',
    wallSecondaryColor: '#eaf8ef',
    roofColor: '#a8e4d0',
    description: 'Glass vault & savings jar',
    position: [6.4, 1.45, -0.1],
    rotationY: -1.1,
  },
  goal: {
    id: 'goal',
    name: 'The lighthouse',
    unlockLevel: 10,
    unlockXp: 26000,
    needGrow: 0.74,
    wallColor: '#fff6ee',
    wallSecondaryColor: '#e8604c',
    roofColor: '#e8604c',
    description: 'Summit beacon for your main 2027 goal',
    position: [0.0, 3.6, -2.9],
    rotationY: 0,
  },
};

export const BUILDING_LIST: BuildingDefinition[] = [
  BUILDING_DEFS.home,
  BUILDING_DEFS.library,
  BUILDING_DEFS.gym,
  BUILDING_DEFS.cafe,
  BUILDING_DEFS.sky,
  BUILDING_DEFS.money,
  BUILDING_DEFS.goal,
];

export const PET_TYPES: Exclude<PetType, 'none'>[] = [
  'dog',
  'cat',
  'bunny',
  'fox',
  'penguin',
];

export const COLLECTIBLE_IDS: CollectibleId[] = [
  'swan',
  'sailboat',
  'crown',
  'umbrella',
  'balloon',
  'party',
];

export const DEFAULT_AVATAR: AvatarConfig = {
  gender: 'guy',
  skin: '#f2c1a0',
  hair: 'short',
  hairColor: '#4b3224',
  face: 'smile',
  beard: 'none',
  outfit: 'hoodie',
  outfitColor: '#e8604c',
  hat: 'none',
  extra: 'none',
};

export const AVATAR_HAIR_STYLES = [
  'short',
  'part',
  'curly',
  'wavy',
  'bun',
  'bob',
  'long',
  'ponytail',
  'buzz',
  'spiky',
  'braids',
  'afro',
] as const;

export const AVATAR_OUTFITS = [
  'hoodie',
  'tshirt',
  'button',
  'jersey',
  'biker',
  'puffer',
  'sweater',
  'blazer',
  'overalls',
  'kimono',
  'parka',
  'turtleneck',
  'varsity',
  'cardigan',
  'tracksuit',
  'astronaut',
  'chef',
  'wizard',
  'explorer',
  'tuxedo',
  'robe',
] as const;

export const AVATAR_HATS = [
  'none',
  'beanie',
  'cap',
  'beret',
  'bucket',
  'sunhat',
  'cowboy',
  'grad',
  'crown',
  'party',
  'headband',
  'santa',
  'wizardhat',
  'helmet',
  'bandana',
  'tophat',
  'flower',
  'sailor',
] as const;

export const AVATAR_EXTRAS = [
  'none',
  'glasses',
  'sunglasses',
  'backpack',
  'scarf',
  'headphones',
  'watch',
  'book',
  'coffee',
  'camera',
  'guitar',
  'lantern',
  'wings',
] as const;

/**
 * Island progression growth curve from 0..45,000 XP -> 0..1.
 */
export function growFromXp(xp: number): number {
  if (!Number.isFinite(xp) || xp <= 0) return 0;
  return Math.min(1, Math.pow(xp / 45000, 0.55));
}

export function isBuildingUnlocked(id: BuildingId, xp: number): boolean {
  return xp >= BUILDING_DEFS[id].unlockXp;
}

/** Smooth spring helper for building pop-in scale */
export function springLerp(
  current: number,
  target: number,
  velocity: number,
  dt: number,
  stiffness = 140,
  damping = 14
): [number, number] {
  const force = (target - current) * stiffness;
  const nextVel = (velocity + force * dt) * Math.max(0, 1 - damping * dt);
  const nextVal = current + nextVel * dt;
  return [nextVal, nextVel];
}

export type FocusAnchorMap = Partial<Record<string, Vector3>>;
