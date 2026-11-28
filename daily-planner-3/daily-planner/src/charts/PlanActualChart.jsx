import { scaleBand, scaleLinear } from 'd3-scale';
import { useState } from 'react';
import { formatHours, formatShort } from '../lib/time.js';
import Tooltip from './Tooltip.jsx';
import { useWidth } from './useWidth.js';

const H = 270;
const M = { top: 22, right: 34, bottom: 30, left: 6 };

const bar = (x, y, w, h) => {
  const r = Math.min(4, w / 2, h);
  return `M${x},${y + h}V${y + r}Q${x},${y} ${x + r},${y}H${x + w - r}Q${x + w},${y} ${x + w},${y + r}V${y + h}Z`;
};

/** أعمدة متجاورة: المخطط مقابل الفعلي لكل نشاط (من اليمين إلى اليسار). */
export default function PlanActualChart({ items }) {
  const [ref, width] = useWidth();
  const [active, setActive] = useState(null);
  const maxHours = Math.max(1, ...items.flatMap((i) => [i.target / 60, i.actual / 60]));
  const y = scaleLinear().domain([0, maxHours]).nice(4).range([H - M.bottom, M.top]);
  const x = scaleBand().domain(items.map((i) => i.id)).range([width - M.right, M.left]).paddingInner(0.28).paddingOuter(0.1);
  const band = Math.abs(x.bandwidth());
  const barW = Math.min(30, (band - 2) / 2);
  const left = (id) => (x.step() < 0 ? x(id) - band : x(id));
  const hovered = items.find((i) => i.id === active);

  return (
    <figure className="m-0">
      <figcaption className="mb-2 flex flex-wrap gap-4 text-xs text-muted">
        <span className="flex items-center gap-1.5"><i className="size-3 rounded-sm border border-brand-strong/50 bg-plan" />المخطط</span>
        <span className="flex items-center gap-1.5"><i className="size-3 rounded-sm bg-brand" />المنجز</span>
        <span className="ms-auto">بالساعات</span>
      </figcaption>
      <div ref={ref} className="relative min-w-0" onPointerLeave={() => setActive(null)}>
        <svg width={width} height={H} style={{ direction: 'ltr', display: 'block' }} role="group" aria-label="رسم بياني يقارن الوقت المخطط بالمنجز لكل نشاط">
          {y.ticks(4).map((t) => (
            <g key={t}>
              <line x1={M.left} x2={width - M.right} y1={y(t)} y2={y(t)} stroke="var(--line)" />
              <text x={width - M.right + 8} y={y(t) + 4} fontSize="11" fill="var(--muted)">{t}</text>
            </g>
          ))}
          {items.map((item) => {
            const center = left(item.id) + band / 2;
            const bars = [
              { key: 'plan', value: item.target, x: center + 1, fill: 'var(--plan)', stroke: 'rgb(189 76 4 / .45)' },
              { key: 'actual', value: item.actual, x: center - barW - 1, fill: 'var(--brand)' },
            ];
            return (
              <g key={item.id} opacity={active && active !== item.id ? 0.45 : 1}>
                {bars.map((b) => b.value > 0 && (
                  <g key={b.key}>
                    <path data-bar={`${item.id}-${b.key}`} d={bar(b.x, y(b.value / 60), barW, y(0) - y(b.value / 60))} fill={b.fill} stroke={b.stroke} />
                    {barW >= 18 && (
                      <text x={b.x + barW / 2} y={y(b.value / 60) - 5} textAnchor="middle" fontSize="11" fill="var(--ink)">{formatHours(b.value)}</text>
                    )}
                  </g>
                ))}
                <text x={center} y={H - 8} textAnchor="middle" fontSize="12" fill="var(--muted)">{item.short}</text>
                <rect
                  x={left(item.id)} y={0} width={band} height={H} fill="transparent" tabIndex={0}
                  aria-label={`${item.name}: المخطط ${formatShort(item.target)}، المنجز ${formatShort(item.actual)}`}
                  onPointerEnter={() => setActive(item.id)} onFocus={() => setActive(item.id)} onBlur={() => setActive(null)} onClick={() => setActive(item.id)}
                />
              </g>
            );
          })}
        </svg>
        {hovered && (
          <Tooltip x={left(hovered.id) + band / 2} y={y(Math.max(hovered.target, hovered.actual) / 60) - 10} width={width}>
            <b>{hovered.name}</b>
            <div>المخطط: {formatShort(hovered.target)}</div>
            <div>المنجز: {formatShort(hovered.actual)}</div>
          </Tooltip>
        )}
      </div>
    </figure>
  );
}
