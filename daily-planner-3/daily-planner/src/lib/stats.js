// كل الأرقام المعروضة في التطبيق تُحسب هنا من بيانات الأيام.
import { ACTIVITIES, ACTIVITY_IDS } from './categories.js';
import { createDay, hasContent } from './model.js';
import { addDays, lastNDays, weekStart } from './time.js';

const sum = (list) => list.reduce((a, b) => a + b, 0);
export const pct = (part, whole) => (whole > 0 ? Math.round((part / whole) * 100) : 0);
export const avg = (list) => (list.length ? sum(list) / list.length : 0);

/**
 * - hoursPct: ما تحقق من أهداف الساعات (الزيادة في نشاط لا تعوّض نقص نشاط آخر).
 * - tasksPct: المهام المكتملة من إجمالي المهام.
 * - overall: متوسط النسبتين إن وُجدتا معاً، وإلا النسبة الموجودة.
 * النسب تُقرّب للأسفل عند الاقتراب من 100 حتى لا تظهر 100% قبل اكتمال كل شيء.
 */
export function dayStats(day) {
  const items = ACTIVITIES.map((a) => {
    const { target, actual } = day.activities[a.id];
    return {
      ...a,
      target,
      actual,
      remaining: Math.max(0, target - actual),
      extra: target ? Math.max(0, actual - target) : 0,
      pct: target ? pct(Math.min(actual, target), target) : null,
    };
  });
  const planned = sum(items.map((i) => i.target));
  const actual = sum(items.map((i) => i.actual));
  const credited = sum(items.map((i) => Math.min(i.actual, i.target)));
  const remaining = planned - credited;
  const tasksTotal = day.tasks.length;
  const tasksDone = day.tasks.filter((t) => t.done).length;
  const hoursRatio = planned ? credited / planned : null;
  const tasksRatio = tasksTotal ? tasksDone / tasksTotal : null;
  const parts = [hoursRatio, tasksRatio].filter((v) => v !== null);
  const ratio = parts.length ? avg(parts) : 0;
  const toPct = (r) => (r === null ? null : r >= 1 - 1e-9 ? 100 : Math.min(99, Math.round(r * 100)));

  const invested = items.filter((i) => i.actual > 0).sort((a, b) => b.actual - a.actual)[0] || null;
  const lacking =
    items.filter((i) => i.remaining > 0).sort((a, b) => b.remaining - a.remaining || a.pct - b.pct)[0] || null;

  return {
    items,
    planned,
    actual,
    credited,
    remaining,
    tasksTotal,
    tasksDone,
    tasksOpen: tasksTotal - tasksDone,
    hoursPct: toPct(hoursRatio),
    tasksPct: toPct(tasksRatio),
    overall: toPct(ratio),
    hasPlan: parts.length > 0,
    invested,
    lacking,
  };
}

/** الأيام المسجلة (التي فيها محتوى) حتى تاريخ معين، من الأقدم إلى الأحدث. */
export const recordedKeys = (days, untilKey) =>
  Object.keys(days)
    .filter((k) => k <= untilKey && hasContent(days[k]))
    .sort();

/** سلسلة زمنية يومية؛ الأيام غير المسجلة تظهر بقيمة null. */
export function dailySeries(days, endKey, n) {
  return lastNDays(endKey, n).map((key) => {
    const day = days[key];
    if (!hasContent(day)) return { key, recorded: false, overall: null, planned: 0, actual: 0 };
    const s = dayStats(day);
    return { key, recorded: true, overall: s.hasPlan ? s.overall : null, planned: s.planned, actual: s.actual };
  });
}

/** ملخص أسبوعي لآخر n أسابيع (متوسطات على الأيام المسجلة فقط). */
export function weeklySeries(days, endKey, n) {
  const first = addDays(weekStart(endKey), -7 * (n - 1));
  return Array.from({ length: n }, (_, w) => {
    const start = addDays(first, w * 7);
    const keys = Array.from({ length: 7 }, (_, i) => addDays(start, i)).filter((k) => k <= endKey && hasContent(days[k]));
    const stats = keys.map((k) => dayStats(days[k]));
    const planned = stats.filter((s) => s.hasPlan);
    return {
      key: start,
      recorded: keys.length,
      overall: planned.length ? Math.round(avg(planned.map((s) => s.overall))) : null,
      actual: sum(stats.map((s) => s.actual)),
      avgActual: avg(stats.map((s) => s.actual)),
    };
  });
}

/** ملخص فترة (n يوماً تنتهي بـ endKey) مع تفصيل لكل نشاط. */
export function periodStats(days, endKey, n) {
  const keys = lastNDays(endKey, n).filter((k) => hasContent(days[k]));
  const stats = keys.map((k) => dayStats(days[k]));
  const withPlan = stats.filter((s) => s.hasPlan);
  const byCategory = ACTIVITIES.map((a, i) => {
    const rows = stats.map((s) => s.items[i]);
    const planned = sum(rows.map((r) => r.target));
    const actual = sum(rows.map((r) => r.actual));
    const credited = sum(rows.map((r) => Math.min(r.actual, r.target)));
    return {
      ...a,
      planned,
      actual,
      missed: planned - credited,
      ratio: planned ? credited / planned : null,
      pct: planned ? pct(credited, planned) : null,
      missedDays: rows.filter((r) => r.remaining > 0).length,
      plannedDays: rows.filter((r) => r.target > 0).length,
    };
  });
  const ranked = byCategory.filter((c) => c.ratio !== null).sort((a, b) => b.ratio - a.ratio || b.actual - a.actual);
  return {
    recorded: keys.length,
    totalActual: sum(stats.map((s) => s.actual)),
    avgActual: avg(stats.map((s) => s.actual)),
    avgPlanned: avg(stats.map((s) => s.planned)),
    avgOverall: withPlan.length ? Math.round(avg(withPlan.map((s) => s.overall))) : null,
    byCategory,
    best: ranked[0] || null,
    worst: ranked.length > 1 && ranked.at(-1).ratio < ranked[0].ratio ? ranked.at(-1) : null,
  };
}

export const STREAK_THRESHOLD = 50;

/** سلسلة الأيام المتتالية التي بلغ فيها الإنجاز 50% فأكثر. اليوم الجاري لا يقطع السلسلة قبل انتهائه. */
export function streaks(days, todayK) {
  const good = (k) => {
    if (!hasContent(days[k])) return false;
    const s = dayStats(days[k]);
    return s.hasPlan && s.overall >= STREAK_THRESHOLD;
  };
  let current = 0;
  let cursor = good(todayK) ? todayK : addDays(todayK, -1);
  while (good(cursor)) {
    current++;
    cursor = addDays(cursor, -1);
  }
  let longest = 0;
  let run = 0;
  let prev = null;
  for (const k of Object.keys(days).filter((k) => k <= todayK && good(k)).sort()) {
    run = prev && addDays(prev, 1) === k ? run + 1 : 1;
    longest = Math.max(longest, run);
    prev = k;
  }
  return { current, longest, todayCounts: good(todayK) };
}

/** أقرب يوم مسجل قبل تاريخ معين. */
export function previousRecorded(days, key) {
  const k = recordedKeys(days, addDays(key, -1)).at(-1);
  return k ? days[k] : null;
}

export const safeDay = (days, key) => days[key] || createDay(key);
export { ACTIVITY_IDS };
