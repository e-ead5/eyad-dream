import { useState } from 'react';
import { LuHistory } from 'react-icons/lu';
import { Card, Empty, PageTitle, Segmented, Stat } from '../components/ui.jsx';
import Heatmap from '../charts/Heatmap.jsx';
import TrendChart from '../charts/TrendChart.jsx';
import WeeklyBars from '../charts/WeeklyBars.jsx';
import { colorOf } from '../lib/categories.js';
import { STREAK_THRESHOLD, avg, dailySeries, periodStats, recordedKeys, streaks, weeklySeries } from '../lib/stats.js';
import { addDays, daysCount, formatDayMonth, formatNumericDate, formatShort, formatWeekday, pointsCount } from '../lib/time.js';
import { useStore } from '../state/store.jsx';
import { SavedList } from './Report.jsx';

export default function History() {
  const { state, today, setDate } = useStore();
  const [range, setRange] = useState('14');
  const [limit, setLimit] = useState(14);
  const keys = recordedKeys(state.days, today);
  if (!keys.length)
    return (
      <>
        <PageTitle title="السجل والتطور" />
        <Empty icon={LuHistory} title="سجلك فارغ حتى الآن">كل يوم تسجله يُحفظ هنا تلقائياً مع تقريره.</Empty>
      </>
    );

  const streak = streaks(state.days, today);
  const week = periodStats(state.days, today, 7);
  const before = periodStats(state.days, addDays(today, -7), 7);
  const month = periodStats(state.days, today, 30);
  const weeks = weeklySeries(state.days, today, 8);
  const lastWeeks = weeks.slice(-4).filter((w) => w.recorded);
  const points = range === 'weeks'
    ? weeks.map((w) => ({ key: w.key, label: formatNumericDate(w.key), title: `أسبوع ${formatDayMonth(w.key)}`, value: w.overall, detail: `${formatShort(w.actual)} في ${daysCount(w.recorded, true)}` }))
    : dailySeries(state.days, today, Number(range)).map((d) => ({ key: d.key, label: formatNumericDate(d.key), title: `${formatWeekday(d.key)} ${formatDayMonth(d.key)}`, value: d.overall, detail: `${formatShort(d.actual)} من ${formatShort(d.planned)}` }));
  const blockers = [...keys].reverse().filter((k) => state.days[k].review.blockers.trim()).slice(0, 5);
  const diff = week.avgOverall !== null && before.avgOverall !== null ? week.avgOverall - before.avgOverall : null;

  return (
    <>
      <PageTitle title="السجل والتطور" subtitle={`${daysCount(keys.length)} في سجلك`} />
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat testId="h-streak" label="الاستمرارية الحالية" value={daysCount(streak.current)} tone="brand" hint={`أيام متتالية بإنجاز ${STREAK_THRESHOLD}% فأكثر`} />
        <Stat testId="h-longest" label="أطول سلسلة" value={daysCount(streak.longest)} />
        <Stat testId="h-weekly" label="متوسط ساعات الأسبوع" value={formatShort(avg(lastWeeks.map((w) => w.actual)))} hint="متوسط مجموع آخر 4 أسابيع، ومنها الحالي" />
        <Stat testId="h-avg" label="متوسط الإنجاز · 7 أيام" value={week.avgOverall === null ? '–' : `${week.avgOverall}%`} tone="brand"
          hint={diff === null ? `${formatShort(week.avgActual)} يومياً` : `${diff > 0 ? 'ارتفع' : diff < 0 ? 'انخفض' : 'ثابت'}${diff ? ` بمقدار ${pointsCount(Math.abs(diff))}` : ''} عن الأسبوع السابق · ${formatShort(week.avgActual)} يومياً`} />
      </div>

      <Card title="تطور نسبة الإنجاز" action={<Segmented label="المدة" value={range} onChange={setRange} options={[['14', '14 يوماً'], ['30', '30 يوماً'], ['weeks', 'أسابيع']]} />}>
        <TrendChart points={points} />
      </Card>

      <div className="grid items-start gap-4 sm:gap-5 xl:grid-cols-2">
        <Card title="خريطة الاستمرارية" subtitle="آخر 5 أسابيع. اضغط على يوم لفتح تقريره.">
          <Heatmap days={state.days} today={today} onPick={(k) => { setDate(k); window.location.hash = 'report'; }} />
        </Card>
        <Card title="الساعات المنجزة أسبوعياً" subtitle="مجموع كل أسبوع، يبدأ يوم الأحد">
          <WeeklyBars weeks={weeks} />
        </Card>
      </div>

      <Card title="أين يذهب وقتك؟" subtitle="آخر 30 يوماً">
        <div className="mb-4 grid gap-3 sm:grid-cols-2">
          <div className="rounded-2xl bg-good-soft p-3" data-testid="h-best">
            <p className="text-sm text-muted">أكثر الفئات تقدماً</p>
            <p className="text-lg font-bold">{month.best ? month.best.name : '–'}</p>
            {month.best && <p className="text-sm">حققت {month.best.pct}% من وقتها المخطط</p>}
          </div>
          <div className="rounded-2xl bg-bad-soft p-3" data-testid="h-worst">
            <p className="text-sm text-muted">أكثر الفئات إهمالاً</p>
            <p className="text-lg font-bold">{month.worst ? month.worst.name : '–'}</p>
            {month.worst ? <p className="text-sm">حققت {month.worst.pct}%، وفاتك {formatShort(month.worst.missed)}</p> : <p className="text-sm">تظهر عندما تتفاوت الفئات.</p>}
          </div>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full min-w-96 border-collapse text-sm tabular-nums">
            <thead>
              <tr className="border-b border-line text-muted">
                {['النشاط', 'المنجز', 'تحقيق الخطة', 'آخر 7 أيام', 'الـ7 السابقة'].map((h, i) => <th key={h} className={`py-2 font-semibold ${i ? 'text-center' : 'text-start'}`}>{h}</th>)}
              </tr>
            </thead>
            <tbody>
              {month.byCategory.map((c, i) => (
                <tr key={c.id} className="border-b border-line last:border-0">
                  <th scope="row" className="py-2 text-start font-semibold"><span className="flex items-center gap-2"><i className="size-2.5 shrink-0 rounded-full" style={{ background: colorOf(c.id) }} />{c.name}</span></th>
                  <td className="text-center">{formatShort(c.actual)}</td>
                  <td className="text-center">{c.pct === null ? '–' : `${c.pct}%`}</td>
                  <td className="text-center">{formatShort(week.byCategory[i].actual)}</td>
                  <td className="text-center">{before.recorded ? formatShort(before.byCategory[i].actual) : '–'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>

      {blockers.length > 0 && (
        <Card title="ما الذي يعطلك؟" subtitle="آخر ما كتبته في تقاريرك">
          <ul className="m-0 list-none space-y-2 p-0">
            {blockers.map((k) => <li key={k} className="flex flex-wrap gap-x-3 rounded-xl bg-cream px-3 py-2"><span className="text-sm text-muted">{formatDayMonth(k)}</span><span className="min-w-0 break-words">{state.days[k].review.blockers}</span></li>)}
          </ul>
        </Card>
      )}

      <Card title="تقارير الأيام">
        <SavedList keys={[...keys].reverse().slice(0, limit)} withEdit />
        {keys.length > limit && <button type="button" className="btn btn-ghost mt-3 w-full" onClick={() => setLimit(limit + 30)}>عرض أيام أقدم</button>}
      </Card>
    </>
  );
}
