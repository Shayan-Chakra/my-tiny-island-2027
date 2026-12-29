import React, { useState } from 'react';
import {
  BUILDING_DEFS,
  BUILDING_LIST,
  BuildingId,
  IslandClickEvent,
  IslandHoverInfo,
  IslandSceneCallbacks,
  IslandStateSnapshot,
  growFromXp,
  isBuildingUnlocked,
} from '../types';
import { AvatarSvg } from './AvatarSvg';
import { PetSvg } from './PetSvg';
import { RewardSvg } from './RewardSvg';

export interface StaticIslandFallbackProps {
  state: IslandStateSnapshot;
  className?: string;
  style?: React.CSSProperties;
  callbacks?: IslandSceneCallbacks;
  onBuildingClick?: (id: BuildingId, unlocked: boolean) => void;
  onAvatarClick?: () => void;
  onPetClick?: () => void;
  onChestClick?: () => void;
  onFriendClick?: (friendId: string) => void;
  onHoverChange?: (info: IslandHoverInfo | null) => void;
}

const BUILDING_SVG_COORDS: Record<BuildingId, { x: number; y: number }> = {
  home: { x: 165, y: 270 },
  library: { x: 295, y: 235 },
  gym: { x: 175, y: 195 },
  cafe: { x: 430, y: 268 },
  sky: { x: 410, y: 165 },
  money: { x: 455, y: 215 },
  goal: { x: 300, y: 122 },
};

export const StaticIslandFallback: React.FC<StaticIslandFallbackProps> = ({
  state,
  className,
  style,
  callbacks,
  onBuildingClick,
  onAvatarClick,
  onPetClick,
  onChestClick,
  onFriendClick,
  onHoverChange,
}) => {
  const [hoveredLabel, setHoveredLabel] = useState<string | null>(null);

  const preview = state.dayProgress ?? null;
  const effectiveXp =
    preview !== null ? Math.round(Math.pow(Math.max(0, Math.min(1, preview)), 1.35) * 45000) : state.xp;
  const effectiveWarmth =
    preview !== null ? Math.round(4 + Math.max(0, Math.min(1, preview)) * 96) : state.warmth;
  const g = growFromXp(effectiveXp);
  const wNorm = Math.max(0, Math.min(1, effectiveWarmth / 100));
  const isWarm =
    state.themeMode === 'day'
      ? true
      : state.themeMode === 'night'
        ? false
        : wNorm >= 0.48;

  const skyTop = isWarm ? '#62a5ec' : wNorm > 0.25 ? '#282158' : '#091122';
  const skyBot = isWarm ? '#ffe2c4' : wNorm > 0.25 ? '#eb9b84' : '#203152';
  const grassCol = wNorm < 0.35 ? '#c7d8ee' : '#7ac76c';
  const grassTop = wNorm < 0.35 ? '#dce8f8' : '#8fd67c';

  const emitHover = (
    kind: IslandHoverInfo['kind'],
    id: string,
    label: string,
    unlocked: boolean,
    e: React.MouseEvent
  ) => {
    setHoveredLabel(label);
    const info: IslandHoverInfo = {
      kind,
      id,
      label,
      unlocked,
      screenX: e.clientX,
      screenY: e.clientY,
    };
    callbacks?.onHover?.(info);
    onHoverChange?.(info);
  };

  const clearHover = () => {
    setHoveredLabel(null);
    callbacks?.onHover?.(null);
    onHoverChange?.(null);
  };

  const fireClick = (evt: IslandClickEvent) => {
    callbacks?.onClick?.(evt);
  };

  return (
    <div
      className={className}
      style={{
        position: 'relative',
        width: '100%',
        height: '100%',
        overflow: 'hidden',
        background: `linear-gradient(180deg, ${skyTop} 0%, ${skyBot} 70%, #194f78 100%)`,
        userSelect: 'none',
        ...style,
      }}
    >
      <svg
        viewBox="0 0 600 380"
        preserveAspectRatio="xMidYMid slice"
        style={{ width: '100%', height: '100%', display: 'block' }}
      >
        <defs>
          <linearGradient id="staticSky" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={skyTop} />
            <stop offset="100%" stopColor={skyBot} />
          </linearGradient>
          <linearGradient id="staticSea" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={isWarm ? '#2f9dc4' : '#143252'} />
            <stop offset="100%" stopColor={isWarm ? '#1b648f' : '#0b1c33'} />
          </linearGradient>
        </defs>

        {/* Sky & Stars/Moon/Sun */}
        <rect width="600" height="255" fill="url(#staticSky)" />
        {!isWarm && (
          <g fill="#eef6ff" opacity="0.8">
            <circle cx="85" cy="48" r="1.6" />
            <circle cx="145" cy="30" r="1.2" />
            <circle cx="235" cy="54" r="1.4" />
            <circle cx="385" cy="36" r="1.8" />
            <circle cx="485" cy="58" r="1.3" />
            <circle cx="535" cy="34" r="1.5" />
            <circle cx="110" cy="64" r="14" fill="#fff4d4" opacity="0.9" />
          </g>
        )}
        {isWarm && <circle cx="490" cy="62" r="22" fill="#ffe08a" opacity="0.92" />}

        {/* Clouds */}
        <g fill="#ffffff" opacity={isWarm ? 0.85 : 0.32}>
          <ellipse cx="165" cy="72" rx="34" ry="12" />
          <ellipse cx="185" cy="65" rx="24" ry="11" />
          <ellipse cx="420" cy="84" rx="30" ry="10" />
        </g>

        {/* Ocean */}
        <rect y="245" width="600" height="135" fill="url(#staticSea)" />

        {/* Coastal Turquoise Halo */}
        <ellipse
          cx="300"
          cy="292"
          rx="235"
          ry="62"
          fill={isWarm ? '#46d3d6' : '#2a769c'}
          opacity="0.45"
        />

        {/* Sandy Beach Rim */}
        <ellipse cx="300" cy="285" rx="205" ry="52" fill="#f0d69b" />
        {/* Base Grass/Snow Plateau */}
        <ellipse cx="300" cy="272" rx="182" ry="44" fill={grassCol} />

        {/* Tier 1 Raised Hill */}
        {g > 0.08 && (
          <g>
            <path d="M180 250 L180 222 Q300 202 420 222 L420 250 Z" fill="#8e7c6d" />
            <ellipse cx="300" cy="222" rx="122" ry="28" fill={grassTop} />
          </g>
        )}

        {/* Tier 2 Summit Peak */}
        {g > 0.36 && (
          <g>
            <path d="M235 208 L235 168 Q300 154 365 168 L365 208 Z" fill="#8e7c6d" />
            <ellipse cx="300" cy="168" rx="68" ry="18" fill={grassTop} />
          </g>
        )}

        {/* Wooden Dock */}
        <rect x="445" y="294" width="52" height="10" rx="2" fill="#9c6b45" />

        {/* Day 1 Starting Camp */}
        {(g < 0.18 || wNorm < 0.28) && (
          <g transform="translate(245, 255)">
            <polygon points="0,24 18,0 36,24" fill="#f7f5f2" />
            <polygon points="12,24 18,9 24,24" fill="#ffbe55" />
            <polygon points="48,24 54,10 60,24" fill="#ff7b3b" />
          </g>
        )}

        {/* Windmill (Lv 9) */}
        {g >= 0.58 && (
          <g transform="translate(215, 165)">
            <polygon points="0,40 8,10 18,10 26,40" fill="#fff6ea" />
            <polygon points="6,10 13,0 20,10" fill="#e8604c" />
            <line x1="-2" y1="15" x2="28" y2="15" stroke="#7d5336" strokeWidth="3" />
            <line x1="13" y1="0" x2="13" y2="30" stroke="#7d5336" strokeWidth="3" />
          </g>
        )}

        {/* Ferris Wheel (Lv 11) */}
        {g >= 0.8 && (
          <g transform="translate(492, 188)">
            <circle cx="0" cy="0" r="24" fill="none" stroke="#ffd15c" strokeWidth="2.5" />
            <line x1="-14" y1="30" x2="0" y2="0" stroke="#dce4f2" strokeWidth="2.5" />
            <line x1="14" y1="30" x2="0" y2="0" stroke="#dce4f2" strokeWidth="2.5" />
            <circle cx="0" cy="-24" r="3.5" fill="#ff7a8a" />
            <circle cx="24" cy="0" r="3.5" fill="#6ed3cf" />
            <circle cx="0" cy="24" r="3.5" fill="#9bb8ff" />
            <circle cx="-24" cy="0" r="3.5" fill="#ffd15c" />
          </g>
        )}

        {/* 7 Interactive Buildings */}
        {BUILDING_LIST.map((def) => {
          const unlocked = isBuildingUnlocked(def.id, effectiveXp) || g >= def.needGrow;
          if (!unlocked) return null;
          const pt = BUILDING_SVG_COORDS[def.id];
          const isLit = state.litBuildings?.[def.id] || wNorm > 0.6;
          return (
            <g
              key={def.id}
              transform={`translate(${pt.x}, ${pt.y})`}
              style={{ cursor: 'pointer' }}
              onMouseEnter={(e) => emitHover('building', def.id, def.name, true, e)}
              onMouseLeave={clearHover}
              onClick={() => {
                fireClick({ kind: 'building', id: def.id, label: def.name, unlocked: true });
                callbacks?.onBuildingClick?.(def.id, true);
                onBuildingClick?.(def.id, true);
              }}
            >
              {def.id === 'goal' ? (
                <g>
                  <polygon points="-11,16 -7,-32 7,-32 11,16" fill="#fff6ee" />
                  <rect x="-8" y="-12" width="16" height="9" fill="#e8604c" />
                  <circle cx="0" cy="-35" r="5" fill="#ffd66b" />
                  {state.goalCompleted && (
                    <polygon points="0,-35 -85,-55 -85,-18" fill="#fff1a8" opacity="0.28" />
                  )}
                </g>
              ) : def.id === 'sky' ? (
                <g>
                  <rect x="-15" y="-16" width="30" height="24" rx="3" fill={def.wallColor} />
                  <path d="M-15,-16 A15,15 0 0 1 15,-16 Z" fill="#4c6cb8" />
                  <rect x="4" y="-28" width="14" height="5" rx="2" fill="#f5c451" transform="rotate(-25 4 -28)" />
                </g>
              ) : def.id === 'money' ? (
                <g>
                  <rect x="-18" y="-4" width="36" height="12" fill={def.wallColor} />
                  <path d="M-18,-4 A18,14 0 0 1 18,-4 Z" fill="#bfefff" opacity="0.72" />
                </g>
              ) : (
                <g>
                  <rect x="-17" y="-12" width="34" height="24" rx="2" fill={def.wallColor} />
                  <polygon points="-20,-12 0,-26 20,-12" fill={def.roofColor} />
                  <rect
                    x="-7"
                    y="-4"
                    width="14"
                    height="9"
                    rx="1"
                    fill={isLit ? '#ffd66b' : '#ffe8b8'}
                  />
                </g>
              )}
              <title>{BUILDING_DEFS[def.id].name}</title>
            </g>
          );
        })}

        {/* 2027 Digits on Front Edge */}
        <g transform="translate(300, 326)">
          <rect x="-34" y="-12" width="68" height="20" rx="5" fill="#fbf9f5" opacity="0.95" />
          <text
            x="0"
            y="3"
            textAnchor="middle"
            fontSize="13"
            fontWeight="800"
            fill="#2c354b"
            fontFamily="sans-serif"
          >
            {state.year ?? 2027}
          </text>
        </g>

        {/* Sailboat & Beach Chest */}
        {g >= 0.36 && (
          <g transform="translate(505, 290) scale(0.55)">
            <RewardSvg rewardId="sailboat" size={64} />
          </g>
        )}
        {state.hasBeachChest && (
          <g
            transform="translate(375, 292) scale(0.45)"
            style={{ cursor: 'pointer' }}
            onClick={() => {
              fireClick({ kind: 'chest', id: 'chest', label: 'Gift chest', unlocked: true });
              callbacks?.onChestClick?.();
              onChestClick?.();
            }}
          >
            <RewardSvg rewardId="chest" size={64} />
          </g>
        )}

        {/* Friend Islands */}
        {!state.hideIsland &&
          (state.showFriendIslands ?? true) &&
          (state.friends ?? []).slice(0, 4).map((f, idx) => {
            const fx = idx % 2 === 0 ? 58 + idx * 14 : 520 - idx * 10;
            const fy = 262 + (idx > 1 ? 35 : 0);
            return (
              <g
                key={f.id}
                transform={`translate(${fx}, ${fy})`}
                style={{ cursor: 'pointer' }}
                onMouseEnter={(e) => emitHover('friend', f.id, `${f.name}'s island`, true, e)}
                onMouseLeave={clearHover}
                onClick={() => {
                  fireClick({ kind: 'friend', id: f.id, label: `${f.name}'s island`, unlocked: true });
                  callbacks?.onFriendClick?.(f.id);
                  onFriendClick?.(f.id);
                }}
              >
                <ellipse cx="0" cy="6" rx="22" ry="8" fill="#f0d69b" />
                <ellipse cx="0" cy="2" rx="16" ry="6" fill="#7ac76c" />
                <rect x="-5" y="-8" width="10" height="9" fill="#fff0da" />
                <polygon points="-7,-8 0,-15 7,-8" fill="#e8604c" />
                <circle cx="8" cy="-4" r="3" fill={f.warmth >= 50 ? '#ffd15c' : '#9fb0c8'} />
              </g>
            );
          })}

        {/* Interactive Avatar & Pet */}
        <g
          transform="translate(262, 248) scale(0.32)"
          style={{ cursor: 'pointer' }}
          onMouseEnter={(e) => emitHover('avatar', 'avatar', 'You', true, e)}
          onMouseLeave={clearHover}
          onClick={() => {
            fireClick({ kind: 'avatar', id: 'avatar', label: 'You', unlocked: true });
            callbacks?.onAvatarClick?.();
            onAvatarClick?.();
          }}
        >
          <AvatarSvg avatar={state.avatar} size={120} showBackground={false} />
        </g>

        {state.pet.type !== 'none' && (
          <g
            transform="translate(296, 260) scale(0.34)"
            style={{ cursor: 'pointer' }}
            onMouseEnter={(e) =>
              emitHover('pet', state.pet.type, state.pet.name || state.pet.type, true, e)
            }
            onMouseLeave={clearHover}
            onClick={() => {
              fireClick({
                kind: 'pet',
                id: state.pet.type,
                label: state.pet.name || state.pet.type,
                unlocked: true,
              });
              callbacks?.onPetClick?.();
              onPetClick?.();
            }}
          >
            <PetSvg
              petType={state.pet.type}
              name={state.pet.name}
              warmth={effectiveWarmth}
              size={96}
            />
          </g>
        )}
      </svg>

      {/* Non-overlapping discrete bottom-center 2D mode badge */}
      <div
        style={{
          position: 'absolute',
          left: '50%',
          bottom: 16,
          transform: 'translateX(-50%)',
          padding: '4px 10px',
          borderRadius: 999,
          fontSize: 11,
          fontWeight: 500,
          whiteSpace: 'nowrap',
          background: 'rgba(11, 18, 32, 0.72)',
          color: '#eef3fb',
          backdropFilter: 'blur(6px)',
          pointerEvents: 'none',
          zIndex: 5,
        }}
      >
        {hoveredLabel ? hoveredLabel : '2D view (WebGL off)'}
      </div>
    </div>
  );
};
