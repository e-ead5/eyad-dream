import { useEffect, useState } from 'react';
import { LuChartColumn, LuChevronLeft, LuChevronRight, LuClipboardCheck, LuClock, LuHistory, LuListChecks, LuSettings, LuSun, LuCalendarPlus } from 'react-icons/lu';
import NewDayDialog from './components/NewDayDialog.jsx';
import TimerBar from './components/Timer.jsx';
import { Confirm, cx } from './components/ui.jsx';
import { addDays, formatLongDate } from './lib/time.js';
import { withoutDemoData } from './lib/demo.js';
import { hasContent } from './lib/model.js';
import { useStore } from './state/store.jsx';
import Today from './pages/Today.jsx';
import Tasks from './pages/Tasks.jsx';
import Timeline from './pages/Timeline.jsx';
import Dashboard from './pages/Dashboard.jsx';
import Report from './pages/Report.jsx';
import History from './pages/History.jsx';
import Data from './pages/Data.jsx';

const PAGES = [
  { id: 'today', label: 'اليوم', icon: LuSun, view: Today },
  { id: 'tasks', label: 'المهام', icon: LuListChecks, view: Tasks },
  { id: 'timeline', label: 'الجدول', icon: LuClock, view: Timeline },
  { id: 'dashboard', label: 'المتابعة', icon: LuChartColumn, view: Dashboard },
  { id: 'report', label: 'التقرير', long: 'تقرير نهاية اليوم', icon: LuClipboardCheck, view: Report },
  { id: 'history', label: 'السجل', long: 'السجل والتطور', icon: LuHistory, view: History },
  { id: 'data', label: 'البيانات', long: 'البيانات والإعدادات', icon: LuSettings, view: Data },
];

const pageFromHash = () => PAGES.find((p) => p.id === window.location.hash.slice(1))?.id || 'today';

function useRoute() {
  const [page, setPage] = useState(pageFromHash);
  useEffect(() => {
    const onChange = () => {
      setPage(pageFromHash());
      window.scrollTo(0, 0);
    };
    window.addEventListener('hashchange', onChange);
    return () => window.removeEventListener('hashchange', onChange);
  }, []);
  return page;
}

function DateBar({ onNewDay }) {
  const { date, today, setDate } = useStore();
  const max = addDays(today, 7);
  return (
    <div className="flex flex-wrap items-center justify-between gap-2">
      <div className="card flex max-w-full items-center gap-1 !rounded-2xl p-1">
        <button type="button" className="icon-btn" onClick={() => setDate(addDays(date, -1))} aria-label="اليوم السابق"><LuChevronRight /></button>
        <label className="relative min-w-0 px-1 text-center">
          <span className="block truncate text-sm font-semibold" data-testid="active-date">{formatLongDate(date)}</span>
          <input
            type="date" value={date} max={max} aria-label="اختر تاريخاً"
            onChange={(e) => e.target.value && e.target.value <= max && setDate(e.target.value)}
            onClick={(e) => { try { e.target.showPicker(); } catch { /* غير مدعوم */ } }}
            className="absolute inset-0 w-full cursor-pointer opacity-0"
          />
        </label>
        <button type="button" className="icon-btn" onClick={() => setDate(addDays(date, 1))} disabled={date >= max} aria-label="اليوم التالي"><LuChevronLeft /></button>
      </div>
      <button type="button" className="btn btn-soft" onClick={onNewDay}><LuCalendarPlus aria-hidden="true" />بدء يوم جديد</button>
    </div>
  );
}

function Banners() {
  const { state, setState, date, today, setDate, problem } = useStore();
  const demo = Object.values(state.days).some((d) => d.demo);
  const [asking, setAsking] = useState(false);
  return (
    <>
      {problem === 'blocked' && (
        <p role="alert" className="rounded-2xl bg-bad-soft p-3 text-sm text-bad">المتصفح يمنع الحفظ، لذلك لن تبقى بياناتك بعد إغلاق الصفحة. تأكد من السماح بتخزين المواقع ولا تستخدم التصفح الخاص.</p>
      )}
      {problem === 'corrupt' && (
        <p role="alert" className="rounded-2xl bg-bad-soft p-3 text-sm text-bad">تعذرت قراءة البيانات المحفوظة. احتفظنا بنسخة منها في المتصفح وبدأنا من جديد. يمكنك استيراد نسخة احتياطية من صفحة البيانات.</p>
      )}
      {date !== today && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-brand/40 bg-brand-soft px-4 py-2.5 text-sm" data-testid="other-day">
          <span>أنت تعرض {date > today ? 'يوماً قادماً' : 'يوماً سابقاً'}. أي تعديل يُحفظ فيه.</span>
          <button type="button" className="btn btn-primary !py-1.5" onClick={() => setDate(today)}>العودة إلى اليوم</button>
        </div>
      )}
      {demo && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-dashed border-brand/50 bg-surface px-4 py-2.5 text-sm" data-testid="demo-banner">
          <span>تشاهد بيانات تجريبية وليست بياناتك.</span>
          <button type="button" className="btn btn-ghost !py-1.5" onClick={() => setAsking(true)}>حذف البيانات التجريبية</button>
        </div>
      )}
      {asking && (
        <Confirm title="حذف البيانات التجريبية؟" confirmLabel="احذفها" danger onClose={() => setAsking(false)} onConfirm={() => setState(withoutDemoData)}>
          ستُحذف الأيام التجريبية وأي تعديل أجريته عليها. أيامك الأخرى تبقى كما هي.
        </Confirm>
      )}
    </>
  );
}

function Toast() {
  const { toast, closeToast } = useStore();
  return (
    <div aria-live="polite">
      {toast && (
        <div key={toast.id} className="rise pointer-events-auto flex items-center justify-between gap-3 rounded-2xl border border-line bg-surface px-4 py-2.5 text-sm shadow-xl" data-testid="toast">
          <span>{toast.message}</span>
          {toast.action && (
            <button type="button" className="btn btn-soft !py-1" onClick={() => { toast.action.run(); closeToast(); }}>{toast.action.label}</button>
          )}
        </div>
      )}
    </div>
  );
}

export default function App() {
  const page = useRoute();
  const { state, date, today } = useStore();
  const [newDay, setNewDay] = useState(false);
  const current = PAGES.find((p) => p.id === page);
  const View = current.view;

  return (
    <div className="min-h-dvh lg:flex">
      <aside className="sticky top-[env(safe-area-inset-top,0px)] hidden h-dvh w-64 shrink-0 flex-col gap-1 border-e border-line bg-surface p-4 lg:flex">
        <a href="#today" className="mb-5 flex items-center gap-3 px-2">
          <span className="grid size-11 place-items-center rounded-2xl bg-brand text-white"><LuSun className="size-6" aria-hidden="true" /></span>
          <span className="text-lg font-bold">المخطط اليومي</span>
        </a>
        <nav aria-label="أقسام التطبيق" className="flex flex-col gap-1">
          {PAGES.map(({ id, label, long, icon: Icon }) => (
            <a
              key={id} href={`#${id}`} aria-current={page === id ? 'page' : undefined}
              className={cx('flex items-center gap-3 rounded-xl px-3 py-2.5 font-semibold transition-colors', page === id ? 'bg-brand-soft text-brand-strong' : 'text-muted hover:bg-cream hover:text-ink')}
            >
              <Icon className="size-5" aria-hidden="true" />
              {long || label}
            </a>
          ))}
        </nav>
        <p className="mt-auto px-2 text-xs text-muted">بياناتك محفوظة في هذا المتصفح. خذ نسخة احتياطية من صفحة البيانات بين حين وآخر.</p>
      </aside>

      <div className="min-w-0 flex-1">
        <header className="flex items-center justify-between gap-3 pt-3 pe-[max(16px,env(safe-area-inset-right,0px))] ps-[max(16px,env(safe-area-inset-left,0px))] lg:hidden">
          <a href="#today" className="flex items-center gap-2 font-bold">
            <span className="grid size-9 place-items-center rounded-xl bg-brand text-white"><LuSun className="size-5" aria-hidden="true" /></span>
            المخطط اليومي
          </a>
          <a href="#data" className="icon-btn" aria-label="البيانات والإعدادات"><LuSettings className="size-5" /></a>
        </header>
        <main className="mx-auto flex w-full max-w-6xl flex-col gap-4 py-4 pe-[max(16px,env(safe-area-inset-right,0px))] ps-[max(16px,env(safe-area-inset-left,0px))] pb-44 sm:gap-5 lg:px-8 lg:py-6 lg:pb-28">
          {!['history', 'data'].includes(page) && <DateBar onNewDay={() => setNewDay(true)} />}
          <Banners />
          <div key={`${page}-${date}`} className="rise flex min-w-0 flex-col gap-4 sm:gap-5">
            <View />
          </div>
        </main>
      </div>

      <div className="pointer-events-none fixed inset-x-0 bottom-[calc(4.6rem+env(safe-area-inset-bottom,0px))] z-30 mx-auto flex max-w-md flex-col gap-2 px-4 lg:bottom-5">
        <Toast />
        <div className="pointer-events-auto"><TimerBar /></div>
      </div>

      <nav aria-label="أقسام التطبيق" className="fixed inset-x-0 bottom-0 z-20 grid grid-cols-6 border-t border-line bg-surface pb-[env(safe-area-inset-bottom,0px)] pe-[env(safe-area-inset-right,0px)] ps-[env(safe-area-inset-left,0px)] lg:hidden">
        {PAGES.slice(0, 6).map(({ id, label, icon: Icon }) => (
          <a key={id} href={`#${id}`} aria-current={page === id ? 'page' : undefined}
            className={cx('flex min-w-0 flex-col items-center gap-0.5 py-2.5 text-[11px] font-semibold', page === id ? 'text-brand-strong' : 'text-muted')}>
            <Icon className="size-5" aria-hidden="true" />
            {label}
          </a>
        ))}
      </nav>
      {newDay && <NewDayDialog targetKey={date > today ? date : hasContent(state.days[today]) ? addDays(today, 1) : today} onClose={() => setNewDay(false)} />}
    </div>
  );
}
