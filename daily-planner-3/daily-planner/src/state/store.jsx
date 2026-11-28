// الحالة العامة: الحفظ التلقائي، تغيّر التاريخ، المؤقت، والتنبيهات.
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { addActual, createDay } from '../lib/model.js';
import { loadState, parseState, saveState, STORAGE_KEY } from '../lib/storage.js';
import { todayKey } from '../lib/time.js';

const StoreContext = createContext(null);
export const useStore = () => useContext(StoreContext);

export function StoreProvider({ children }) {
  const [initial] = useState(() => loadState());
  const [state, setState] = useState(initial.state);
  const [problem, setProblem] = useState(initial.problem);
  const [now, setNow] = useState(() => new Date());
  const [selected, setSelected] = useState(null);
  const [toast, setToast] = useState(null);
  const untouched = useRef(initial.state);

  // حفظ فوري عند كل تغيير (باستثناء ما وصل من نافذة أخرى)
  useEffect(() => {
    if (state === untouched.current) return;
    setProblem(saveState(state) ? '' : 'blocked');
  }, [state]);

  // مزامنة النوافذ المفتوحة حتى لا تمحو إحداها تغييرات الأخرى
  useEffect(() => {
    const onStorage = (e) => {
      if (e.key !== STORAGE_KEY && e.key !== null) return;
      try {
        const next = e.newValue ? parseState(e.newValue) : loadState().state;
        untouched.current = next;
        setState(next);
      } catch {
        /* قيمة غير صالحة من نافذة أخرى */
      }
    };
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, []);

  const running = !!state.timer;
  useEffect(() => {
    const tick = () => setNow(new Date());
    const id = setInterval(tick, running ? 1000 : 10_000);
    window.addEventListener('focus', tick);
    document.addEventListener('visibilitychange', tick);
    return () => {
      clearInterval(id);
      window.removeEventListener('focus', tick);
      document.removeEventListener('visibilitychange', tick);
    };
  }, [running]);

  const today = todayKey(now, state.settings.dayStartHour);
  const date = selected && selected !== today ? selected : today;

  const notify = useCallback((message, action) => setToast({ id: Date.now() + Math.random(), message, action }), []);
  useEffect(() => {
    if (!toast) return;
    const id = setTimeout(() => setToast(null), toast.action ? 7000 : 3500);
    return () => clearTimeout(id);
  }, [toast]);

  // الانتقال إلى يوم جديد: من يراجع تقريره عند منتصف الليل يبقى عليه
  const lastToday = useRef(today);
  useEffect(() => {
    const previous = lastToday.current;
    if (previous === today) return;
    lastToday.current = today;
    if (selected) {
      // يوم خُطط له مسبقاً صار هو اليوم: نعود لمتابعة التاريخ تلقائياً
      if (selected === today) setSelected(null);
      return;
    }
    if (today < previous) return; // تغيّر إعداد بداية اليوم
    if (window.location.hash === '#report') {
      setSelected(previous);
      notify('بدأ يوم جديد. ما زلت تعرض تقرير اليوم السابق.', { label: 'انتقل لليوم', run: () => setSelected(null) });
    } else notify('بدأ يوم جديد. بيانات الأمس محفوظة في السجل.');
  }, [today, selected, notify]);

  /** تعديل يوم محدد عبر دالة نقية؛ يُنشأ اليوم عند أول تعديل فقط. */
  const updateDay = useCallback(
    (key, change) =>
      setState((s) => {
        const day = s.days[key] || createDay(key);
        const next = change(day);
        return next === day ? s : { ...s, days: { ...s.days, [key]: next } };
      }),
    [],
  );

  const startTimer = useCallback((category, key) => {
    setState((s) => (s.timer ? s : { ...s, timer: { category, date: key, startedAt: Date.now() } }));
    setNow(new Date());
  }, []);

  /** يوقف المؤقت ويضيف الدقائق لليوم الذي بدأ فيه. */
  const stopTimer = useCallback((minutes) => {
    setState((s) => {
      if (!s.timer) return s;
      const { category, date: key } = s.timer;
      const day = s.days[key] || createDay(key);
      return { ...s, timer: null, days: minutes > 0 ? { ...s.days, [key]: addActual(day, category, minutes) } : s.days };
    });
  }, []);

  const value = useMemo(
    () => ({
      state,
      setState,
      problem,
      now,
      today,
      date,
      day: state.days[date] || createDay(date),
      setDate: (key) => setSelected(key === today ? null : key),
      updateDay,
      startTimer,
      stopTimer,
      toast,
      notify,
      closeToast: () => setToast(null),
    }),
    [state, problem, now, today, date, updateDay, startTimer, stopTimer, toast, notify],
  );

  return <StoreContext.Provider value={value}>{children}</StoreContext.Provider>;
}
