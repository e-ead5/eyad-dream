// توصيات الغد: كل توصية مشتقة من شرط محدد على البيانات الفعلية.
import { categoryById } from './categories.js';
import { sortTasks } from './model.js';
import { findConflicts, findFreeSlot } from './schedule.js';
import { dayStats, periodStats } from './stats.js';
import { addDays, daysCount, formatWords, minToTime, plural, slotDuration, tasksCount } from './time.js';

export const OVERLOAD_MIN = 10 * 60;
const MAX_FOCUS = 5 * 60;
/** "ل" + الاسم مع إدغام أل التعريف: التعلم → للتعلم */
const forName = (name) => (name.startsWith('ال') ? `لل${name.slice(2)}` : `ل${name}`);

/** يعيد قائمة { id, tone: 'good' | 'warn' | 'tip', title, detail } مرتبة حسب الأهمية. */
export function recommendations(day, days) {
  const s = dayStats(day);
  const out = [];
  const add = (id, tone, title, detail = '') => out.push({ id, tone, title, detail });
  if (!s.hasPlan && !s.actual) return out;

  const targeted = s.items.filter((i) => i.target > 0);
  const short = targeted.filter((i) => i.remaining > 0).sort((a, b) => b.remaining - a.remaining);
  const history = periodStats(days, day.date, 7);
  const prior = periodStats(days, addDays(day.date, -1), 7);

  if (s.overall === 100) add('perfect', 'good', 'أتممت كل ما خططت له اليوم.', 'حافظ على خطة غدٍ بنفس الحجم قبل أن ترفع سقفها.');

  for (const [group, label] of [['sport', 'الرياضية'], ['study', 'الدراسية']]) {
    const list = targeted.filter((i) => i.group === group);
    if (list.length && list.every((i) => i.remaining === 0))
      add(`group-${group}`, 'good', `أنجزت جميع أهدافك ${label}.`, list.map((i) => i.name).join('، '));
  }

  short.slice(0, 3).forEach((i) =>
    add(
      `short-${i.id}`,
      'warn',
      i.actual
        ? `قللت وقت ${i.name} عن هدفك بمقدار ${formatWords(i.remaining, true)}.`
        : `لم تسجل أي وقت في ${i.name}، وهدفه كان ${formatWords(i.target)}.`,
      `المخطط ${formatWords(i.target)}، المنجز ${formatWords(i.actual)}.`,
    ),
  );

  const focus = short[0];
  if (focus) {
    const scheduled = day.slots.filter((x) => x.category === focus.id).reduce((n, x) => n + slotDuration(x), 0);
    const length = Math.min(120, Math.max(30, Math.ceil(focus.remaining / 15) * 15));
    const free = findFreeSlot(day.slots.filter((x) => x.category !== focus.id), length);
    const example = free ? ` مثلاً من ${minToTime(free.start)} إلى ${minToTime(free.end)}، وهو وقت غير مشغول بأنشطة أخرى في جدول اليوم.` : '';
    let why;
    if (!scheduled) why = `لم تحجز له أي فترة في الجدول الزمني.${example}`;
    else if (scheduled < focus.target)
      why = `حجزت له في الجدول ${formatWords(scheduled, true)} فقط من أصل ${formatWords(focus.target, true)}. غطِّ الهدف كاملاً بفترات محددة.`;
    else why = 'كان له وقت كافٍ في الجدول لكن الهدف لم يكتمل. انقله إلى ساعة يكون تركيزك فيها أعلى، أو قسّمه إلى فترتين.';
    add('schedule-focus', 'tip', `حاول تخصيص وقت محدد ${forName(focus.name)} غداً.`, why);
  }

  // نمط متكرر خلال آخر 7 أيام
  const repeated = history.byCategory
    .filter((c) => c.missedDays >= 3 && c.missedDays / c.plannedDays >= 0.6)
    .sort((a, b) => b.missed - a.missed)[0];
  if (repeated) {
    const realistic = Math.max(15, Math.round(repeated.actual / repeated.plannedDays / 15) * 15);
    add(
      'repeated',
      'warn',
      `يتكرر النقص في ${repeated.name}.`,
      `لم تبلغ هدفه في ${daysCount(repeated.missedDays)} من ${daysCount(repeated.plannedDays)} خططت له فيها خلال آخر أسبوع. جرّب هدفاً أقرب لواقعك، نحو ${formatWords(realistic, true)}، ثم زده تدريجياً.`,
    );
  }

  // ضغط الخطة
  if (s.planned > OVERLOAD_MIN) {
    add('overload', 'warn', 'تجنب توزيع المهام بشكل يسبب ضغطاً يومياً.', `خطتك للأنشطة ${formatWords(s.planned)}، وهي أكثر من ${formatWords(OVERLOAD_MIN, true)}. خفّضها غداً.`);
  } else if (prior.recorded >= 3 && prior.avgActual >= 30 && s.planned > prior.avgActual * 1.4 && s.planned - s.credited >= 60) {
    add(
      'ambitious',
      'tip',
      'خطة اليوم أكبر من معدلك المعتاد.',
      `خططت ${formatWords(s.planned, true)}، ومتوسط إنجازك في الأيام السابقة ${formatWords(prior.avgActual)}. اقترب من معدلك ثم ارفعه بالتدريج.`,
    );
  }
  const taskMin = day.tasks.reduce((n, t) => n + t.estimate, 0);
  if (taskMin > MAX_FOCUS * 1.6)
    add('task-load', 'warn', 'الوقت المتوقع لمهامك مرتفع.', `مجموعه ${formatWords(taskMin)}. وزّع بعض المهام على أيام أخرى.`);

  const conflicts = findConflicts(day.slots);
  if (conflicts.length) {
    const { a, b } = conflicts[0];
    const name = (x) => x.title || categoryById(x.category).name;
    add(
      'conflicts',
      'warn',
      `في جدولك ${plural(conflicts.length, { one: 'تعارض واحد', two: 'تعارضان', few: 'تعارضات', many: 'تعارضاً' })}.`,
      `مثل «${name(a)}» مع «${name(b)}». عدّل الأوقات قبل نسخ الجدول لغدٍ.`,
    );
  }

  const open = sortTasks(day.tasks.filter((t) => !t.done));
  const highOpen = open.filter((t) => t.priority === 'high');
  if (highOpen.length)
    add('high-open', 'tip', `ابدأ غداً بمهمة «${highOpen[0].title}».`, `بقيت ${tasksCount(highOpen.length)} بأولوية عالية دون إنجاز.`);
  else if (open.length)
    add('open', 'tip', `رحّل ما تبقى إلى الغد: ${tasksCount(open.length)}.`, `أولها «${open[0].title}».`);
  else if (s.tasksTotal) add('tasks-done', 'good', 'أكملت جميع مهام اليوم.', tasksCount(s.tasksDone));

  if (day.tasks.filter((t) => t.priority === 'high').length > 3)
    add('too-many-high', 'tip', 'حدد ثلاث أولويات عالية كحد أقصى.', 'حين تكون أغلب المهام عالية الأولوية يضيع الترتيب.');

  const over = s.items.filter((i) => i.extra >= 30).sort((a, b) => b.extra - a.extra)[0];
  if (over && focus)
    add('rebalance', 'tip', `وازن بين ${over.name} و${focus.name}.`, `تجاوزت هدف ${over.name} بمقدار ${formatWords(over.extra, true)} بينما نقص ${focus.name}.`);

  if (!targeted.length) add('no-targets', 'tip', 'حدد ساعات مستهدفة لأنشطتك غداً.', 'بدون هدف زمني لا يمكن قياس الفرق بين الخطة والواقع.');
  if (s.planned && !s.actual) add('log', 'tip', 'سجل وقتك الفعلي أولاً بأول.', 'استخدم المؤقت أو أزرار الإضافة السريعة حتى يعكس التقرير يومك.');

  const order = { warn: 0, tip: 1, good: 2 };
  return out.sort((a, b) => order[a.tone] - order[b.tone]);
}
