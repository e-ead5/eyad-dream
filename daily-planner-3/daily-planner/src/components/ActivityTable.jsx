import { colorOf } from '../lib/categories.js';
import { formatShort } from '../lib/time.js';

export default function ActivityTable({ items }) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-80 border-collapse text-sm tabular-nums">
        <thead>
          <tr className="border-b border-line text-muted">
            {['النشاط', 'المخطط', 'المنجز', 'الفرق', 'النسبة'].map((h, i) => <th key={h} className={`py-2 font-semibold ${i ? 'text-center' : 'text-start'}`}>{h}</th>)}
          </tr>
        </thead>
        <tbody>
          {items.map((i) => {
            const diff = i.actual - i.target;
            return (
              <tr key={i.id} className="border-b border-line last:border-0">
                <th scope="row" className="py-2 text-start font-semibold">
                  <span className="flex items-center gap-2"><i className="size-2.5 shrink-0 rounded-full" style={{ background: colorOf(i.id) }} />{i.name}</span>
                </th>
                <td className="px-1 text-center">{formatShort(i.target)}</td>
                <td className="px-1 text-center">{formatShort(i.actual)}</td>
                <td className={`px-1 text-center font-semibold ${diff < 0 ? 'text-bad' : diff > 0 ? 'text-good' : 'text-muted'}`}>
                  {diff ? <><bdi dir="ltr">{diff < 0 ? '−' : '+'}</bdi>{formatShort(Math.abs(diff))}</> : '0'}
                </td>
                <td className="text-center">{i.pct === null ? '–' : `${i.pct}%`}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
