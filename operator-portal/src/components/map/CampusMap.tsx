import { CAMPUS_SHAPES, MAP_HEIGHT, MAP_WIDTH, project } from '@ehub/ui-common';
import type { ReactNode } from 'react';

export interface MapMarker {
  id: string;
  latitude: number;
  longitude: number;
  label: string;
  color: string;
  value?: string;
  pulse?: boolean;
  selected?: boolean;
}

/** Bản đồ sơ đồ khu đô thị ĐHQG (SVG) – dùng cho màn hình What-if và chi tiết Hub. */
export function CampusMap({ markers, onSelect, height = 420, overlay }: { markers: MapMarker[]; onSelect?: (id: string) => void; height?: number; overlay?: ReactNode }) {
  const fill = { road: 'var(--map-road)', water: 'var(--map-water)', block: 'var(--map-block)', green: 'var(--map-land)' } as const;
  return (
    <div style={{ position: 'relative', height, borderRadius: 14, overflow: 'hidden', border: '1px solid var(--border)', background: 'var(--map-land)' }}>
      <svg viewBox={`0 0 ${MAP_WIDTH} ${MAP_HEIGHT}`} preserveAspectRatio="xMidYMid meet" width="100%" height="100%" style={{ display: 'block' }}>
        {CAMPUS_SHAPES.map((s, i) => (
          <g key={i}>
            <rect x={s.x} y={s.y} width={s.w} height={s.h} rx={s.r ?? 0} fill={fill[s.kind]} />
            {s.label && s.kind !== 'road' && (
              <text x={s.x + s.w / 2} y={s.y + s.h / 2 + 5} textAnchor="middle" fontSize="20" fill="var(--text-subtle)" opacity={0.75}>
                {s.label}
              </text>
            )}
          </g>
        ))}
        {markers.map((m) => {
          const { x, y } = project(m.latitude, m.longitude);
          return (
            <g key={m.id} transform={`translate(${x},${y})`} style={{ cursor: onSelect ? 'pointer' : 'default' }} onClick={() => onSelect?.(m.id)}>
              {m.pulse && (
                <circle r={34} fill={m.color} opacity={0.18}>
                  <animate attributeName="r" values="22;44;22" dur="2.2s" repeatCount="indefinite" />
                  <animate attributeName="opacity" values="0.28;0.04;0.28" dur="2.2s" repeatCount="indefinite" />
                </circle>
              )}
              <circle r={m.selected ? 34 : 30} fill={m.color} stroke="#fff" strokeWidth={4} />
              {m.value && (
                <text y={8} textAnchor="middle" fontSize="21" fontWeight={700} fill="#fff">
                  {m.value}
                </text>
              )}
              <g transform="translate(0,58)">
                <rect x={-m.label.length * 7 - 10} y={-19} width={m.label.length * 14 + 20} height={30} rx={15} fill="var(--surface)" opacity={0.93} />
                <text y={3} textAnchor="middle" fontSize="20" fontWeight={600} fill="var(--text)">
                  {m.label}
                </text>
              </g>
            </g>
          );
        })}
      </svg>
      {overlay}
    </div>
  );
}
