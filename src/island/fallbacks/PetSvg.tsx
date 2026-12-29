import React from 'react';
import { PetType } from '../types';

export interface PetSvgProps {
  petType: PetType;
  name?: string;
  warmth?: number;
  size?: number | string;
  className?: string;
  style?: React.CSSProperties;
}

export const PetSvg: React.FC<PetSvgProps> = ({
  petType,
  name,
  warmth = 60,
  size = 88,
  className,
  style,
}) => {
  const curled = warmth < 50;

  if (petType === 'none') {
    return (
      <svg
        viewBox="0 0 96 96"
        width={size}
        height={size}
        className={className}
        style={style}
        role="img"
        aria-label="No companion pet"
      >
        <circle
          cx="48"
          cy="48"
          r="36"
          fill="none"
          stroke="currentColor"
          strokeOpacity="0.25"
          strokeWidth="2.5"
          strokeDasharray="6 5"
        />
        <path
          d="M36 48 H60"
          stroke="currentColor"
          strokeOpacity="0.4"
          strokeWidth="3"
          strokeLinecap="round"
        />
      </svg>
    );
  }

  const palette: Record<
    Exclude<PetType, 'none'>,
    { body: string; accent: string; nose: string }
  > = {
    dog: { body: '#e0a96d', accent: '#fff4e4', nose: '#2d2320' },
    cat: { body: '#f2b880', accent: '#fff7ee', nose: '#ff8da1' },
    bunny: { body: '#f7f4f0', accent: '#ffc2d1', nose: '#ff85a1' },
    fox: { body: '#e86f38', accent: '#fff5ea', nose: '#241c1a' },
    penguin: { body: '#2f3d56', accent: '#ffffff', nose: '#ffb742' },
  };

  const c = palette[petType];

  return (
    <svg
      viewBox="0 0 96 96"
      width={size}
      height={size}
      className={className}
      style={style}
      role="img"
      aria-label={name ? `${name} (${petType})` : petType}
    >
      <ellipse cx="48" cy="81" rx="25" ry="5.5" fill="#000000" opacity="0.2" />

      {petType === 'penguin' ? (
        <g transform={curled ? 'translate(0, 6)' : ''}>
          <ellipse cx="48" cy="54" rx="20" ry="24" fill={c.body} />
          <ellipse cx="48" cy="58" rx="13" ry="18" fill={c.accent} />
          <circle cx="48" cy="34" r="15" fill={c.body} />
          <circle cx="42" cy="33" r="2.2" fill="#181c26" />
          <circle cx="54" cy="33" r="2.2" fill="#181c26" />
          <polygon points="44,37 52,37 48,43" fill={c.nose} />
          <ellipse cx="40" cy="77" rx="6" ry="3" fill={c.nose} />
          <ellipse cx="56" cy="77" rx="6" ry="3" fill={c.nose} />
        </g>
      ) : (
        <g transform={curled ? 'translate(0, 6) scale(1, 0.92)' : ''}>
          {/* Tail */}
          <path
            d={
              petType === 'bunny'
                ? 'M22 60 A6 6 0 1 1 21 60 Z'
                : 'M24 58 Q11 45 19 36 Q26 42 29 56 Z'
            }
            fill={petType === 'fox' ? c.accent : c.body}
          />
          {/* Body */}
          <ellipse cx="47" cy="60" rx="22" ry="16" fill={c.body} />
          <ellipse cx="58" cy="61" rx="10" ry="11" fill={c.accent} />

          {/* Legs */}
          {!curled && (
            <g fill={c.body}>
              <rect x="33" y="68" width="7" height="12" rx="3.5" />
              <rect x="55" y="68" width="7" height="12" rx="3.5" />
            </g>
          )}

          {/* Ears */}
          {petType === 'bunny' ? (
            <g>
              <ellipse cx="50" cy="18" rx="4.8" ry="13" fill={c.body} />
              <ellipse cx="50" cy="19" rx="2.5" ry="9" fill={c.accent} />
              <ellipse cx="62" cy="18" rx="4.8" ry="13" fill={c.body} />
              <ellipse cx="62" cy="19" rx="2.5" ry="9" fill={c.accent} />
            </g>
          ) : petType === 'dog' ? (
            <g fill="#a86b3a">
              <ellipse cx="41" cy="39" rx="5" ry="11" transform="rotate(14 41 39)" />
              <ellipse cx="69" cy="39" rx="5" ry="11" transform="rotate(-14 69 39)" />
            </g>
          ) : (
            <g>
              <polygon points="42,35 46,19 54,30" fill={c.body} />
              <polygon points="58,30 66,19 70,35" fill={c.body} />
              <polygon points="44,33 47,23 52,30" fill={c.accent} opacity="0.7" />
              <polygon points="60,30 65,23 68,33" fill={c.accent} opacity="0.7" />
            </g>
          )}

          {/* Head */}
          <circle cx="56" cy="40" r="15" fill={c.body} />
          <ellipse cx="59" cy="45" rx="8.5" ry="6" fill={c.accent} />
          {curled ? (
            <g stroke="#1f1a24" strokeWidth="1.8" fill="none" strokeLinecap="round">
              <path d="M49 38 Q52 40 54 38" />
              <path d="M60 38 Q63 40 65 38" />
            </g>
          ) : (
            <g fill="#1f1a24">
              <circle cx="51" cy="38" r="2.2" />
              <circle cx="62" cy="38" r="2.2" />
            </g>
          )}
          <circle cx="59" cy="44" r="2.4" fill={c.nose} />
        </g>
      )}
    </svg>
  );
};
