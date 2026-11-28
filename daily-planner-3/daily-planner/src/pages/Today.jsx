import { useState } from 'react';
import { LuCalendarPlus, LuCheck, LuCircleCheck, LuFlame, LuPencil, LuPlay, LuTarget, LuTrophy } from 'react-icons/lu';
import NewDayDialog from '../components/NewDayDialog.jsx';
import { CATEGORY_ICONS } from '../components/icons.js';
import { Card, DurationInput, Progress, Ring, cx } from '../components/ui.jsx';
import { ACTIVITIES, GROUPS, categoryById, colorOf } from '../lib/categories.js';
import { withDemoData } from '../lib/demo.js';
import { addActual, hasContent, setActivity } from '../lib/model.js';
import { motivation } from '../lib/motivation.js';
import { recommendations } from '../lib/recommendations.js';
import { sortSlots } from '../lib/schedule.js';
import { dayStats, previousRecorded, streaks } from '../lib/stats.js';
import { daysCount, formatDayMonth, formatLongDate, formatShort, slotDuration, tasksCount, timeToMin } from '../lib/time.js';
import { useStore } from '../state/store.jsx';

/** شريط الأربع والعشرين ساعة: فترات اليوم وموضع اللحظة الحالية. */
function DayStrip({ slots, nowMin }) {
  return (
    <a href="#timeline" className="block" aria-label="فتح الجدول الزمني">
      <div className="relative h-4 overflow-hidden rounded-full bg-white/25">
        {sortSlots(slots).map((s) => (
          <span key={s.id} className="absolute inset-y-0.5 rounded-full bg-white" style={{ insetInlineStart: `${(timeToMin(s.start) / 1440) * 100}%`, width: `${(slotDuration(s) / 1440) * 100}%` }} />
        ))}
        {nowMin !== null && <span className="absolute inset-y-0 w-1 bg-ink" style={{ insetInlineStart: `calc(${(nowMin / 1440) * 100}% - 2px)` }} />}
      </div>
      <div className="mt-1 flex justify-between text-[11px] text-white tabular-nums">
        {['00', '06', '12', '18', '24'].map((h) => <span key={h}>{h}</span>)}
      </div>
    </a>
  );
}

function Hero({ stats }) {
  const { day, date, today, now } = useStore();
  return (
    <section className="overflow-hidden rounded-3xl bg-linear-to-bl from-[#c85205] to-[#a94003] p-5 text-white shadow-card sm:p-7">
      <div className="flex flex-wrap items-center justify-between gap-5">
        <div className="min-w-0 flex-1 basis-60">
          <p className="text-sm font-semibold text-white/90">{formatLongDate(date)}</p>
          <h1 className="mt-1 text-3xl font-bold sm:text-4xl">المخطط اليومي</h1>
          <p className="mt-1 text-lg">يوم جديد، فرصة جديدة للإنجاز.</p>
        </div>
        <a href="#tasks" className="flex items-center gap-4 rounded-2xl bg-white/12 p-3 pe-5" data-testid="hero-tasks">
          <Ring value={stats.tasksPct} size={96} stroke={9} track="rgb(255 255 255 / .25)" color="#fff" label="نسبة إنجاز مهام اليوم">
            <span className="text-2xl font-bold">{stats.tasksPct ?? 0}%</span>
          </Ring>
          <span className="leading-snug">
            <b className="block">إنجاز مهام اليوم</b>
            <span className="text-sm text-white/90">{stats.tasksTotal ? `${stats.tasksDone} من ${stats.tasksTotal} مكتملة` : 'لم تضف مهام بعد'}</span>
          </span>
        </a>
      </div>
      <div className="mt-5">
        <DayStrip slots={day.slots} nowMin={date === today ? now.getHours() * 60 + now.getMinutes() : null} />
      </div>
    </section>
  );
}

function Starter() {
  const { state, setState, day, date, today } = useStore();
  const [open, setOpen] = useState(false);
  if (hasContent(day) || date < today) return null;
  const hasHistory = Object.entries(state.days).some(([k, d]) => k < date && hasContent(d));
  const empty = !Object.values(state.days).some(hasContent);
  if (!hasHistory && !empty) return null;
  return (
    <div className="card flex flex-wrap items-center justify-between gap-3 p-4">
      <p className="min-w-0">
        <b className="block">{hasHistory ? 'يوم جديد وصفحة فارغة' : 'أول مرة هنا؟'}</b>
        <span className="text-sm text-muted">{hasHistory ? 'انسخ أهدافك ومهامك المعلقة بدل كتابتها من جديد.' : 'اكتب هدفك بالأسفل، أو استكشف التطبيق ببيانات تجريبية تحذفها متى شئت.'}</span>
      </p>
      {hasHistory ? (
        <button type="button" className="btn btn-primary" onClick={() => setOpen(true)}><LuCalendarPlus aria-hidden="true" />انسخ من يوم سابق</button>
      ) : (
        <button type="button" className="btn btn-soft" onClick={() => setState((s) => withDemoData(s, today))}>جرّب ببيانات تجريبية</button>
      )}
      {open && <NewDayDialog targetKey={date} onClose={() => setOpen(false)} />}
    </div>
  );
}

function Goal() {
  const { day, date, updateDay } = useStore();
  const [editing, setEditing] = useState(() => !day.goal.trim());
  const set = (patch) => updateDay(date, (d) => ({ ...d, ...patch }));
  const save = (e) => {
    e.preventDefault();
    if (!day.goal.trim()) return;
    set({ goal: day.goal.trim() });
    setEditing(false);
  };
  return (
    <Card>
      <div className="mb-3 flex items-center gap-2">
        <LuTarget className="size-5 text-brand" aria-hidden="true" />
        <h2 className="text-lg font-bold"><label htmlFor="goal">ما هو هدفك الرئيسي اليوم؟</label></h2>
      </div>
      {editing ? (
        <form onSubmit={save} className="flex flex-col gap-3">
          <textarea
            id="goal" rows={2} maxLength={500} className="field resize-y text-lg" placeholder="مثال: إنهاء وحدة البرمجة وتسليم واجب الرياضيات"
            value={day.goal} onChange={(e) => set({ goal: e.target.value, goalDone: false })}
            onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) save(e); }}
          />
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs text-muted">يُحفظ أثناء الكتابة.</span>
            <button type="submit" className="btn btn-primary" disabled={!day.goal.trim()}>اعتمد الهدف</button>
          </div>
        </form>
      ) : (
        <div className="flex flex-wrap items-start justify-between gap-3">
          <p className={cx('min-w-0 flex-1 basis-64 break-words text-xl font-bold sm:text-2xl', day.goalDone && 'text-good')} data-testid="goal-text">{day.goal}</p>
          <div className="flex gap-2">
            <button type="button" aria-pressed={day.goalDone} className={cx('btn', day.goalDone ? 'bg-good-soft text-good' : 'btn-soft')} onClick={() => set({ goalDone: !day.goalDone })}>
              <LuCheck aria-hidden="true" />{day.goalDone ? 'تحقق الهدف' : 'حققت الهدف؟'}
            </button>
            <button type="button" className="btn btn-ghost" onClick={() => setEditing(true)}><LuPencil aria-hidden="true" />تعديل</button>
          </div>
        </div>
      )}
    </Card>
  );
}

function Motivation({ stats }) {
  const { state, date, today } = useStore();
  const m = motivation(stats.overall ?? 0, stats.hasPlan, date);
  const streak = streaks(state.days, today);
  const done = stats.overall === 100;
  return (
    <Card className={cx('flex flex-col justify-center', done && '!border-good/40 !bg-good-soft')} data-testid="motivation">
      <div className="flex flex-wrap items-center gap-5">
        <Ring value={stats.overall} color={done ? 'var(--good)' : 'var(--brand)'} label="نسبة إنجاز اليوم">
          {done ? <LuTrophy className="mx-auto size-6 text-good" aria-hidden="true" /> : null}
          <span className="text-3xl font-bold tabular-nums" data-testid="overall">{stats.overall ?? 0}%</span>
          <span className="text-[11px] text-muted">إنجاز اليوم</span>
        </Ring>
        <div className="min-w-0 flex-1 basis-48">
          <h2 className="text-xl font-bold">{done ? 'أكملت يومك 100%' : m.title}</h2>
          <p className="text-muted">{m.message}</p>
          <p className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-sm">
            <span>المهام: <b>{stats.tasksTotal ? `${stats.tasksDone}/${stats.tasksTotal}` : '–'}</b></span>
            <span>ساعات الأهداف: <b>{stats.hoursPct === null ? '–' : `${stats.hoursPct}%`}</b></span>
          </p>
          <a href="#history" className="mt-2 inline-flex items-center gap-1.5 text-sm font-semibold text-brand-strong">
            <LuFlame aria-hidden="true" />
            {streak.current ? `استمرارية ${daysCount(streak.current, true)}` : 'ابدأ سلسلتك بإنجاز 50% اليوم'}
          </a>
        </div>
      </div>
    </Card>
  );
}

function FromYesterday() {
  const { state, date } = useStore();
  const previous = previousRecorded(state.days, date);
  if (!previous) return null;
  const tips = recommendations(previous, state.days).filter((r) => r.tone !== 'good').slice(0, 2);
  if (!tips.length && !previous.review.improve.trim()) return null;
  return (
    <Card title="خذ معك من يومك السابق" subtitle={formatDayMonth(previous.date)} data-testid="from-yesterday">
      {previous.review.improve.trim() && <p className="mb-3 rounded-xl bg-brand-soft p-3"><b>قررت أن تحسّن: </b>{previous.review.improve}</p>}
      <ul className="m-0 list-disc space-y-1.5 ps-5 text-sm">{tips.map((r) => <li key={r.id}>{r.title}</li>)}</ul>
    </Card>
  );
}

function ActivityCard({ item }) {
  const { state, date, today, updateDay, startTimer } = useStore();
  const Icon = CATEGORY_ICONS[item.id];
  const future = date > today;
  const running = state.timer?.category === item.id && state.timer.date === date;
  const done = item.target > 0 && item.remaining === 0;
  const set = (patch) => updateDay(date, (d) => setActivity(d, item.id, patch));
  return (
    <article className="card flex min-w-0 flex-col gap-3 p-4" data-testid={`activity-${item.id}`}>
      <div className="flex items-start gap-3">
        <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-cream" style={{ color: colorOf(item.id) }}><Icon className="size-5" aria-hidden="true" /></span>
        <div className="min-w-0 flex-1">
          <h4 className="m-0 text-base font-bold">{item.name}</h4>
          <p className="text-xs text-muted">{item.hint}</p>
        </div>
        {done ? <LuCircleCheck className="size-6 shrink-0 text-good" aria-label="اكتمل الهدف" /> : <b className="tabular-nums">{item.pct === null ? '' : `${item.pct}%`}</b>}
      </div>
      <div>
        <Progress value={item.pct} color={done ? 'var(--good)' : colorOf(item.id)} label={`تقدم ${item.name}`} />
        <p className="mt-1 text-xs text-muted">
          {!item.target ? (item.actual ? `سجلت ${formatShort(item.actual)} دون هدف محدد` : 'حدد وقتاً مستهدفاً')
            : done ? `اكتمل الهدف${item.extra ? ` وزدت ${formatShort(item.extra)}` : ''}`
            : `${formatShort(item.actual)} من ${formatShort(item.target)} · بقي ${formatShort(item.remaining)}`}
        </p>
      </div>
      <div className="grid grid-cols-1 gap-3 min-[420px]:grid-cols-2">
        <DurationInput label="الوقت المستهدف" value={item.target} onChange={(v) => set({ target: v })} />
        {!future && <DurationInput label="الوقت المنجز" value={item.actual} onChange={(v) => set({ actual: v })} />}
      </div>
      {!future && (
        <div className="mt-auto flex flex-wrap gap-2">
          {[15, 30].map((n) => (
            <button key={n} type="button" className="btn btn-ghost !px-3" aria-label={`أضف ${n} دقيقة إلى ${item.name}`} onClick={() => updateDay(date, (d) => addActual(d, item.id, n))}>
              <bdi dir="ltr">+{n}</bdi> د
            </button>
          ))}
          {date === today && (
            <button type="button" className="btn btn-soft ms-auto !px-3" disabled={!!state.timer} onClick={() => startTimer(item.id, date)}
              title={state.timer && !running ? `المؤقت يعمل على ${categoryById(state.timer.category).name}` : undefined}>
              <LuPlay aria-hidden="true" />{running ? 'يعمل الآن' : 'ابدأ المؤقت'}
            </button>
          )}
        </div>
      )}
    </article>
  );
}

export default function Today() {
  const { day } = useStore();
  const stats = dayStats(day);
  const openTasks = stats.tasksOpen;
  return (
    <>
      <Hero stats={stats} />
      <Starter />
      <Goal />
      <div className="grid gap-4 sm:gap-5 xl:grid-cols-2 xl:[&>:only-child]:col-span-2">
        <Motivation stats={stats} />
        <FromYesterday />
      </div>
      <div className="mt-2 flex flex-wrap items-end justify-between gap-2">
        <div>
          <h2 className="text-xl font-bold">توزيع ساعات اليوم</h2>
          <p className="text-sm text-muted">حدد المستهدف لكل نشاط، ثم سجّل ما أنجزته.</p>
        </div>
        <p className="text-sm" data-testid="hours-summary">المخطط <b>{formatShort(stats.planned)}</b> · المنجز <b>{formatShort(stats.actual)}</b></p>
      </div>
      {stats.planned > 1440 && <p role="alert" className="rounded-2xl bg-bad-soft p-3 text-sm text-bad">مجموع المستهدف أكبر من ساعات اليوم الأربع والعشرين. راجع الأوقات.</p>}
      {GROUPS.map((g) => (
        <section key={g.id} aria-label={g.title}>
          <h3 className="mb-2 font-bold text-brand-strong">{g.title}</h3>
          <div className={cx('grid gap-3 sm:gap-4', g.id === 'sport' ? 'md:grid-cols-2 xl:grid-cols-3' : 'md:grid-cols-2')}>
            {stats.items.filter((i) => ACTIVITIES.find((a) => a.id === i.id).group === g.id).map((item) => <ActivityCard key={item.id} item={item} />)}
          </div>
        </section>
      ))}
      <div className="grid gap-3 sm:grid-cols-3">
        <a href="#tasks" className="btn btn-ghost !py-3">مهامي ({openTasks ? `المتبقي: ${openTasks}` : tasksCount(stats.tasksTotal)})</a>
        <a href="#timeline" className="btn btn-ghost !py-3">الجدول الزمني</a>
        <a href="#report" className="btn btn-primary !py-3">تقرير نهاية اليوم</a>
      </div>
    </>
  );
}
