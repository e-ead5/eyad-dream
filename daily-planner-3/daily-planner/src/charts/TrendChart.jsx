import { scaleLinear, scalePoint } from 'd3-scale';
import { area, line } from 'd3-shape';
import { useState } from 'react';
import Tooltip from './Tooltip.jsx';
import { useWidth } from './useWidth.js';

const H = 230;
const M = { top: 14, right: 40, bottom: 28, left: 16 };

/** تطور نسبة الإنجاز. points: [{ key, label, title, value|null, detail }] — الأحدث على اليسار. */
export default function TrendChart({ points }) {
  const [ref, width] = useWidth();
  const [active, setActive] = useState(null);
  const x = scalePoint().domain(points.map((p) => p.key)).range([width - M.right, M.left]).padding(0.3);
  const y = scaleLinear().domain([0, 100]).range([H - M.bottom, M.top]);
  const defined = (p) => p.value !== null;
  const makeLine = line().defined(defined).x((p) => x(p.key)).y((p) => y(p.value));
  const makeArea = area().defined(defined).x((p) => x(p.key)).y0(y(0)).y1((p) => y(p.value));
  const every = Math.max(1, Math.ceil(points.length / Math.max(2, Math.floor(width / 52))));
  const move = (e) => {
    const px = e.clientX - e.currentTarget.getBoundingClientRect().left;
    setActive(points.reduce((best, p) => (Math.abs(x(p.key) - px) < Math.abs(x(best.key) - px) ? p : best)).key);
  };
  const hovered = points.find((p) => p.key === active);
  const summary = points.filter(defined).map((p) => `${p.title}: ${p.value}%`).join('، ');

  return (
    <div ref={ref} className="relative min-w-0" onPointerLeave={() => setActive(null)}>
      <svg width={width} height={H} style={{ direction: 'ltr', display: 'block', touchAction: 'pan-y' }} role="img" aria-label={`تطور نسبة الإنجاز. ${summary}`} onPointerMove={move} onPointerDown={move} data-testid="trend-chart">
        {[0, 25, 50, 75, 100].map((t) => (
          <g key={t}>
            <line x1={M.left} x2={width - M.right} y1={y(t)} y2={y(t)} stroke="var(--line)" />
            <text x={width - M.right + 8} y={y(t) + 4} fontSize="11" fill="var(--muted)">{t}%</text>
          </g>
        ))}
        <path d={makeArea(points) || ''} fill="var(--brand)" opacity="0.1" />
        <path d={makeLine(points) || ''} fill="none" stroke="var(--brand)" strokeWidth="2" strokeLinejoin="round" />
        {hovered && <line x1={x(hovered.key)} x2={x(hovered.key)} y1={M.top} y2={H - M.bottom} stroke="var(--muted)" strokeDasharray="3 3" />}
        {points.filter(defined).map((p) => (
          <circle key={p.key} cx={x(p.key)} cy={y(p.value)} r={active === p.key ? 6 : 4} fill="var(--brand)" stroke="var(--surface)" strokeWidth="2" />
        ))}
        {points.map((p, i) => (points.length - 1 - i) % every === 0 && (
          <text key={p.key} x={x(p.key)} y={H - 8} fontSize="11" textAnchor="middle" fill="var(--muted)">{p.label}</text>
        ))}
      </svg>
      {hovered && (
        <Tooltip x={x(hovered.key)} y={y(hovered.value ?? 0)} width={width}>
          <b>{hovered.title}</b>
          <div>{hovered.value === null ? 'لا توجد بيانات' : `الإنجاز ${hovered.value}%`}</div>
          {hovered.value !== null && <div>{hovered.detail}</div>}
        </Tooltip>
      )}
    </div>
  );
}
