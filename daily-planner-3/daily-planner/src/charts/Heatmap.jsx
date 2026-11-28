import { hasContent } from '../lib/model.js';
import { dayStats } from '../lib/stats.js';
import { addDays, formatDayMonth, fromKey, weekStart } from '../lib/time.js';

const STEPS = [
  { min: 100, bg: '#a94303', fg: '#fff', label: '100%' },
  { min: 75, bg: '#d95c07', fg: '#fff', label: '75–99%' },
  { min: 50, bg: '#f4934a', fg: '#2c2119', label: '50–74%' },
  { min: 25, bg: '#f9c294', fg: '#2c2119', label: '25–49%' },
  { min: 0, bg: '#fde6d1', fg: '#2c2119', label: 'أقل من 25%' },
];
const WEEKDAYS = ['أحد', 'إثنين', 'ثلاثاء', 'أربعاء', 'خميس', 'جمعة', 'سبت'];

/** خريطة الاستمرارية لآخر 5 أسابيع. */
export default function Heatmap({ days, today, onPick }) {
  const first = addDays(weekStart(today), -28);
  const keys = Array.from({ length: 35 }, (_, i) => addDays(first, i));
  return (
    <div>
      <div className="grid grid-cols-7 gap-1.5 text-center">
        {WEEKDAYS.map((d) => <span key={d} className="truncate text-[11px] text-muted">{d}</span>)}
        {keys.map((k) => {
          const day = days[k];
          const s = hasContent(day) ? dayStats(day) : null;
          const step = s?.hasPlan ? STEPS.find((x) => s.overall >= x.min) : null;
          if (k > today) return <span key={k} />;
          const label = `${formatDayMonth(k)}: ${step ? `${s.overall}%` : 'غير مسجل'}`;
          return (
            <button
              key={k} type="button" disabled={!s} onClick={() => onPick(k)} title={label} aria-label={label}
              className={`h-9 rounded-lg text-xs font-semibold tabular-nums transition-transform enabled:hover:scale-105 ${k === today ? 'ring-2 ring-ink ring-offset-1' : ''} ${step ? '' : 'border border-dashed border-line text-muted'}`}
              style={step ? { background: step.bg, color: step.fg } : undefined}
            >
              {fromKey(k).getDate()}
            </button>
          );
        })}
      </div>
      <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-muted">
        {[...STEPS].reverse().map((s) => (
          <span key={s.min} className="flex items-center gap-1"><i className="size-3 rounded-sm" style={{ background: s.bg }} />{s.label}</span>
        ))}
      </div>
    </div>
  );
}
