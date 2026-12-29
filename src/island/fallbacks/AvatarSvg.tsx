import React from 'react';
import { AvatarConfig } from '../types';

export interface AvatarSvgProps {
  avatar: AvatarConfig;
  size?: number | string;
  className?: string;
  style?: React.CSSProperties;
  waving?: boolean;
  showBackground?: boolean;
}

export const AvatarSvg: React.FC<AvatarSvgProps> = ({
  avatar,
  size = 120,
  className,
  style,
  waving = false,
  showBackground = true,
}) => {
  const skin = avatar.skin || '#f2c1a0';
  const hair = avatar.hairColor || '#4b3224';
  const outfit =
    avatar.outfit === 'astronaut'
      ? '#f2f6fc'
      : avatar.outfit === 'chef'
        ? '#ffffff'
        : avatar.outfit === 'tuxedo'
          ? '#1e2333'
          : avatar.outfitColor || '#e8604c';

  const pantsColor =
    avatar.outfit === 'tuxedo'
      ? '#171b28'
      : avatar.outfit === 'overalls'
        ? '#3c6ca8'
        : '#33415c';

  const isGirl = avatar.gender === 'girl';

  return (
    <svg
      viewBox="0 0 120 140"
      width={size}
      height={size}
      className={className}
      style={style}
      role="img"
      aria-label="Avatar preview"
    >
      {showBackground && (
        <defs>
          <radialGradient id="avBg" cx="50%" cy="40%" r="60%">
            <stop offset="0%" stopColor="#354d7a" stopOpacity="0.35" />
            <stop offset="100%" stopColor="#121d33" stopOpacity="0.05" />
          </radialGradient>
        </defs>
      )}
      {showBackground && <circle cx="60" cy="70" r="56" fill="url(#avBg)" />}

      {/* Shadow */}
      <ellipse cx="60" cy="126" rx="22" ry="5" fill="#000000" opacity="0.22" />

      {/* Wings extra */}
      {avatar.extra === 'wings' && (
        <g fill="#fffdf9" opacity="0.92">
          <path d="M40 72 C22 58, 18 76, 36 86 Z" />
          <path d="M80 72 C98 58, 102 76, 84 86 Z" />
        </g>
      )}

      {/* Backpack extra */}
      {avatar.extra === 'backpack' && (
        <rect x="40" y="68" width="40" height="30" rx="8" fill="#5b83c9" />
      )}

      {/* Back Hair for long/wavy/bob/braids */}
      {(avatar.hair === 'long' ||
        avatar.hair === 'wavy' ||
        avatar.hair === 'bob' ||
        avatar.hair === 'braids') && (
        <rect
          x="36"
          y="30"
          width="48"
          height={avatar.hair === 'bob' ? 34 : 52}
          rx="18"
          fill={hair}
        />
      )}

      {/* Legs & Shoes */}
      <rect x="47" y="98" width="10" height="22" rx="4" fill={pantsColor} />
      <rect x="63" y="98" width="10" height="22" rx="4" fill={pantsColor} />
      <rect x="45" y="116" width="13" height="7" rx="3.5" fill="#2b2528" />
      <rect x="62" y="116" width="13" height="7" rx="3.5" fill="#2b2528" />

      {/* Left Arm */}
      <path
        d="M42 68 L31 92"
        stroke={avatar.outfit === 'tshirt' ? skin : outfit}
        strokeWidth="9"
        strokeLinecap="round"
      />
      <circle cx="31" cy="94" r="4.5" fill={skin} />

      {/* Right Arm (waving if waving=true) */}
      <path
        d={waving ? 'M78 68 L94 45' : 'M78 68 L89 92'}
        stroke={avatar.outfit === 'tshirt' ? skin : outfit}
        strokeWidth="9"
        strokeLinecap="round"
      />
      <circle cx={waving ? 95 : 89} cy={waving ? 43 : 94} r="4.5" fill={skin} />

      {/* Torso */}
      <rect
        x={isGirl ? 43 : 40}
        y="64"
        width={isGirl ? 34 : 40}
        height="38"
        rx="11"
        fill={outfit}
      />

      {/* Outfit Details */}
      {avatar.outfit === 'hoodie' && (
        <path
          d="M47 82 H73 V95 Q60 99 47 95 Z"
          fill="#000000"
          opacity="0.12"
        />
      )}
      {(avatar.outfit === 'jersey' || avatar.outfit === 'varsity') && (
        <rect x="41" y="76" width="38" height="7" fill="#ffffff" opacity="0.88" />
      )}
      {avatar.outfit === 'overalls' && (
        <g fill="#3c6ca8">
          <rect x="47" y="64" width="5" height="22" />
          <rect x="68" y="64" width="5" height="22" />
          <rect x="45" y="82" width="30" height="20" rx="4" />
        </g>
      )}
      {avatar.outfit === 'tuxedo' && (
        <g>
          <polygon points="55,64 65,64 60,82" fill="#ffffff" />
          <polygon points="54,67 60,70 54,73" fill="#e85342" />
          <polygon points="66,67 60,70 66,73" fill="#e85342" />
        </g>
      )}
      {avatar.outfit === 'puffer' && (
        <g stroke="#000000" strokeOpacity="0.14" strokeWidth="1.5">
          <line x1="42" y1="74" x2="78" y2="74" />
          <line x1="42" y1="84" x2="78" y2="84" />
        </g>
      )}

      {/* Scarf extra */}
      {avatar.extra === 'scarf' && (
        <g>
          <rect x="45" y="59" width="30" height="9" rx="4" fill="#ffd15c" />
          <rect x="62" y="64" width="8" height="17" rx="3" fill="#f2b838" />
        </g>
      )}

      {/* Head */}
      <circle cx="60" cy="43" r="21" fill={skin} />

      {/* Eyes */}
      <circle cx="53" cy="43" r="2.4" fill="#1e1924" />
      {avatar.face === 'wink' ? (
        <path
          d="M64 43 Q67 40 70 43"
          fill="none"
          stroke="#1e1924"
          strokeWidth="2"
          strokeLinecap="round"
        />
      ) : (
        <circle cx="67" cy="43" r="2.4" fill="#1e1924" />
      )}

      {/* Smile */}
      <path
        d="M55 50 Q60 55 65 50"
        fill="none"
        stroke="#a34e45"
        strokeWidth="2.1"
        strokeLinecap="round"
      />

      {/* Facial Hair */}
      {avatar.beard === 'mustache' && (
        <path
          d="M53 48 Q60 45 67 48"
          fill="none"
          stroke={hair}
          strokeWidth="3"
          strokeLinecap="round"
        />
      )}
      {(avatar.beard === 'full' || avatar.beard === 'goatee') && (
        <path
          d={
            avatar.beard === 'full'
              ? 'M42 46 Q60 69 78 46 Q74 63 60 65 Q46 63 42 46 Z'
              : 'M53 53 Q60 64 67 53 Q60 60 53 53 Z'
          }
          fill={hair}
        />
      )}

      {/* Hair top */}
      {(avatar.hat === 'none' ||
        avatar.hat === 'headband' ||
        avatar.hat === 'crown' ||
        avatar.hat === 'flower') && (
        <g fill={hair}>
          <path d="M38 41 C38 22, 82 22, 82 41 C75 31, 45 31, 38 41 Z" />
          {avatar.hair === 'curly' && (
            <g>
              <circle cx="44" cy="27" r="7" />
              <circle cx="55" cy="22" r="8" />
              <circle cx="67" cy="23" r="7.5" />
              <circle cx="76" cy="29" r="6.5" />
            </g>
          )}
          {avatar.hair === 'afro' && <circle cx="60" cy="30" r="24" opacity="0.92" />}
          {avatar.hair === 'bun' && <circle cx="60" cy="18" r="8.5" />}
          {avatar.hair === 'spiky' && (
            <polygon points="45,28 50,14 56,25 60,12 65,25 72,15 75,28" />
          )}
        </g>
      )}

      {/* Hats */}
      {avatar.hat === 'crown' && (
        <polygon
          points="45,24 48,11 55,18 60,9 65,18 72,11 75,24"
          fill="#ffd15c"
          stroke="#e59a1a"
          strokeWidth="1.5"
        />
      )}
      {avatar.hat === 'beanie' && (
        <g>
          <path d="M39 34 C39 17, 81 17, 81 34 Z" fill="#4f7ec9" />
          <rect x="38" y="29" width="44" height="7" rx="3.5" fill="#3a63a8" />
        </g>
      )}
      {avatar.hat === 'cap' && (
        <g>
          <path d="M39 34 C39 18, 81 18, 81 34 Z" fill="#e8604c" />
          <path d="M52 31 L88 33 L82 37 L48 35 Z" fill="#c94836" />
        </g>
      )}
      {avatar.hat === 'party' && (
        <g>
          <polygon points="48,26 60,5 72,26" fill="#ff7eb6" />
          <circle cx="60" cy="5" r="3.5" fill="#ffd15c" />
        </g>
      )}
      {avatar.hat === 'grad' && (
        <g>
          <polygon points="36,22 60,14 84,22 60,30" fill="#252b3b" />
          <rect x="47" y="24" width="26" height="7" fill="#1b202e" />
        </g>
      )}
      {avatar.hat === 'wizardhat' && (
        <g>
          <ellipse cx="60" cy="25" rx="26" ry="5" fill="#5a4bb5" />
          <polygon points="44,25 60,2 76,25" fill="#6b5bd1" />
        </g>
      )}
      {avatar.hat !== 'none' &&
        avatar.hat !== 'crown' &&
        avatar.hat !== 'beanie' &&
        avatar.hat !== 'cap' &&
        avatar.hat !== 'party' &&
        avatar.hat !== 'grad' &&
        avatar.hat !== 'wizardhat' && (
          <g>
            <path d="M38 34 C38 18, 82 18, 82 34 Z" fill="#5b83c9" />
            <ellipse cx="60" cy="33" rx="25" ry="4" fill="#4668a6" />
          </g>
        )}

      {/* Glasses / Sunglasses / Headphones */}
      {(avatar.extra === 'glasses' || avatar.extra === 'sunglasses') && (
        <g>
          <rect
            x="45"
            y="38"
            width="12"
            height="9"
            rx="3"
            fill={avatar.extra === 'sunglasses' ? '#1c2130' : 'none'}
            stroke="#c8d4e8"
            strokeWidth="2"
          />
          <rect
            x="63"
            y="38"
            width="12"
            height="9"
            rx="3"
            fill={avatar.extra === 'sunglasses' ? '#1c2130' : 'none'}
            stroke="#c8d4e8"
            strokeWidth="2"
          />
          <line x1="57" y1="42" x2="63" y2="42" stroke="#c8d4e8" strokeWidth="2" />
        </g>
      )}
      {avatar.extra === 'headphones' && (
        <g>
          <path
            d="M38 42 C38 18, 82 18, 82 42"
            fill="none"
            stroke="#ff7a64"
            strokeWidth="4"
          />
          <rect x="34" y="37" width="7" height="14" rx="3.5" fill="#282e3d" />
          <rect x="79" y="37" width="7" height="14" rx="3.5" fill="#282e3d" />
        </g>
      )}
      {avatar.extra === 'coffee' && (
        <g transform="translate(82, 85)">
          <rect x="0" y="0" width="10" height="12" rx="2" fill="#fff3e0" />
          <rect x="-1" y="-2" width="12" height="3" rx="1" fill="#8b5e3c" />
        </g>
      )}
    </svg>
  );
};
