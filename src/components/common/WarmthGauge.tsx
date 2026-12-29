import React from 'react';
import { Flame } from 'lucide-react';
import { getWarmthStatusLabel } from '../../utils/warmth';

export interface WarmthGaugeProps {
  warmth: number;
  onClick?: () => void;
}

export const WarmthGauge: React.FC<WarmthGaugeProps> = ({ warmth, onClick }) => {
  const clamped = Math.max(0, Math.min(100, Math.round(warmth)));
  const radius = 26;
  const circumference = 2 * Math.PI * radius;
  const offset = circumference * (1 - clamped / 100);

  const strokeColor =
    clamped >= 80
      ? '#ffd15c'
      : clamped >= 50
        ? '#ff8a5c'
        : clamped >= 25
          ? '#b9a2ff'
          : '#8ec5ff';

  const status = getWarmthStatusLabel(clamped);

  return (
    <button
      type="button"
      onClick={onClick}
      className="chip"
      title={`Today's Warmth: ${clamped}/100 — ${status}`}
      aria-label={`Today's warmth ${clamped} out of 100, ${status}`}
      style={{
        padding: '6px 14px 6px 8px',
        borderRadius: 999,
        gap: 10,
        textAlign: 'left',
      }}
    >
      <span id="meter" style={{ width: 56, height: 56, flexShrink: 0 }}>
        <svg width="56" height="56" viewBox="0 0 64 64" aria-hidden="true">
          <circle
            cx="32"
            cy="32"
            r={radius}
            fill="none"
            stroke="rgba(255,255,255,0.14)"
            strokeWidth="6"
          />
          <circle
            className="fill"
            cx="32"
            cy="32"
            r={radius}
            fill="none"
            stroke={strokeColor}
            strokeWidth="6"
            strokeLinecap="round"
            strokeDasharray={circumference}
            strokeDashoffset={offset}
            transform="rotate(-90 32 32)"
          />
        </svg>
        <span
          style={{
            position: 'absolute',
            inset: 0,
            display: 'grid',
            placeItems: 'center',
            fontFamily: 'var(--font-display)',
            fontWeight: 700,
            fontSize: 15,
            color: strokeColor,
          }}
        >
          {clamped}
        </span>
      </span>

      <span style={{ display: 'flex', flexDirection: 'column', lineHeight: 1.2 }}>
        <span
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: 4,
            fontSize: 11,
            textTransform: 'uppercase',
            letterSpacing: '0.06em',
            color: 'var(--mut)',
          }}
        >
          <Flame size={12} color={strokeColor} />
          Warmth
        </span>
        <span style={{ fontSize: 13, fontWeight: 700, color: 'var(--ink)' }}>
          {status}
        </span>
      </span>
    </button>
  );
};
