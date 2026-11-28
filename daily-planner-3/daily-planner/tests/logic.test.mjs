import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as T from '../src/lib/time.js';
import * as M from '../src/lib/model.js';
import * as S from '../src/lib/stats.js';
import { findConflicts, layoutSlots, findFreeSlot } from '../src/lib/schedule.js';
import { recommendations } from '../src/lib/recommendations.js';
import { withDemoData, withoutDemoData } from '../src/lib/demo.js';
import { loadState, saveState, parseState, mergeStates, STORAGE_KEY } from '../src/lib/storage.js';
import { motivation } from '../src/lib/motivation.js';

const D = '2026-11-28';
const fakeStorage = (init = {}) => {
  const m = new Map(Object.entries(init));
  return { m, getItem: (k) => m.get(k) ?? null, setItem: (k, v) => m.set(k, v) };
};
const slot = (start, end, category = 'self') => ({ id: start + end + category, start, end, category, title: '', done: false, logged: 0 });

test('التواريخ المحلية وحدود اليوم', () => {
  assert.equal(T.addDays('2026-12-31', 1), '2027-01-01');
  assert.equal(T.addDays('2028-02-28', 1), '2028-02-29');
  assert.equal(T.todayKey(new Date(2026, 10, 28, 23, 59)), D);
  assert.equal(T.todayKey(new Date(2026, 10, 29, 0, 0)), '2026-11-29');
  assert.equal(T.todayKey(new Date(2026, 10, 29, 1, 30), 3), D);
  assert.equal(T.weekStart(D), '2026-11-22');
  assert.equal(T.isValidKey('2026-02-30'), false);
  assert.match(T.formatLongDate(D), /السبت.*28.*نوفمبر.*2026/);
});

test('صياغة المدد بالعربية', () => {
  assert.equal(T.formatWords(90, true), 'ساعة ونصف');
  assert.equal(T.formatWords(120), 'ساعتان');
  assert.equal(T.formatWords(120, true), 'ساعتين');
  assert.equal(T.formatWords(30), 'نصف ساعة');
  assert.equal(T.formatWords(185), '3 ساعات و5 دقائق');
  assert.equal(T.formatWords(11 * 60 + 45), '11 ساعة و45 دقيقة');
  assert.equal(T.formatShort(150), '2س 30د');
  assert.equal(T.latinDigits('١٢۳'), '123');
});

test('الإحصائيات: الزيادة لا تعوض النقص ولا 100% قبل الاكتمال', () => {
  let day = M.createDay(D);
  day = M.setActivity(day, 'run', { target: 120, actual: 60 });
  day = M.setActivity(day, 'football', { target: 60, actual: 120 });
  day = M.setActivity(day, 'self', { target: 120, actual: 30 });
  const s = S.dayStats(day);
  assert.equal(s.planned, 300);
  assert.equal(s.actual, 210);
  assert.equal(s.remaining, 150);
  assert.equal(s.hoursPct, 50);
  assert.equal(s.overall, 50);
  assert.equal(s.invested.id, 'football');
  assert.equal(s.lacking.id, 'self');
  const near = S.dayStats(M.setActivity(M.createDay(D), 'self', { target: 1000, actual: 999 }));
  assert.equal(near.overall, 99);
  day = M.addTask(day, { title: 'أ', category: 'self', estimate: 10, priority: 'low' });
  assert.equal(S.dayStats(day).overall, 25);
  assert.equal(S.dayStats(M.createDay(D)).hasPlan, false);
  assert.equal(M.addActual(day, 'run', -999).activities.run.actual, 0);
  assert.equal(M.addActual(day, 'run', 99999).activities.run.actual, 1440);
});

test('المهام: ترتيب الأولوية والحذف والاستعادة', () => {
  let day = M.createDay(D);
  for (const [title, priority] of [['منخفضة', 'low'], ['عالية', 'high'], ['متوسطة', 'medium']])
    day = M.addTask(day, { title, priority, category: 'other', estimate: 0 });
  assert.deepEqual(M.sortTasks(day.tasks).map((t) => t.title), ['عالية', 'متوسطة', 'منخفضة']);
  const [first] = day.tasks;
  const removed = M.removeTask(day, first.id);
  assert.equal(removed.tasks.length, 2);
  assert.equal(M.restoreTask(removed, first).tasks.length, 3);
  assert.equal(M.restoreTask(day, first).tasks.length, 3);
});

test('التعارضات والتخطيط البصري', () => {
  const slots = [slot('08:00', '09:00'), slot('09:00', '10:00', 'run'), slot('17:00', '18:30', 'iron'), slot('18:00', '19:00', 'football')];
  const c = findConflicts(slots);
  assert.equal(c.length, 1);
  assert.equal(c[0].overlap, 30);
  const layout = layoutSlots(slots);
  assert.deepEqual(layout.map((l) => l.cols), [1, 1, 2, 2]);
  assert.equal(findConflicts([slot('08:00', '12:00'), slot('09:00', '10:00', 'run'), slot('11:00', '11:30', 'iron')]).length, 2);
  assert.ok(M.validateSlot({ start: '10:00', end: '09:00' }));
  assert.equal(M.validateSlot({ start: '23:00', end: '00:00' }), '');
  assert.deepEqual(findFreeSlot(slots, 60), { start: 600, end: 660 });
});

test('إنجاز فترة يضيف وقتها والتراجع يخصمه بدقة', () => {
  let day = M.setActivity(M.createDay(D), 'self', { target: 120, actual: 15 });
  day = M.saveSlot(day, { start: '08:00', end: '09:00', category: 'self', title: '' });
  const id = day.slots[0].id;
  day = M.toggleSlot(day, id);
  assert.equal(day.activities.self.actual, 75);
  day = M.saveSlot(day, { ...day.slots[0], end: '09:30' });
  assert.equal(day.activities.self.actual, 105);
  day = M.saveSlot(day, { ...day.slots[0], category: 'school' });
  assert.equal(day.activities.self.actual, 15);
  assert.equal(day.activities.school.actual, 90);
  day = M.toggleSlot(day, id);
  assert.equal(day.activities.school.actual, 0);
});

test('بدء يوم جديد لا يعدل القديم ولا يكرر', () => {
  let old = M.setActivity(M.createDay('2026-11-27'), 'run', { target: 60, actual: 30 });
  old = M.addTask(old, { title: 'مكتملة', category: 'self', estimate: 10, priority: 'low' });
  old = M.updateTask(old, old.tasks[0].id, { done: true });
  old = M.addTask(old, { title: 'معلقة', category: 'self', estimate: 10, priority: 'high' });
  old = M.saveSlot(old, { start: '08:00', end: '09:00', category: 'run', title: '' });
  const snapshot = JSON.stringify(old);
  const opts = { targets: true, tasks: true, slots: true };
  let next = M.planFrom(old, M.createDay(D), opts);
  next = M.planFrom(old, next, opts);
  assert.equal(JSON.stringify(old), snapshot);
  assert.deepEqual(next.activities.run, { target: 60, actual: 0 });
  assert.deepEqual(next.tasks.map((t) => t.title), ['معلقة']);
  assert.equal(next.slots.length, 1);
});

test('التوصيات مبنية على البيانات', () => {
  let day = M.setActivity(M.createDay(D), 'run', { target: 60, actual: 60 });
  day = M.setActivity(day, 'self', { target: 120, actual: 30 });
  const list = recommendations(day, { [D]: day });
  const text = list.map((r) => r.title).join('\n');
  assert.match(text, /قللت وقت التعلم الذاتي عن هدفك بمقدار ساعة ونصف/);
  assert.match(text, /أنجزت جميع أهدافك الرياضية/);
  assert.match(text, /حاول تخصيص وقت محدد للتعلم الذاتي غداً/);
  assert.doesNotMatch(text, /ضغط/);
  const heavy = M.setActivity(day, 'school', { target: 700 });
  assert.match(recommendations(heavy, { [D]: heavy }).map((r) => r.title).join(), /ضغط/);
  assert.equal(recommendations(M.createDay(D), {}).length, 0);
  const days = {};
  for (let i = 0; i < 5; i++) {
    const k = T.addDays(D, -i);
    days[k] = M.setActivity(M.createDay(k), 'self', { target: 120, actual: 30 });
  }
  assert.ok(recommendations(days[D], days).some((r) => r.id === 'repeated'));
});

test('السجل: السلسلة والمتوسطات', () => {
  const days = {};
  for (const [offset, actual] of [[-5, 60], [-4, 60], [-3, 60], [-2, 0], [-1, 60], [0, 0]]) {
    const k = T.addDays(D, offset);
    days[k] = M.setActivity(M.createDay(k), 'run', { target: 60, actual });
  }
  assert.deepEqual(S.streaks(days, D), { current: 1, longest: 3, todayCounts: false });
  const p = S.periodStats(days, D, 7);
  assert.equal(p.recorded, 6);
  assert.equal(p.avgActual, 40);
  assert.equal(p.avgOverall, 67);
  assert.equal(S.dailySeries(days, D, 7)[0].recorded, false);
  assert.equal(S.weeklySeries(days, D, 2).length, 2);
});

test('البيانات التجريبية لا تمس بياناتك وتحذف كاملة', () => {
  const mine = M.setActivity(M.createDay('2026-11-27'), 'run', { target: 10, actual: 5 });
  const base = { ...M.emptyState(), days: { '2026-11-27': mine } };
  const demo = withDemoData(base, D);
  assert.equal(demo.days['2026-11-27'], mine);
  assert.equal(Object.keys(demo.days).length, 15);
  assert.deepEqual(Object.keys(withoutDemoData(demo).days), ['2026-11-27']);
  assert.equal(Object.keys(withDemoData(demo, D).days).length, 15);
});

test('التخزين: ذهاب وإياب، بيانات تالفة، استيراد ودمج', () => {
  const store = fakeStorage();
  const state = withDemoData(M.emptyState(), D);
  assert.equal(saveState(state, store), true);
  assert.deepEqual(loadState(store).state, state);
  const bad = fakeStorage({ [STORAGE_KEY]: '{oops' });
  assert.equal(loadState(bad).problem, 'corrupt');
  assert.equal([...bad.m.keys()].some((k) => k.includes('corrupt')), true);
  assert.throws(() => parseState('{"a":1}'));
  assert.throws(() => parseState('{"version":99,"days":{}}'));
  const dirty = parseState(JSON.stringify({ days: { [D]: { tasks: [{ title: 'x', priority: 'zzz', category: '??' }], slots: [slot('10:00', '09:00')] }, bad: {} } }));
  assert.deepEqual(Object.keys(dirty.days), [D]);
  assert.equal(dirty.days[D].tasks[0].priority, 'medium');
  assert.equal(dirty.days[D].tasks[0].category, 'other');
  assert.equal(dirty.days[D].slots.length, 0);
  const merged = mergeStates(state, { days: { '2020-01-01': M.setActivity(M.createDay('2020-01-01'), 'run', { target: 5 }) } });
  assert.equal(Object.keys(merged.days).length, 16);
  assert.equal(loadState({ getItem() { throw new Error(); } }).problem, 'blocked');
});

test('الرسائل التحفيزية تتغير مع المستوى', () => {
  const titles = [0, 10, 30, 60, 80, 100].map((p) => motivation(p, true, D).title);
  assert.equal(new Set(titles).size, 6);
  assert.equal(motivation(0, false, D).level, -1);
});
