import { useState } from 'react';
import ActivityTable from '../components/ActivityTable.jsx';
import { Card, PageTitle, Progress, Segmented, Stat } from '../components/ui.jsx';
import DonutChart from '../charts/DonutChart.jsx';
import PlanActualChart from '../charts/PlanActualChart.jsx';
import { colorOf } from '../lib/categories.js';
import { dayStats } from '../lib/stats.js';
import { formatShort } from '../lib/time.js';
import { useStore } from '../state/store.jsx';

export default function Dashboard() {
  const { day } = useStore();
  const [mode, setMode] = useState('actual');
  const s = dayStats(day);
  return (
    <>
      <PageTitle title="لوحة متابعة الإنجاز" subtitle="تتحدث الأرقام فور تسجيل أي وقت أو مهمة." />
      {day.goal && <div className="card border-s-0 p-4"><span className="text-sm text-muted">هدف اليوم{day.goalDone ? ' · تحقق' : ''}</span><p className="break-words text-lg font-bold">{day.goal}</p></div>}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat testId="stat-planned" label="الساعات المخطط لها" value={formatShort(s.planned)} />
        <Stat testId="stat-actual" label="الساعات المنجزة" value={formatShort(s.actual)} tone="brand" />
        <Stat testId="stat-remaining" label="المتبقي من أهداف اليوم" value={formatShort(s.remaining)} />
        <Stat testId="stat-overall" label="نسبة الإنجاز الإجمالية" value={`${s.overall ?? 0}%`} tone={s.overall === 100 ? 'good' : 'brand'} hint="متوسط نسبة الساعات ونسبة المهام" />
      </div>
      <div className="grid items-start gap-4 sm:gap-5 xl:grid-cols-2">
        <Card title="المخطط مقابل الفعلي"><PlanActualChart items={s.items} /></Card>
        <Card title="توزيع الوقت بين الأنشطة" action={<Segmented label="نوع التوزيع" value={mode} onChange={setMode} options={[['actual', 'المنجز'], ['target', 'المخطط']]} />}>
          <DonutChart data={s.items.map((i) => ({ id: i.id, name: i.name, value: i[mode] }))} centerLabel={mode === 'actual' ? 'الوقت المنجز' : 'الوقت المخطط'} />
        </Card>
      </div>
      <Card title="تقدم كل نشاط">
        <ul className="m-0 mb-5 grid list-none gap-3 p-0 md:grid-cols-2">
          {s.items.map((i) => (
            <li key={i.id}>
              <div className="mb-1 flex justify-between gap-2 text-sm"><b>{i.name}</b><span className="text-muted">{i.target ? `${i.pct}% · بقي ${formatShort(i.remaining)}` : 'بلا هدف'}</span></div>
              <Progress value={i.pct} color={colorOf(i.id)} label={i.name} />
            </li>
          ))}
        </ul>
        <ActivityTable items={s.items} />
      </Card>
    </>
  );
}
