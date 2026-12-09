import { formatTime } from '@ehub/ui-common';
import { useMemo, useState } from 'react';
import type { UsageSample } from '../../api/operator-api';

/** Biểu đồ đường 24 giờ (display24HourUsageChart) – SVG thuần, không dùng thư viện ngoài. */
export function UsageChart({ samples, labelA, labelB }: { samples: UsageSample[]; labelA: string; labelB: string }) {
  const W = 760;
  const H = 230;
  const pad = { l: 40, r: 14, t: 14, b: 28 };
  const [hover, setHover] = useState<number | null>(null);

  const { pathA, pathB, areaA, xs, ticks } = useMemo(() => {
    const n = samples.length;
    const x = (i: number) => pad.l + (i / Math.max(1, n - 1)) * (W - pad.l - pad.r);
    const y = (v: number) => pad.t + (1 - v / 100) * (H - pad.t - pad.b);
    const line = (key: 'vehiclesInUseRate' | 'parkingUsedRate') =>
      samples.map((s, i) => `${i === 0 ? 'M' : 'L'}${x(i).toFixed(1)},${y(s[key]).toFixed(1)}`).join(' ');
    const a = line('vehiclesInUseRate');
    const tickIdx = samples.map((_, i) => i).filter((i) => i % Math.max(1, Math.round(n / 6)) === 0 || i === n - 1);
    return {
      pathA: a,
      pathB: line('parkingUsedRate'),
      areaA: `${a} L${x(n - 1)},${y(0)} L${x(0)},${y(0)} Z`,
      xs: samples.map((_, i) => x(i)),
      ticks: tickIdx.map((i) => ({ x: x(i), label: formatTime(samples[i].at) })),
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [samples]);

  if (samples.length < 2) return null;
  const y = (v: number) => pad.t + (1 - v / 100) * (H - pad.t - pad.b);
  const h = hover !== null ? samples[hover] : null;

  return (
    <div style={{ position: 'relative' }}>
      <div className="row small" style={{ gap: 16, marginBottom: 8 }}>
        <span className="row" style={{ gap: 6 }}>
          <span style={{ width: 14, height: 3, borderRadius: 2, background: 'var(--chart-a)' }} />
          {labelA}
        </span>
        <span className="row" style={{ gap: 6 }}>
          <span style={{ width: 14, height: 3, borderRadius: 2, background: 'var(--chart-b)' }} />
          {labelB}
        </span>
      </div>
      <svg
        viewBox={`0 0 ${W} ${H}`}
        width="100%"
        style={{ display: 'block' }}
        onMouseLeave={() => setHover(null)}
        onMouseMove={(e) => {
          const rect = (e.currentTarget as SVGSVGElement).getBoundingClientRect();
          const px = ((e.clientX - rect.left) / rect.width) * W;
          let best = 0;
          xs.forEach((x, i) => {
            if (Math.abs(x - px) < Math.abs(xs[best] - px)) best = i;
          });
          setHover(best);
        }}
      >
        {[0, 25, 50, 75, 100].map((v) => (
          <g key={v}>
            <line x1={pad.l} x2={W - pad.r} y1={y(v)} y2={y(v)} stroke="var(--border)" strokeDasharray={v === 0 ? undefined : '3 4'} />
            <text x={pad.l - 8} y={y(v) + 4} textAnchor="end" fontSize="10.5" fill="var(--text-subtle)">
              {v}%
            </text>
          </g>
        ))}
        {ticks.map((t) => (
          <text key={t.x} x={t.x} y={H - 8} textAnchor="middle" fontSize="10.5" fill="var(--text-subtle)">
            {t.label}
          </text>
        ))}
        <path d={areaA} fill="var(--chart-a)" opacity={0.08} />
        <path d={pathA} fill="none" stroke="var(--chart-a)" strokeWidth={2.2} strokeLinejoin="round" />
        <path d={pathB} fill="none" stroke="var(--chart-b)" strokeWidth={2.2} strokeLinejoin="round" />
        {hover !== null && h && (
          <g>
            <line x1={xs[hover]} x2={xs[hover]} y1={pad.t} y2={H - pad.b} stroke="var(--border-strong)" />
            <circle cx={xs[hover]} cy={y(h.vehiclesInUseRate)} r={4} fill="var(--chart-a)" stroke="var(--surface)" strokeWidth={2} />
            <circle cx={xs[hover]} cy={y(h.parkingUsedRate)} r={4} fill="var(--chart-b)" stroke="var(--surface)" strokeWidth={2} />
          </g>
        )}
      </svg>
      {hover !== null && h && (
        <div
          className="card small"
          style={{
            position: 'absolute',
            top: 30,
            left: `calc(${(xs[hover] / W) * 100}% + ${xs[hover] > W * 0.7 ? -170 : 12}px)`,
            padding: '8px 10px',
            pointerEvents: 'none',
            minWidth: 150,
          }}
        >
          <div className="bold mono">{formatTime(h.at)}</div>
          <div style={{ color: 'var(--chart-a)' }}>
            {labelA}: <b>{h.vehiclesInUseRate.toFixed(1)}%</b> ({h.vehiclesInUse})
          </div>
          <div style={{ color: 'var(--chart-b)' }}>
            {labelB}: <b>{h.parkingUsedRate.toFixed(1)}%</b> ({h.parkingUsed})
          </div>
        </div>
      )}
    </div>
  );
}
