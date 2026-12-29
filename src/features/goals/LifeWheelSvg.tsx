import React from 'react';
import { LIFE_CATEGORIES, type LifeCategory, type LifeWheelScores } from '../../types/island';

export const CATEGORY_ACCENTS: Record<LifeCategory, string> = {
  Home: '#ff8a5c',
  Body: '#4fc1b2',
  Mind: '#b9a2ff',
  Money: '#ffd15c',
  School: '#8ec5ff',
  People: '#ff7eb6',
  Work: '#5b83c9',
  Fun: '#5be0a5',
};

export interface LifeWheelSvgProps {
  scores: LifeWheelScores;
  onSelectScore: (category: LifeCategory, score: number) => void;
  size?: number;
}

function polarToCartesian(cx: number, cy: number, r: number, angleDeg: number) {
  const rad = ((angleDeg - 90) * Math.PI) / 180;
  return {
    x: cx + r * Math.cos(rad),
    y: cy + r * Math.sin(rad),
  };
}

function describeWedge(
  cx: number,
  cy: number,
  innerR: number,
  outerR: number,
  startAngle: number,
  endAngle: number
): string {
  const p1 = polarToCartesian(cx, cy, outerR, endAngle);
  const p2 = polarToCartesian(cx, cy, outerR, startAngle);
  const p3 = polarToCartesian(cx, cy, innerR, startAngle);
  const p4 = polarToCartesian(cx, cy, innerR, endAngle);
  const largeArc = endAngle - startAngle <= 180 ? '0' : '1';
  return [
    'M', p1.x, p1.y,
    'A', outerR, outerR, 0, largeArc, 0, p2.x, p2.y,
    'L', p3.x, p3.y,
    'A', innerR, innerR, 0, largeArc, 1, p4.x, p4.y,
    'Z',
  ].join(' ');
}

export const LifeWheelSvg: React.FC<LifeWheelSvgProps> = ({
  scores,
  onSelectScore,
  size = 290,
}) => {
  const cx = 160;
  const cy = 160;
  const innerR = 32;
  const maxR = 122;
  const sliceCount = LIFE_CATEGORIES.length; // 8
  const sliceDeg = 360 / sliceCount; // 45

  const values = LIFE_CATEGORIES.map((c) => scores[c] ?? 0);
  const average = values.reduce((a, b) => a + b, 0) / sliceCount;

  const handleSvgClick = (e: React.MouseEvent<SVGSVGElement>) => {
    const svg = e.currentTarget;
    const rect = svg.getBoundingClientRect();
    const scaleX = 320 / rect.width;
    const scaleY = 320 / rect.height;
    const x = (e.clientX - rect.left) * scaleX - cx;
    const y = (e.clientY - rect.top) * scaleY - cy;
    const dist = Math.sqrt(x * x + y * y);
    if (dist < innerR - 4 || dist > maxR + 18) return;

    let deg = (Math.atan2(y, x) * 180) / Math.PI + 90;
    if (deg < 0) deg += 360;
    const sliceIndex = Math.floor(deg / sliceDeg) % sliceCount;
    const category = LIFE_CATEGORIES[sliceIndex];
    const ratio = Math.max(0, Math.min(1, (dist - innerR) / (maxR - innerR)));
    const score = Math.max(1, Math.min(10, Math.ceil(ratio * 10)));
    onSelectScore(category, score);
  };

  return (
    <svg
      viewBox="0 0 320 320"
      width={size}
      height={size}
      onClick={handleSvgClick}
      role="img"
      aria-label={`Life wheel average ${average.toFixed(1)} out of 10`}
      style={{ cursor: 'pointer', maxWidth: '100%', height: 'auto', display: 'block', margin: '0 auto' }}
    >
      {/* Concentric 1..10 guide rings */}
      {Array.from({ length: 10 }, (_, idx) => {
        const ringScore = idx + 1;
        const r = innerR + ((maxR - innerR) * ringScore) / 10;
        return (
          <circle
            key={ringScore}
            cx={cx}
            cy={cy}
            r={r}
            fill="none"
            stroke="var(--ink)"
            strokeOpacity={ringScore % 5 === 0 ? 0.2 : 0.08}
            strokeWidth={ringScore % 5 === 0 ? 1.2 : 0.8}
          />
        );
      })}

      {/* 8 Slices */}
      {LIFE_CATEGORIES.map((category, idx) => {
        const startAngle = idx * sliceDeg + 1.2;
        const endAngle = (idx + 1) * sliceDeg - 1.2;
        const midAngle = (idx + 0.5) * sliceDeg;
        const score = Math.max(0, Math.min(10, scores[category] ?? 0));
        const fillR = innerR + ((maxR - innerR) * score) / 10;
        const col = CATEGORY_ACCENTS[category];
        const labelPos = polarToCartesian(cx, cy, maxR + 18, midAngle);

        return (
          <g key={category}>
            {/* Background wedge */}
            <path
              d={describeWedge(cx, cy, innerR, maxR, startAngle, endAngle)}
              fill={col}
              fillOpacity={0.1}
              stroke="var(--line)"
              strokeWidth="1"
            />
            {/* Filled score wedge */}
            {score > 0 && (
              <path
                d={describeWedge(cx, cy, innerR, fillR, startAngle, endAngle)}
                fill={col}
                fillOpacity={0.76}
                stroke={col}
                strokeWidth="1.5"
                style={{ transition: 'd 220ms ease' }}
              />
            )}
            {/* Divider line */}
            <text
              x={labelPos.x}
              y={labelPos.y + 4}
              textAnchor="middle"
              fontSize="11"
              fontWeight="600"
              fill="var(--ink)"
            >
              {category}
            </text>
          </g>
        );
      })}

      {/* Center Average Badge */}
      <circle cx={cx} cy={cy} r={innerR - 2} fill="var(--card)" stroke="var(--line)" strokeWidth="2" />
      <text
        x={cx}
        y={cy + 2}
        textAnchor="middle"
        fontSize="17"
        fontWeight="700"
        fill="var(--gold)"
      >
        {average.toFixed(1)}
      </text>
      <text x={cx} y={cy + 15} textAnchor="middle" fontSize="9" fill="var(--mut)">
        avg / 10
      </text>
    </svg>
  );
};
