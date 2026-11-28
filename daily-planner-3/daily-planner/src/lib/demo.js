// بيانات تجريبية اختيارية، تُعلَّم بـ demo: true ليمكن حذفها دون لمس بياناتك.
import { createDay, hasContent } from './model.js';
import { addDays } from './time.js';

const TARGETS = { run: 60, football: 60, iron: 90, self: 120, school: 120 };

// نسب الإنجاز لكل نشاط عبر الأيام الماضية (من الأقدم إلى الأحدث)
const PATTERN = [
  [0.5, 1, 0.3, 0.25, 0.7], [1, 0, 0.7, 0.5, 0.6], [0.5, 1, 1, 0.25, 0.8], [0, 0.5, 0, 0, 0.4],
  [1, 1, 0.7, 0.5, 0.9], [0.75, 0, 1, 0.75, 1], [1, 1, 1, 0.5, 0.75], [0.5, 1, 0.3, 0.25, 1],
  [1, 0.5, 1, 0.75, 0.8], [1, 1, 0.7, 0.5, 1], [0.25, 0, 0.3, 0.25, 0.5], [1, 1, 1, 0.75, 1],
  [1, 1, 0.7, 0.5, 0.9], [0.5, 1, 1, 0.25, 1],
];
const BLOCKERS = ['استخدام الجوال لوقت طويل', 'نوم متأخر', 'ارتباط عائلي مفاجئ', ''];

const task = (date, i, title, category, estimate, priority, done) => ({
  id: `demo-${date}-${i}`, title, category, estimate, priority, done, createdAt: i,
});
const slot = (date, i, start, end, category, title = '') => ({
  id: `demo-${date}-s${i}`, start, end, category, title, done: false, logged: 0,
});

function demoDay(date, ratios, index, isToday) {
  const day = createDay(date);
  day.demo = true;
  day.goal = ['إنهاء وحدة من دورة الذكاء الاصطناعي', 'مراجعة فصل الرياضيات كاملاً', 'الالتزام بخطة التمرين', 'التحضير للاختبار القادم'][index % 4];
  Object.keys(TARGETS).forEach((id, i) => {
    day.activities[id] = { target: TARGETS[id], actual: Math.round((TARGETS[id] * ratios[i]) / 5) * 5 };
  });
  day.tasks = [
    task(date, 1, 'حل واجب الرياضيات', 'school', 45, 'high', ratios[4] >= 0.7),
    task(date, 2, 'درس برمجة وتطبيق عملي', 'self', 60, 'high', ratios[3] >= 0.5),
    task(date, 3, 'مراجعة 20 كلمة إنجليزية', 'self', 20, 'medium', ratios[3] >= 0.75),
    task(date, 4, 'تمارين الإطالة بعد الجري', 'run', 15, 'low', ratios[0] >= 0.5),
    task(date, 5, 'ترتيب المكتب', 'other', 15, 'low', index % 3 !== 0),
  ];
  if (isToday) {
    day.slots = [
      slot(date, 1, '08:00', '09:00', 'self', 'دورة الذكاء الاصطناعي'),
      slot(date, 2, '09:00', '10:00', 'run'),
      slot(date, 3, '11:00', '13:00', 'school'),
      slot(date, 4, '17:00', '18:30', 'iron'),
      slot(date, 5, '18:00', '19:00', 'football'),
    ];
  } else {
    const avg = ratios.reduce((a, b) => a + b, 0) / ratios.length;
    day.review = {
      rating: Math.max(1, Math.round(avg * 5)),
      well: avg >= 0.6 ? 'التزمت بمواعيد الدراسة' : 'أنجزت جزءاً من المذاكرة',
      blockers: avg >= 0.85 ? '' : BLOCKERS[index % BLOCKERS.length],
      improve: avg >= 0.85 ? 'الاستمرار على نفس الإيقاع' : 'أبدأ بالتعلم الذاتي صباحاً',
    };
  }
  return day;
}

/** يضيف أيام العرض التجريبي دون الكتابة فوق أي يوم فيه بياناتك. */
export function withDemoData(state, todayK) {
  const days = { ...state.days };
  PATTERN.forEach((ratios, i) => {
    const key = addDays(todayK, i - PATTERN.length);
    if (!hasContent(days[key])) days[key] = demoDay(key, ratios, i, false);
  });
  if (!hasContent(days[todayK])) days[todayK] = demoDay(todayK, [1, 0, 0, 0.5, 0.5], 0, true);
  return { ...state, days };
}

export function withoutDemoData(state) {
  const days = Object.fromEntries(Object.entries(state.days).filter(([, d]) => !d.demo));
  const timer = state.timer && !days[state.timer.date] && state.days[state.timer.date]?.demo ? null : state.timer;
  return { ...state, days, timer };
}
