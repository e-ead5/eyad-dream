import { useState } from 'react';
import { LuCalendarPlus, LuCircleCheck, LuInfo, LuLightbulb, LuTrendingDown, LuTrendingUp, LuTriangleAlert } from 'react-icons/lu';
import ActivityTable from '../components/ActivityTable.jsx';
import NewDayDialog from '../components/NewDayDialog.jsx';
import { Card, Empty, PageTitle, Stars, Stat, cx } from '../components/ui.jsx';
import DonutChart from '../charts/DonutChart.jsx';
import PlanActualChart from '../charts/PlanActualChart.jsx';
import { hasContent } from '../lib/model.js';
import { recommendations } from '../lib/recommendations.js';
import { dayStats, periodStats, previousRecorded, recordedKeys } from '../lib/stats.js';
import { addDays, formatDayMonth, formatLongDate, formatShort, formatWords, pointsCount, tasksCount } from '../lib/time.js';
import { useStore } from '../state/store.jsx';

const NOTES = [
  ['well', 'ما الذي أنجزته بشكل جيد؟', 'إنجاز تفخر به، مهما كان صغيراً'],
  ['blockers', 'ما الذي منعني من تحقيق أهدافي؟', 'مشتتات، تعب، ظروف طارئة'],
  ['improve', 'ما الذي أريد تحسينه غداً؟', 'خطوة واحدة محددة. ستظهر لك في صفحة الغد'],
];

const TONES = {
  warn: { icon: LuTriangleAlert, box: 'bg-bad-soft', ink: 'text-bad', label: 'تنبيه' },
  tip: { icon: LuLightbulb, box: 'bg-brand-soft', ink: 'text-brand-strong', label: 'اقتراح' },
  good: { icon: LuCircleCheck, box: 'bg-good-soft', ink: 'text-good', label: 'إنجاز' },
};

function Delta({ value, format }) {
  if (value === null) return <span className="text-muted">–</span>;
  if (!Math.round(value)) return <span className="text-muted">دون تغيير</span>;
  const up = value > 0;
  const Icon = up ? LuTrendingUp : LuTrendingDown;
  return (
    <span className={cx('inline-flex items-center gap-1 font-semibold', up ? 'text-good' : 'text-bad')}>
      <Icon aria-hidden="true" />{up ? 'أعلى' : 'أقل'} بمقدار {format(Math.abs(Math.round(value)))}
    </span>
  );
}

function Comparison({ stats }) {
  const { state, date } = useStore();
  const prev = previousRecorded(state.days, date);
  if (!prev) return <Empty title="لا توجد أيام سابقة للمقارنة">بعد تسجيل يومين ستظهر المقارنة هنا.</Empty>;
  const p = dayStats(prev);
  const week = periodStats(state.days, addDays(date, -1), 7);
  const weekRows = week.recorded
    ? recordedKeys(state.days, addDays(date, -1)).filter((k) => k >= addDays(date, -7)).map((k) => dayStats(state.days[k]))
    : [];
  const weekDone = weekRows.length ? weekRows.reduce((n, s) => n + s.tasksDone, 0) / weekRows.length : null;
    const rows = [
    ['الساعات المنجزة', formatShort(stats.actual), formatShort(p.actual), stats.actual - p.actual, week.recorded ? formatShort(week.avgActual) : '–', week.recorded ? stats.actual - week.avgActual : null, formatShort],
    ['نسبة الإنجاز', stats.hasPlan ? `${stats.overall}%` : '–', p.hasPlan ? `${p.overall}%` : '–', stats.hasPlan && p.hasPlan ? stats.overall - p.overall : null, week.avgOverall === null ? '–' : `${week.avgOverall}%`, stats.hasPlan && week.avgOverall !== null ? stats.overall - week.avgOverall : null, pointsCount],
    ['المهام المكتملة', String(stats.tasksDone), String(p.tasksDone), stats.tasksDone - p.tasksDone, weekDone === null ? '–' : String(Math.round(weekDone * 10) / 10), weekDone === null ? null : stats.tasksDone - weekDone, (n) => tasksCount(n, true)],
  ];
  return (
    <div className="grid gap-3 md:grid-cols-3" data-testid="comparison">
      {rows.map(([label, mine, before, d1, avg, d2, format]) => (
        <div key={label} className="rounded-2xl border border-line p-3 text-sm">
          <p className="text-muted">{label}</p>
          <p className="text-2xl font-bold">{mine}</p>
          <p className="mt-2 text-muted">{formatDayMonth(prev.date)}: {before}</p>
          <p><Delta value={d1} format={format} /></p>
          <p className="mt-2 text-muted">متوسط 7 أيام سابقة: {avg}</p>
          <p><Delta value={d2} format={format} /></p>
        </div>
      ))}
    </div>
  );
}

export default function Report() {
  const { state, day, date, today, now, updateDay } = useStore();
  const [planning, setPlanning] = useState(false);
  const s = dayStats(day);
  const recs = recommendations(day, state.days);
  const lines = s.items.filter((i) => i.target || i.actual);
  const ongoing = date === today && now.getHours() >= state.settings.dayStartHour && now.getHours() < 18;
  const setReview = (patch) => updateDay(date, (d) => ({ ...d, review: { ...d.review, ...patch } }));
  const saved = recordedKeys(state.days, today).filter((k) => k !== date).reverse().slice(0, 7);

  return (
    <>
      <PageTitle title="تقرير نهاية اليوم" subtitle={formatLongDate(date)} />
      {date > today ? (
        <Empty title="هذا اليوم لم يبدأ بعد">يظهر التقرير عندما يحين موعده.</Empty>
      ) : !hasContent(day) ? (
        <Empty title="لا توجد بيانات لهذا اليوم">حدد أهدافك أو أضف مهامك من <a href="#today" className="font-semibold text-brand-strong underline">صفحة اليوم</a> ليُبنى التقرير تلقائياً.</Empty>
      ) : (
        <>
          {ongoing && (
            <p className="flex gap-2 rounded-2xl bg-surface p-3 text-sm text-muted card"><LuInfo className="mt-1 shrink-0 text-brand" aria-hidden="true" />يومك لم ينته بعد، وهذه قراءة أولية تتحدث مع كل تسجيل.</p>
          )}
          <Card title="ملخص الأداء">
            {day.goal && <p className="mb-4 break-words rounded-xl bg-cream p-3"><span className="text-sm text-muted">هدف اليوم · {day.goalDone ? 'تحقق' : 'لم يُعلَّم كمحقق'}</span><br /><b>{day.goal}</b></p>}
            <div className="grid grid-cols-2 gap-3 lg:grid-cols-4 [&>div]:!shadow-none">
              <Stat testId="r-planned" label="خططت لإنجاز" value={formatShort(s.planned)} />
              <Stat testId="r-actual" label="أنجزت فعلياً" value={formatShort(s.actual)} tone="brand" />
              <Stat testId="r-pct" label="تحقيق أهداف الساعات" value={s.hoursPct === null ? '–' : `${s.hoursPct}%`} tone="brand" hint={s.hasPlan ? `الإنجاز الإجمالي مع المهام ${s.overall}%` : undefined} />
              <Stat testId="r-tasks" label="المهام" value={`${s.tasksDone} / ${s.tasksTotal}`} hint={`${s.tasksDone} مكتملة · ${s.tasksOpen} غير مكتملة`} />
            </div>
            <div className="mt-3 grid gap-3 sm:grid-cols-2">
              <div className="rounded-2xl bg-good-soft p-3" data-testid="r-invested">
                <p className="text-sm text-muted">استثمرت أكبر وقت في</p>
                <p className="text-lg font-bold">{s.invested ? s.invested.name : 'لم يُسجل وقت'}</p>
                {s.invested && <p className="text-sm">{formatWords(s.invested.actual)}</p>}
              </div>
              <div className="rounded-2xl bg-bad-soft p-3" data-testid="r-lacking">
                <p className="text-sm text-muted">قصّرت في</p>
                <p className="text-lg font-bold">{s.lacking ? s.lacking.name : s.planned ? 'لا تقصير، أهدافك مكتملة' : 'لا توجد أهداف زمنية'}</p>
                {s.lacking && <p className="text-sm">ينقصه {formatWords(s.lacking.remaining)}</p>}
              </div>
            </div>
          </Card>

          <Card title="تحليل الوقت" subtitle="الخطة مقابل الواقع لكل نشاط">
            {lines.length ? (
              <>
                <ul className="m-0 mb-5 list-none space-y-1 p-0" data-testid="r-lines">
                  {lines.map((i) => <li key={i.id}><b>{i.name}:</b> المخطط {formatWords(i.target)}، المنجز {formatWords(i.actual)}.</li>)}
                </ul>
                <div className="grid items-start gap-6 xl:grid-cols-2">
                  <PlanActualChart items={s.items} />
                  <div><h3 className="mb-3 text-sm font-bold">أين ذهب وقتك؟</h3><DonutChart data={s.items.map((i) => ({ id: i.id, name: i.name, value: i.actual }))} centerLabel="الوقت المنجز" /></div>
                </div>
                <div className="mt-5"><ActivityTable items={lines} /></div>
              </>
            ) : <Empty title="لم تحدد أوقاتاً لهذا اليوم" />}
          </Card>

          <Card title="مقارنة بالأيام السابقة"><Comparison stats={s} /></Card>

          <Card title="تقييم اليوم" subtitle="تُحفظ إجابتك تلقائياً">
            <p className="mb-2 font-semibold">كيف تقيّم يومك اليوم؟</p>
            <Stars value={day.review.rating} onChange={(rating) => setReview({ rating })} />
            <div className="mt-4 grid gap-3 lg:grid-cols-3">
              {NOTES.map(([key, label, placeholder]) => (
                <label key={key} className="flex min-w-0 flex-col">
                  <span className="mb-1 text-sm font-semibold">{label}</span>
                  <textarea id={`review-${key}`} rows={4} maxLength={2000} className="field flex-1 resize-y" placeholder={placeholder} value={day.review[key]} onChange={(e) => setReview({ [key]: e.target.value })} />
                </label>
              ))}
            </div>
          </Card>

          <Card title="توصيات الغد" subtitle="مستخرجة من أرقام هذا اليوم والأيام السبعة الأخيرة">
            {recs.length ? (
              <ul className="m-0 grid list-none gap-2 p-0" data-testid="recommendations">
                {recs.map((r) => {
                  const t = TONES[r.tone];
                  return (
                    <li key={r.id} data-rec={r.id} className={cx('flex gap-3 rounded-2xl p-3', t.box)}>
                      <t.icon className={cx('mt-1 size-5 shrink-0', t.ink)} aria-label={t.label} />
                      <div className="min-w-0"><p className="break-words font-bold">{r.title}</p>{r.detail && <p className="break-words text-sm text-muted">{r.detail}</p>}</div>
                    </li>
                  );
                })}
              </ul>
            ) : <Empty title="لا توصيات بعد">سجّل أهدافك ووقتك لتظهر اقتراحات مبنية عليها.</Empty>}
            {date >= addDays(today, -1) && (
              <button type="button" className="btn btn-primary mt-4 w-full !py-3" onClick={() => setPlanning(true)}><LuCalendarPlus aria-hidden="true" />خطّط ليوم الغد</button>
            )}
          </Card>
        </>
      )}
      {saved.length > 0 && (
        <Card title="تقارير محفوظة" action={<a href="#history" className="btn btn-ghost">كل السجل</a>}>
          <SavedList keys={saved} />
        </Card>
      )}
      {planning && <NewDayDialog sourceKey={date} targetKey={date === today ? addDays(today, 1) : today} onClose={() => setPlanning(false)} />}
    </>
  );
}

export function SavedList({ keys, withEdit }) {
  const { state, setDate } = useStore();
  const open = (k, page) => { setDate(k); window.location.hash = page; };
  return (
    <ul className="m-0 grid list-none gap-2 p-0 md:grid-cols-2">
      {keys.map((k) => {
        const d = state.days[k];
        const s = dayStats(d);
        return (
          <li key={k} className="flex items-center gap-2 rounded-2xl border border-line p-2" data-testid="saved-report">
            <button type="button" className="flex min-w-0 flex-1 items-center gap-3 rounded-xl p-1 text-start hover:bg-cream" onClick={() => { open(k, 'report'); window.scrollTo(0, 0); }}>
              <b className="grid h-11 w-14 shrink-0 place-items-center rounded-xl bg-brand-soft text-sm text-brand-strong tabular-nums">{s.hasPlan ? `${s.overall}%` : '–'}</b>
              <span className="min-w-0">
                <b className="block text-sm">{formatLongDate(k)}</b>
                <span className="block truncate text-xs text-muted">{formatShort(s.actual)} منجزة · مهام {s.tasksDone}/{s.tasksTotal}{d.review.rating ? ` · ${d.review.rating} من 5 نجوم` : ''}{d.demo ? ' · تجريبي' : ''}</span>
              </span>
            </button>
            {withEdit && <button type="button" className="btn btn-ghost !px-3" onClick={() => open(k, 'today')} aria-label={`تعديل يوم ${formatDayMonth(k)}`}>تعديل</button>}
          </li>
        );
      })}
    </ul>
  );
}
