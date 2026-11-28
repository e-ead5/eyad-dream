import { useState } from 'react';
import { LuSquare, LuTimer } from 'react-icons/lu';
import { categoryById } from '../lib/categories.js';
import { formatDayMonth, formatWords } from '../lib/time.js';
import { useStore } from '../state/store.jsx';
import { DurationInput, Modal } from './ui.jsx';

const LONG_SESSION = 6 * 60;
const pad = (n) => String(n).padStart(2, '0');

export function clock(ms) {
  const s = Math.max(0, Math.floor(ms / 1000));
  return `${pad(Math.floor(s / 3600))}:${pad(Math.floor(s / 60) % 60)}:${pad(s % 60)}`;
}

/** شريط المؤقت الجاري، يظهر في كل الصفحات. */
export default function TimerBar() {
  const { state, now, today, stopTimer, notify } = useStore();
  const [review, setReview] = useState(null);
  const timer = state.timer;
  if (!timer) return null;
  const elapsed = Math.max(0, now.getTime() - timer.startedAt);
  const name = categoryById(timer.category).name;

  const finish = (minutes) => {
    stopTimer(minutes);
    setReview(null);
    notify(minutes > 0 ? `أضيف ${formatWords(minutes)} إلى ${name}.` : 'لم يُسجل وقت لأن الجلسة أقل من دقيقة.');
  };
  const stop = () => {
    const minutes = Math.round((Date.now() - timer.startedAt) / 60000);
    if (minutes > LONG_SESSION) setReview(Math.min(1440, minutes));
    else finish(minutes);
  };

  return (
    <>
      <div className="flex items-center gap-3 rounded-2xl bg-ink px-4 py-2.5 text-white shadow-lg" data-testid="timer-bar">
        <LuTimer className="size-5 shrink-0 text-brand" aria-hidden="true" />
        <div className="min-w-0 flex-1 leading-tight">
          <div className="truncate text-sm font-semibold">{name}</div>
          <div className="text-xs text-white/70">{timer.date === today ? 'المؤقت يعمل' : `بدأ في ${formatDayMonth(timer.date)}`}</div>
        </div>
        <bdi dir="ltr" className="font-bold tabular-nums">{clock(elapsed)}</bdi>
        <button type="button" className="btn btn-primary !px-3" onClick={stop}><LuSquare aria-hidden="true" />إيقاف</button>
      </div>
      {review !== null && (
        <Modal title="راجع مدة الجلسة" onClose={() => setReview(null)}>
          <p className="mb-3 text-muted">بقي المؤقت يعمل أكثر من 6 ساعات. كم دقيقة تريد تسجيلها فعلاً؟</p>
          <DurationInput label="المدة المسجلة" value={review} onChange={setReview} />
          <div className="mt-5 flex flex-wrap justify-end gap-2">
            <button type="button" className="btn btn-ghost" onClick={() => finish(0)}>تجاهل الجلسة</button>
            <button type="button" className="btn btn-primary" onClick={() => finish(review)}>سجّل المدة</button>
          </div>
        </Modal>
      )}
    </>
  );
}
