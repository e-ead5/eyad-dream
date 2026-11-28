import { arc, pie } from 'd3-shape';
import { useState } from 'react';
import { colorOf } from '../lib/categories.js';
import { formatShort } from '../lib/time.js';

const SIZE = 190;

/** توزيع الوقت بين الأنشطة. data: [{ id, name, value }] */
export default function DonutChart({ data, centerLabel }) {
  const [active, setActive] = useState(null);
  const rows = data.filter((d) => d.value > 0);
  const total = rows.reduce((n, d) => n + d.value, 0);
  const slices = pie().sort(null).value((d) => d.value)(rows);
  const path = arc().innerRadius(60).cornerRadius(3).padAngle(rows.length > 1 ? 0.025 : 0);
  const focus = rows.find((d) => d.id === active);
  const share = (v) => Math.round((v / total) * 100);

  if (!total) return <p className="rounded-2xl border border-dashed border-line p-8 text-center text-sm text-muted">لا يوجد وقت لعرضه بعد.</p>;

  return (
    <div className="flex flex-wrap items-center justify-center gap-5" onPointerLeave={() => setActive(null)}>
      <div className="relative shrink-0" style={{ width: SIZE, height: SIZE }}>
        <svg width={SIZE} height={SIZE} viewBox={`${-SIZE / 2} ${-SIZE / 2} ${SIZE} ${SIZE}`} role="img" aria-label={`توزيع ${centerLabel}`}>
          {slices.map((s) => (
            <path
              key={s.data.id} data-slice={s.data.id} d={path({ ...s, outerRadius: active === s.data.id ? 94 : 89 })} fill={colorOf(s.data.id)}
              opacity={active && active !== s.data.id ? 0.4 : 1} style={{ transition: 'opacity .15s' }}
              onPointerEnter={() => setActive(s.data.id)} onClick={() => setActive(s.data.id)}
            >
              <title>{`${s.data.name}: ${formatShort(s.data.value)} (${share(s.data.value)}%)`}</title>
            </path>
          ))}
        </svg>
        <div className="pointer-events-none absolute inset-0 grid place-content-center text-center leading-tight">
          <div className="text-xl font-bold">{formatShort(focus ? focus.value : total)}</div>
          <div className="mx-auto max-w-24 text-xs text-muted">{focus ? `${focus.name} · ${share(focus.value)}%` : centerLabel}</div>
        </div>
      </div>
      <ul className="m-0 min-w-52 flex-1 list-none space-y-1 p-0">
        {rows.map((d) => (
          <li key={d.id}>
            <button
              type="button" onPointerEnter={() => setActive(d.id)} onFocus={() => setActive(d.id)} onBlur={() => setActive(null)} onClick={() => setActive(d.id)}
              className="flex w-full items-center gap-2 rounded-lg px-2 py-1 text-start text-sm hover:bg-cream"
            >
              <i className="size-3 shrink-0 rounded-sm" style={{ background: colorOf(d.id) }} />
              <span className="flex-1">{d.name}</span>
              <span className="tabular-nums text-muted">{formatShort(d.value)}</span>
              <b className="w-11 text-end tabular-nums">{share(d.value)}%</b>
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}
