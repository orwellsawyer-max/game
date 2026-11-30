import React from 'react';
import { SectorDefinition } from '../engine/types';

interface TacticalMapPreviewProps {
  sector: SectorDefinition;
  compact?: boolean;
}

export const TacticalMapPreview: React.FC<TacticalMapPreviewProps> = ({
  sector,
  compact = false,
}) => {
  const w = sector.arenaWidth;
  const d = sector.arenaDepth;
  const pad = 4;
  const viewBox = `${-w / 2 - pad} ${-d / 2 - pad} ${w + pad * 2} ${d + pad * 2}`;

  return (
    <div
      className={`relative rounded-lg border-2 border-[#2B3750] bg-[#0D111A] overflow-hidden ${
        compact ? 'w-28 h-20 shrink-0' : 'w-full h-44'
      }`}
    >
      <svg
        viewBox={viewBox}
        className="w-full h-full"
        preserveAspectRatio="xMidYMid meet"
        aria-label={`${sector.name} map layout`}
      >
        <rect
          x={-w / 2}
          y={-d / 2}
          width={w}
          height={d}
          fill="#111723"
          stroke="#2E3C56"
          strokeWidth={0.7}
        />

        {sector.colliders.map((c) => {
          if (c.id.startsWith('wall_')) return null;
          const fill = c.walkableTop
            ? c.y + c.height >= 4
              ? '#364663'
              : '#27344A'
            : '#1C2536';
          const stroke = c.trimColor
            ? `#${c.trimColor.toString(16).padStart(6, '0')}`
            : '#3A4A66';

          return (
            <rect
              key={c.id}
              x={c.x - c.width / 2}
              y={c.z - c.depth / 2}
              width={c.width}
              height={c.depth}
              fill={fill}
              fillOpacity={0.9}
              stroke={stroke}
              strokeWidth={0.35}
            />
          );
        })}

        {sector.ramps.map((r) => {
          const rw = r.axis === 'z' ? r.width : r.length;
          const rd = r.axis === 'z' ? r.length : r.width;
          return (
            <rect
              key={r.id}
              x={r.x - rw / 2}
              y={r.z - rd / 2}
              width={rw}
              height={rd}
              fill="#465978"
              fillOpacity={0.7}
              stroke="#94A3B8"
              strokeWidth={0.3}
            />
          );
        })}

        {sector.jumpPads.map((jp) => (
          <circle
            key={jp.id}
            cx={jp.x}
            cy={jp.z}
            r={Math.max(1.3, jp.radius * 0.7)}
            fill={`#${jp.color.toString(16).padStart(6, '0')}`}
            fillOpacity={0.85}
          />
        ))}

        {!compact &&
          sector.enemySpawns.map((sp) => (
            <circle
              key={sp.id}
              cx={sp.x}
              cy={sp.z}
              r={sp.tier === 'boss' ? 1.5 : 0.9}
              fill={sp.tier === 'boss' ? '#FACC15' : '#FF3B5C'}
              fillOpacity={0.85}
            />
          ))}

        <circle
          cx={sector.playerSpawn.x}
          cy={sector.playerSpawn.z}
          r={1.7}
          fill="#FFFFFF"
          stroke={sector.accentColorHex}
          strokeWidth={0.7}
        />
      </svg>
    </div>
  );
};
