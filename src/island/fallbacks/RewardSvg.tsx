import React from 'react';

export interface RewardSvgProps {
  rewardId: string;
  size?: number | string;
  locked?: boolean;
  className?: string;
  style?: React.CSSProperties;
}

export const RewardSvg: React.FC<RewardSvgProps> = ({
  rewardId,
  size = 64,
  locked = false,
  className,
  style,
}) => {
  const opacity = locked ? 0.42 : 1;

  const renderGraphic = () => {
    switch (rewardId) {
      case 'swan':
        return (
          <g>
            <ellipse cx="32" cy="42" rx="18" ry="9" fill="#ff74a4" />
            <ellipse cx="32" cy="40" rx="10" ry="4.5" fill="#ffd1e1" />
            <path
              d="M42 38 Q48 20 41 16 Q36 16 38 22"
              fill="none"
              stroke="#ff74a4"
              strokeWidth="6"
              strokeLinecap="round"
            />
            <polygon points="36,19 31,21 36,23" fill="#231f2a" />
          </g>
        );
      case 'sailboat':
        return (
          <g>
            <polygon points="14,44 50,44 44,52 20,52" fill="#b87447" />
            <line x1="32" y1="12" x2="32" y2="44" stroke="#e8dfd1" strokeWidth="2.5" />
            <polygon points="33,13 33,40 49,38" fill="#ffffff" />
            <polygon points="31,18 31,40 19,39" fill="#ffd15c" />
          </g>
        );
      case 'crown':
        return (
          <g>
            <polygon
              points="14,44 17,22 26,33 32,17 38,33 47,22 50,44"
              fill="#ffd15c"
              stroke="#d98b18"
              strokeWidth="2"
              strokeLinejoin="round"
            />
            <circle cx="32" cy="36" r="3" fill="#e8604c" />
            <circle cx="22" cy="38" r="2.2" fill="#5b83c9" />
            <circle cx="42" cy="38" r="2.2" fill="#4aa6a6" />
          </g>
        );
      case 'umbrella':
        return (
          <g>
            <rect x="14" y="47" width="36" height="6" rx="2" fill="#ff85a1" />
            <line x1="32" y1="20" x2="32" y2="48" stroke="#f0e8da" strokeWidth="2.8" />
            <path d="M12 29 Q32 10 52 29 Z" fill="#ffd15c" />
            <path d="M22 29 Q32 14 42 29 Z" fill="#ff8a5c" />
          </g>
        );
      case 'balloon':
        return (
          <g>
            <ellipse cx="32" cy="26" rx="15" ry="18" fill="#ff7a64" />
            <path d="M24 11 Q32 26 24 41" fill="none" stroke="#ffd15c" strokeWidth="4" />
            <path d="M40 11 Q32 26 40 41" fill="none" stroke="#ffd15c" strokeWidth="4" />
            <line x1="26" y1="43" x2="28" y2="50" stroke="#a68a73" strokeWidth="1.5" />
            <line x1="38" y1="43" x2="36" y2="50" stroke="#a68a73" strokeWidth="1.5" />
            <rect x="26" y="50" width="12" height="7" rx="2" fill="#9c6b45" />
          </g>
        );
      case 'party':
        return (
          <g>
            <polygon points="18,48 32,14 46,48" fill="#a882ff" />
            <line x1="23" y1="36" x2="41" y2="36" stroke="#ffd15c" strokeWidth="3.5" />
            <circle cx="32" cy="13" r="4.5" fill="#ff85a1" />
          </g>
        );
      case 'chest':
        return (
          <g>
            <rect x="14" y="24" width="36" height="24" rx="4" fill="#9c5d36" />
            <rect x="14" y="31" width="36" height="5" fill="#ffd15c" />
            <rect x="28" y="29" width="8" height="10" rx="2" fill="#ffe89c" />
          </g>
        );
      default:
        // Generic sparkling star/trophy reward fallback
        return (
          <g>
            <polygon
              points="32,12 38,25 52,27 42,37 44,51 32,44 20,51 22,37 12,27 26,25"
              fill="#ffd15c"
              stroke="#e59a1a"
              strokeWidth="2"
              strokeLinejoin="round"
            />
          </g>
        );
    }
  };

  return (
    <svg
      viewBox="0 0 64 64"
      width={size}
      height={size}
      className={className}
      style={{ opacity, ...style }}
      role="img"
      aria-label={`Reward: ${rewardId}`}
    >
      <circle cx="32" cy="32" r="29" fill="#ffffff" fillOpacity="0.08" />
      {renderGraphic()}
    </svg>
  );
};
