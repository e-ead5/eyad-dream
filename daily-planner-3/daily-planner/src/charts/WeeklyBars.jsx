import { daysCount, formatHours, formatNumericDate, formatShort } from '../lib/time.js';

/** مجموع الساعات المنجزة لكل أسبوع. */
export default function WeeklyBars({ weeks }) {
  const max = Math.max(60, ...weeks.map((w) => w.actual));
  return (
    <ol className="m-0 flex h-48 list-none items-stretch gap-2 p-0" aria-label="الساعات المنجزة لكل أسبوع">
      {weeks.map((w, i) => (
        <li key={w.key} className="flex min-w-0 flex-1 flex-col items-center gap-1" title={`أسبوع ${formatNumericDate(w.key)}: ${formatShort(w.actual)} خلال ${daysCount(w.recorded, true)}`}>
          <div className="flex w-full flex-1 flex-col items-center justify-end gap-1">
            <span className="text-xs font-semibold tabular-nums">{w.recorded ? formatHours(w.actual) : '–'}</span>
            <div className="bar-fill w-full max-w-9 rounded-t bg-brand" style={{ height: `${(w.actual / max) * 82}%`, opacity: i === weeks.length - 1 ? 1 : 0.7 }} />
          </div>
          <span className="w-full border-t border-line pt-1 text-center text-[11px] text-muted tabular-nums">{i === weeks.length - 1 ? 'الحالي' : formatNumericDate(w.key)}</span>
        </li>
      ))}
    </ol>
  );
}
