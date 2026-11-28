// نموذج البيانات والعمليات عليه. كل الدوال نقية: تأخذ يوماً وتعيد نسخة جديدة.
import { ACTIVITY_IDS, ALL_CATEGORIES, PRIORITIES } from './categories.js';
import { isValidKey, isValidTime, slotDuration, timeToMin, slotEnd } from './time.js';

export const DATA_VERSION = 1;
export const MAX_DAY_MIN = 1440;

export const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
export const clampMin = (v) => Math.min(MAX_DAY_MIN, Math.max(0, Math.round(Number(v) || 0)));

export const emptyActivities = () => Object.fromEntries(ACTIVITY_IDS.map((id) => [id, { target: 0, actual: 0 }]));
export const emptyReview = () => ({ rating: 0, well: '', blockers: '', improve: '' });

export const createDay = (date) => ({
  date,
  goal: '',
  goalDone: false,
  activities: emptyActivities(),
  tasks: [],
  slots: [],
  review: emptyReview(),
  demo: false,
});

export const emptyState = () => ({
  version: DATA_VERSION,
  days: {},
  settings: { dayStartHour: 0 },
  timer: null,
});

const str = (v, max = 2000) => (typeof v === 'string' ? v.slice(0, max) : '');
const obj = (v) => (v && typeof v === 'object' && !Array.isArray(v) ? v : {});
const catId = (v) => (ALL_CATEGORIES.some((c) => c.id === v) ? v : 'other');

/** يُصلح أي يوم قادم من التخزين أو من ملف مستورد. */
export function normalizeDay(raw, date) {
  const r = obj(raw);
  const day = createDay(date);
  day.goal = str(r.goal, 500);
  day.goalDone = !!r.goalDone;
  day.demo = !!r.demo;
  for (const id of ACTIVITY_IDS) {
    const a = obj(obj(r.activities)[id]);
    day.activities[id] = { target: clampMin(a.target), actual: clampMin(a.actual) };
  }
  day.tasks = (Array.isArray(r.tasks) ? r.tasks : [])
    .map(obj)
    .filter((t) => str(t.title).trim())
    .map((t) => ({
      id: str(t.id, 60) || uid(),
      title: str(t.title, 300),
      category: catId(t.category),
      estimate: clampMin(t.estimate),
      priority: PRIORITIES.some((p) => p.id === t.priority) ? t.priority : 'medium',
      done: !!t.done,
      createdAt: Number(t.createdAt) || 0,
    }));
  day.slots = (Array.isArray(r.slots) ? r.slots : [])
    .map(obj)
    .filter((s) => isValidTime(s.start) && isValidTime(s.end) && slotDuration(s) > 0)
    .map((s) => ({
      id: str(s.id, 60) || uid(),
      start: s.start,
      end: s.end,
      category: catId(s.category),
      title: str(s.title, 200),
      logged: clampMin(s.logged),
      done: !!s.done,
    }));
  const rv = obj(r.review);
  day.review = {
    rating: Math.min(5, Math.max(0, Math.round(Number(rv.rating) || 0))),
    well: str(rv.well),
    blockers: str(rv.blockers),
    improve: str(rv.improve),
  };
  return day;
}

export function normalizeState(raw) {
  const r = obj(raw);
  const state = emptyState();
  for (const [key, day] of Object.entries(obj(r.days))) if (isValidKey(key)) state.days[key] = normalizeDay(day, key);
  const h = Math.round(Number(obj(r.settings).dayStartHour) || 0);
  state.settings.dayStartHour = Math.min(6, Math.max(0, h));
  const t = obj(r.timer);
  if (ACTIVITY_IDS.includes(t.category) && isValidKey(t.date) && Number(t.startedAt) > 0)
    state.timer = { category: t.category, date: t.date, startedAt: Number(t.startedAt) };
  return state;
}

/** هل في اليوم أي محتوى يستحق الظهور في السجل؟ */
export const hasContent = (day) =>
  !!day &&
  (!!day.goal.trim() ||
    ACTIVITY_IDS.some((id) => day.activities[id].target || day.activities[id].actual) ||
    day.tasks.length > 0 ||
    day.slots.length > 0 ||
    day.review.rating > 0 ||
    !!(day.review.well || day.review.blockers || day.review.improve).trim());

// ---------- الأنشطة ----------
export const setActivity = (day, id, patch) => {
  const next = { ...day.activities[id] };
  if ('target' in patch) next.target = clampMin(patch.target);
  if ('actual' in patch) next.actual = clampMin(patch.actual);
  return { ...day, activities: { ...day.activities, [id]: next } };
};
export const addActual = (day, id, delta) => setActivity(day, id, { actual: day.activities[id].actual + delta });

// ---------- المهام ----------
export const addTask = (day, task) => ({
  ...day,
  tasks: [
    ...day.tasks,
    { id: uid(), done: false, createdAt: Date.now(), ...task, title: task.title.trim(), estimate: clampMin(task.estimate) },
  ],
});
export const updateTask = (day, id, patch) => ({ ...day, tasks: day.tasks.map((t) => (t.id === id ? { ...t, ...patch } : t)) });
export const removeTask = (day, id) => ({ ...day, tasks: day.tasks.filter((t) => t.id !== id) });
export const restoreTask = (day, task) => (day.tasks.some((t) => t.id === task.id) ? day : { ...day, tasks: [...day.tasks, task] });

export const sortTasks = (tasks) => {
  const rank = Object.fromEntries(PRIORITIES.map((p) => [p.id, p.rank]));
  return [...tasks].sort((a, b) => rank[a.priority] - rank[b.priority] || a.createdAt - b.createdAt);
};

// ---------- الجدول الزمني ----------
export function validateSlot({ start, end }) {
  if (!isValidTime(start) || !isValidTime(end)) return 'حدّد وقت البداية والنهاية.';
  if (slotEnd({ end }) <= timeToMin(start)) return 'وقت النهاية يجب أن يكون بعد وقت البداية. الفترة لا تتجاوز منتصف الليل.';
  return '';
}

/** يحفظ فترة جديدة أو معدّلة. تعديل فترة منجزة يحدّث الوقت المسجل في النشاط. */
export function saveSlot(day, slot) {
  const old = day.slots.find((s) => s.id === slot.id);
  let next = day;
  if (old?.done) next = toggleSlot(next, old.id);
  const clean = { id: slot.id || uid(), start: slot.start, end: slot.end, category: slot.category, title: (slot.title || '').trim(), done: false, logged: 0 };
  next = { ...next, slots: old ? next.slots.map((s) => (s.id === clean.id ? clean : s)) : [...next.slots, clean] };
  if (old?.done) next = toggleSlot(next, clean.id);
  return next;
}

/** تعليم الفترة كمنجزة يضيف مدتها إلى وقت النشاط، والتراجع يخصم نفس المقدار. */
export function toggleSlot(day, id) {
  const slot = day.slots.find((s) => s.id === id);
  if (!slot) return day;
  const tracked = ACTIVITY_IDS.includes(slot.category);
  let next = day;
  let logged = 0;
  if (!slot.done && tracked) {
    const before = day.activities[slot.category].actual;
    next = addActual(day, slot.category, slotDuration(slot));
    logged = next.activities[slot.category].actual - before;
  } else if (slot.done && tracked) {
    next = addActual(day, slot.category, -slot.logged);
  }
  return { ...next, slots: next.slots.map((s) => (s.id === id ? { ...s, done: !slot.done, logged } : s)) };
}

/** حذف الفترة لا يمسح الوقت المنجز المسجل منها. */
export const removeSlot = (day, id) => ({ ...day, slots: day.slots.filter((s) => s.id !== id) });
export const restoreSlot = (day, slot) => (day.slots.some((s) => s.id === slot.id) ? day : { ...day, slots: [...day.slots, slot] });

// ---------- بدء يوم جديد ----------
/**
 * ينسخ من يوم مصدر إلى يوم هدف دون المساس بالمصدر ودون تكرار الموجود في الهدف.
 * options: { targets, tasks (غير المكتملة), slots }
 */
export function planFrom(source, target, options) {
  let next = target;
  if (options.targets) {
    for (const id of ACTIVITY_IDS) {
      if (!next.activities[id].target && source.activities[id].target)
        next = setActivity(next, id, { target: source.activities[id].target });
    }
  }
  if (options.tasks) {
    const have = new Set(next.tasks.map((t) => `${t.category}|${t.title}`));
    const carried = source.tasks
      .filter((t) => !t.done && !have.has(`${t.category}|${t.title}`))
      .map((t, i) => ({ ...t, id: uid(), done: false, createdAt: Date.now() + i }));
    next = { ...next, tasks: [...next.tasks, ...carried] };
  }
  if (options.slots) {
    const have = new Set(next.slots.map((s) => `${s.start}|${s.end}|${s.category}|${s.title}`));
    const copied = source.slots
      .filter((s) => !have.has(`${s.start}|${s.end}|${s.category}|${s.title}`))
      .map((s) => ({ ...s, id: uid(), done: false, logged: 0 }));
    next = { ...next, slots: [...next.slots, ...copied] };
  }
  return next;
}
