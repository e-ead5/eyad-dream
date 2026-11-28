import { useState } from 'react';
import { hasContent, planFrom, createDay } from '../lib/model.js';
import { recordedKeys } from '../lib/stats.js';
import { addDays, formatLongDate, tasksCount } from '../lib/time.js';
import { useStore } from '../state/store.jsx';
import { Modal } from './ui.jsx';

/** تجهيز يوم (اليوم أو الغد) انطلاقاً من يوم سابق دون تعديل المصدر. */
export default function NewDayDialog({ sourceKey, targetKey, onClose }) {
  const { state, today, updateDay, setDate, notify } = useStore();
  const tomorrow = addDays(today, 1);
  const [target, setTarget] = useState(targetKey || tomorrow);
  const choices = [...new Set([targetKey, today, tomorrow].filter(Boolean))];
  const sources = recordedKeys(state.days, addDays(target, -1));
  const source = sourceKey && sourceKey < target ? sourceKey : sources.at(-1);
  const src = source ? state.days[source] : null;
  const open = src ? src.tasks.filter((t) => !t.done).length : 0;
  const [options, setOptions] = useState({ targets: true, tasks: true, slots: false });
  const exists = hasContent(state.days[target]);

  const apply = () => {
    if (src) updateDay(target, (d) => planFrom(src, d, options));
    else updateDay(target, (d) => d || createDay(target));
    setDate(target);
    window.location.hash = 'today';
    notify(target === today ? 'يومك جاهز.' : 'جهّزت خطة اليوم المحدد. بياناتك السابقة محفوظة.');
    onClose();
  };

  const items = [
    ['targets', 'الساعات المستهدفة للأنشطة', 'يبدأ الوقت المنجز من الصفر'],
    ['tasks', `المهام غير المكتملة (${tasksCount(open)})`, 'تُنسخ، وتبقى الأصلية في يومها'],
    ['slots', 'فترات الجدول الزمني', src ? `${src.slots.length} فترة` : ''],
  ];

  return (
    <Modal title="بدء يوم جديد" onClose={onClose}>
      <p className="mb-2 text-sm font-semibold">أي يوم تريد تجهيزه؟</p>
      <div className="mb-4 grid gap-2">
        {choices.map((k) => (
          <label key={k} className="flex cursor-pointer items-center gap-3 rounded-xl border border-line p-3 has-checked:border-brand has-checked:bg-brand-soft">
            <input type="radio" name="target-day" className="accent-brand-strong" checked={target === k} onChange={() => setTarget(k)} />
            <span>
              <b>{k === today ? 'اليوم' : k === tomorrow ? 'الغد' : 'اليوم المعروض'}</b>
              <span className="block text-sm text-muted">{formatLongDate(k)}</span>
            </span>
          </label>
        ))}
      </div>
      {src ? (
        <>
          <p className="mb-2 text-sm font-semibold">انسخ من {formatLongDate(source)}:</p>
          <div className="grid gap-2">
            {items.map(([key, label, hint]) => (
              <label key={key} className="flex cursor-pointer items-start gap-3">
                <input type="checkbox" className="mt-1.5 accent-brand-strong" checked={options[key]} onChange={(e) => setOptions({ ...options, [key]: e.target.checked })} />
                <span>{label}<span className="block text-xs text-muted">{hint}</span></span>
              </label>
            ))}
          </div>
        </>
      ) : (
        <p className="text-sm text-muted">لا توجد أيام سابقة للنسخ منها، وستبدأ بيوم فارغ.</p>
      )}
      {exists && <p className="mt-3 rounded-xl bg-cream p-3 text-sm">هذا اليوم فيه بيانات. سنضيف الناقص فقط ولن نستبدل شيئاً.</p>}
      <div className="mt-5 flex flex-wrap justify-end gap-2">
        <button type="button" className="btn btn-ghost" onClick={onClose}>إلغاء</button>
        <button type="button" className="btn btn-primary" onClick={apply} data-autofocus>جهّز اليوم</button>
      </div>
    </Modal>
  );
}
