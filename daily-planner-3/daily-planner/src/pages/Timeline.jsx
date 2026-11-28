import { useState } from 'react';
import { LuCheck, LuCircleCheck, LuClock, LuPencil, LuPlus, LuTrash2, LuTriangleAlert } from 'react-icons/lu';
import { Card, CategoryTag, Empty, Modal, PageTitle, Segmented, TimeRange, cx } from '../components/ui.jsx';
import { ACTIVITIES, ACTIVITY_IDS, ALL_CATEGORIES, categoryById, colorOf } from '../lib/categories.js';
import { removeSlot, restoreSlot, saveSlot, toggleSlot, validateSlot } from '../lib/model.js';
import { findConflicts, findFreeSlot, layoutSlots, sortSlots } from '../lib/schedule.js';
import { formatShort, minToTime, plural, slotDuration, slotEnd, timeToMin } from '../lib/time.js';
import { useStore } from '../state/store.jsx';

const HOUR = 72;
const slotName = (s) => s.title || categoryById(s.category).name;

function SlotForm({ slot, slots, onSave, onDelete, onClose }) {
  const [draft, setDraft] = useState(slot);
  const set = (patch) => setDraft((d) => ({ ...d, ...patch }));
  const error = validateSlot(draft);
  const clashes = error ? [] : slots.filter((s) => s.id !== draft.id && timeToMin(s.start) < slotEnd(draft) && timeToMin(draft.start) < slotEnd(s));
  return (
    <Modal title={slot.id ? 'تعديل الفترة' : 'فترة زمنية جديدة'} onClose={onClose}>
      <form className="grid grid-cols-2 gap-3" onSubmit={(e) => { e.preventDefault(); if (!error) onSave(draft); }}>
        {[['start', 'من'], ['end', 'إلى']].map(([key, label]) => (
          <label key={key} className="min-w-0">
            <span className="mb-1 block text-xs font-semibold text-muted">{label}</span>
            <input id={`slot-${key}`} type="time" dir="ltr" className="field text-center" value={draft[key]} onChange={(e) => set({ [key]: e.target.value })} data-autofocus={key === 'start' ? true : undefined} />
          </label>
        ))}
        <label className="col-span-2">
          <span className="mb-1 block text-xs font-semibold text-muted">النشاط</span>
          <select id="slot-category" className="field" value={draft.category} onChange={(e) => set({ category: e.target.value })}>
            {ALL_CATEGORIES.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
          </select>
        </label>
        <label className="col-span-2">
          <span className="mb-1 block text-xs font-semibold text-muted">وصف (اختياري)</span>
          <input id="slot-title" className="field" maxLength={200} placeholder="مثال: مراجعة الوحدة الثالثة" value={draft.title} onChange={(e) => set({ title: e.target.value })} />
        </label>
        {error && <p role="alert" className="col-span-2 rounded-xl bg-bad-soft p-3 text-sm text-bad">{error}</p>}
        {clashes.length > 0 && (
          <p role="alert" className="col-span-2 flex gap-2 rounded-xl bg-bad-soft p-3 text-sm text-bad" data-testid="form-conflict">
            <LuTriangleAlert className="mt-1 shrink-0" aria-hidden="true" />
            <span>تتعارض مع: {clashes.map((s) => `${slotName(s)} (${s.start}–${s.end})`).join('، ')}. يمكنك الحفظ وتعديلها لاحقاً.</span>
          </p>
        )}
        <div className="col-span-2 mt-2 flex flex-wrap items-center justify-end gap-2">
          {slot.id && <button type="button" className="btn btn-ghost me-auto !text-bad" onClick={() => onDelete(slot)}><LuTrash2 aria-hidden="true" />حذف</button>}
          <button type="button" className="btn btn-ghost" onClick={onClose}>إلغاء</button>
          <button type="submit" className="btn btn-primary" disabled={!!error}>{slot.id ? 'احفظ التعديل' : 'أضف الفترة'}</button>
        </div>
      </form>
    </Modal>
  );
}

function DoneButton({ slot, onToggle, disabled }) {
  const tracked = ACTIVITY_IDS.includes(slot.category);
  const label = slot.done ? `إلغاء إنجاز ${slotName(slot)}` : `تم إنجاز ${slotName(slot)}${tracked ? ` وإضافة ${formatShort(slotDuration(slot))} للمنجز` : ''}`;
  return (
    <button type="button" aria-pressed={slot.done} aria-label={label} title={label} disabled={disabled} onClick={() => onToggle(slot)}
      className={cx('grid size-6 shrink-0 place-items-center rounded-md border-2 disabled:opacity-30', slot.done ? 'border-good bg-good text-white' : 'border-ink/30 bg-surface hover:border-good')}>
      {slot.done && <LuCheck className="size-3.5" aria-hidden="true" />}
    </button>
  );
}

function Grid({ slots, clashing, onEdit, onAdd, onToggle, nowMin, future }) {
  const firstHour = Math.min(6, ...slots.map((s) => Math.floor(timeToMin(s.start) / 60)), nowMin === null ? 6 : Math.floor(nowMin / 60));
  const items = layoutSlots(slots);
  const lastHour = Math.min(24, Math.max(23, ...items.map((i) => Math.ceil(i.end / 60)), nowMin === null ? 0 : Math.ceil(nowMin / 60)));
  const top = (min) => ((min - firstHour * 60) / 60) * HOUR;
  const hours = Array.from({ length: lastHour - firstHour }, (_, i) => firstHour + i);
  return (
    <div className="flex gap-2 pt-2" data-testid="timeline-grid">
      <div className="relative w-11 shrink-0" style={{ height: hours.length * HOUR }} aria-hidden="true">
        {hours.map((h) => <bdi dir="ltr" key={h} className="absolute -translate-y-1/2 text-xs text-muted tabular-nums" style={{ top: top(h * 60) }}>{minToTime(h * 60)}</bdi>)}
      </div>
      <div className="relative min-w-0 flex-1" style={{ height: hours.length * HOUR }}>
        {hours.map((h) => (
          <button key={h} type="button" onClick={() => onAdd(h * 60)} aria-label={`إضافة فترة عند ${minToTime(h * 60)}`}
            className="group absolute inset-x-0 flex items-center justify-center border-t border-line text-xs text-brand-strong hover:bg-cream" style={{ top: top(h * 60), height: HOUR }}>
            <LuPlus className="opacity-0 group-hover:opacity-100 group-focus-visible:opacity-100" aria-hidden="true" />
          </button>
        ))}
        {items.map(({ slot, start, end, col, cols }) => {
          const height = top(end) - top(start) - 3;
          const bad = clashing.has(slot.id);
          return (
            <div key={slot.id} data-testid="slot-block" data-conflict={bad || undefined} className="absolute p-px" style={{ top: top(start) + 1, height: height + 2, insetInlineStart: `${(col / cols) * 100}%`, width: `${100 / cols}%` }}>
              <div className={cx('relative flex h-full overflow-hidden rounded-xl border bg-surface shadow-sm', bad ? 'border-2 border-bad' : 'border-line')}>
                <div className="absolute inset-0" style={{ background: colorOf(slot.category), opacity: slot.done ? 0.07 : 0.14 }} />
                <span className="relative w-1.5 shrink-0" style={{ background: colorOf(slot.category) }} />
                <button type="button" onClick={() => onEdit(slot)} className={cx('relative flex min-w-0 flex-1 px-1.5 text-start leading-tight', height < 44 ? 'items-center gap-2 pe-8' : 'flex-col justify-start pt-1')} aria-label={`تعديل ${slotName(slot)} من ${slot.start} إلى ${slot.end}${bad ? '، يوجد تعارض' : ''}`}>
                  <span className={cx('flex max-w-full items-center gap-1 text-sm font-bold', height >= 44 && 'pe-7', slot.done && 'text-muted line-through')}>
                    {bad && <LuTriangleAlert className="shrink-0 text-bad" aria-hidden="true" />}
                    <span className="truncate">{slotName(slot)}</span>
                  </span>
                  <span className={cx('max-w-full truncate text-xs text-muted', cols > 2 && 'max-sm:hidden', height < 44 && 'max-sm:hidden')}><TimeRange start={slot.start} end={slot.end} />{height >= 64 && slot.title ? ` · ${categoryById(slot.category).name}` : ''}</span>
                </button>
                <span className="absolute end-0.5 top-0.5 flex"><DoneButton slot={slot} onToggle={onToggle} disabled={future} /></span>
              </div>
            </div>
          );
        })}
        {nowMin !== null && nowMin <= lastHour * 60 && (
          <div className="pointer-events-none absolute inset-x-0 z-10 border-t-2 border-brand" style={{ top: top(nowMin) }} data-testid="now-line">
            <span className="absolute start-0 -translate-y-1/2 rounded-full bg-brand-strong px-2 text-[10px] font-bold text-white">الآن</span>
          </div>
        )}
      </div>
    </div>
  );
}

export default function Timeline() {
  const { day, date, today, now, updateDay, notify } = useStore();
  const [form, setForm] = useState(null);
  const [view, setView] = useState('grid');
  const slots = sortSlots(day.slots);
  const conflicts = findConflicts(slots);
  const clashing = new Set(conflicts.flatMap((c) => [c.a.id, c.b.id]));
  const nowMin = date === today ? now.getHours() * 60 + now.getMinutes() : null;
  const total = slots.reduce((n, s) => n + slotDuration(s), 0);

  const add = (at) => {
    let start = at;
    if (start === undefined) {
      const from = Math.min(22 * 60, nowMin === null ? 8 * 60 : Math.ceil(nowMin / 60) * 60);
      start = findFreeSlot(slots, 60, from, 1440)?.start ?? from;
    }
    setForm({ start: minToTime(start), end: minToTime(Math.min(1440, start + 60)), category: 'self', title: '' });
  };
  const toggle = (slot) => {
    updateDay(date, (d) => toggleSlot(d, slot.id));
    if (ACTIVITY_IDS.includes(slot.category))
      notify(slot.done ? 'خُصم وقت الفترة من المنجز.' : `أضيف ${formatShort(slotDuration(slot))} إلى ${categoryById(slot.category).name}.`);
  };
  const remove = (slot) => {
    const original = day.slots.find((s) => s.id === slot.id);
    updateDay(date, (d) => removeSlot(d, slot.id));
    setForm(null);
    notify(original.done ? 'حُذفت الفترة، وبقي وقتها ضمن المنجز.' : 'حُذفت الفترة.', { label: 'تراجع', run: () => updateDay(date, (d) => restoreSlot(d, original)) });
  };

  return (
    <>
      <PageTitle
        title="الجدول الزمني" subtitle={slots.length ? `${plural(slots.length, { one: 'فترة واحدة', two: 'فترتان', few: 'فترات', many: 'فترة' })} · ${formatShort(total)}` : 'وزّع يومك على ساعاته.'}
        action={<button type="button" className="btn btn-primary" onClick={() => add()}><LuPlus aria-hidden="true" />أضف فترة</button>}
      />
      {conflicts.length > 0 && (
        <div role="alert" className="rounded-2xl border border-bad/30 bg-bad-soft p-4 text-bad" data-testid="conflicts">
          <p className="flex items-center gap-2 font-bold"><LuTriangleAlert aria-hidden="true" />تعارض في الجدول ({conflicts.length})</p>
          <ul className="mt-1 list-disc ps-5 text-sm">
            {conflicts.map(({ a, b, overlap }) => (
              <li key={a.id + b.id}>
                <button type="button" className="text-start underline underline-offset-4" onClick={() => setForm(b)}>
                  «{slotName(a)}» و«{slotName(b)}» يتداخلان {formatShort(overlap)}
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}
      {slots.length > 0 && (
        <div className="flex flex-wrap gap-2 text-sm" aria-label="الوقت المجدول مقارنة بالمستهدف">
          {ACTIVITIES.map((a) => {
            const planned = slots.filter((s) => s.category === a.id).reduce((n, s) => n + slotDuration(s), 0);
            const { target } = day.activities[a.id];
            if (!planned && !target) return null;
            return (
              <span key={a.id} className="card flex items-center gap-2 !rounded-full px-3 py-1">
                <i className="size-2.5 rounded-full" style={{ background: colorOf(a.id) }} />{a.name}
                <span className={cx('tabular-nums', target > planned ? 'text-brand-strong' : 'text-muted')}>مجدول {formatShort(planned)}{target ? ` من ${formatShort(target)}` : ''}</span>
              </span>
            );
          })}
        </div>
      )}
      <Card
        title="يومي"
        subtitle="اضغط على ساعة فارغة للإضافة، أو على فترة لتعديلها. علامة الصح تضيف مدتها إلى المنجز."
        action={<Segmented label="طريقة العرض" value={view} onChange={setView} options={[['grid', 'مرئي'], ['list', 'قائمة']]} />}
      >
        {view === 'grid' ? (
          <Grid slots={slots} clashing={clashing} onEdit={setForm} onAdd={add} onToggle={toggle} nowMin={nowMin} future={date > today} />
        ) : slots.length ? (
          <ul className="m-0 flex list-none flex-col gap-2 p-0">
            {slots.map((s) => (
              <li key={s.id} className={cx('flex items-center gap-3 rounded-2xl border p-3', clashing.has(s.id) ? 'border-bad' : 'border-line')} data-testid="slot-row">
                <DoneButton slot={s} onToggle={toggle} disabled={date > today} />
                <div className="min-w-0 flex-1">
                  <p className={cx('break-words font-semibold', s.done && 'text-muted line-through')}><TimeRange start={s.start} end={s.end} /> · {slotName(s)}</p>
                  <div className="flex flex-wrap items-center gap-3">
                    <CategoryTag id={s.category} />
                    {clashing.has(s.id) && <span className="flex items-center gap-1 text-xs font-semibold text-bad"><LuTriangleAlert aria-hidden="true" />تعارض</span>}
                    {s.done && <span className="flex items-center gap-1 text-xs text-good"><LuCircleCheck aria-hidden="true" />منجزة</span>}
                  </div>
                </div>
                <button type="button" className="icon-btn" onClick={() => setForm(s)} aria-label={`تعديل ${slotName(s)}`}><LuPencil /></button>
                <button type="button" className="icon-btn hover:!text-bad" onClick={() => remove(s)} aria-label={`حذف ${slotName(s)}`}><LuTrash2 /></button>
              </li>
            ))}
          </ul>
        ) : (
          <Empty icon={LuClock} title="لا توجد فترات بعد">أضف أول فترة، مثل 08:00 إلى 09:00 للتعلم الذاتي.</Empty>
        )}
      </Card>
      {form && (
        <SlotForm slot={form} slots={slots} onClose={() => setForm(null)} onDelete={remove}
          onSave={(draft) => { updateDay(date, (d) => saveSlot(d, draft)); setForm(null); notify('حُفظت الفترة.'); }} />
      )}
    </>
  );
}
