// أدوات التاريخ والوقت. مفاتيح الأيام تعتمد التوقيت المحلي للجهاز (وليس UTC).
const pad = (n) => String(n).padStart(2, '0');

export const toKey = (date) => `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;

export function fromKey(key) {
  const [y, m, d] = key.split('-').map(Number);
  return new Date(y, m - 1, d, 12);
}

export const isValidKey = (key) => typeof key === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(key) && toKey(fromKey(key)) === key;

/** مفتاح "اليوم" الحالي، مع مراعاة ساعة بداية اليوم (مثلاً 3 = ما قبل الثالثة فجراً يتبع اليوم السابق). */
export const todayKey = (now = new Date(), dayStartHour = 0) =>
  toKey(new Date(now.getTime() - dayStartHour * 3600_000));

export function addDays(key, n) {
  const d = fromKey(key);
  d.setDate(d.getDate() + n);
  return toKey(d);
}

/** مفاتيح n يوماً تنتهي بـ endKey (من الأقدم إلى الأحدث). */
export const lastNDays = (endKey, n) => Array.from({ length: n }, (_, i) => addDays(endKey, i - n + 1));

/** بداية الأسبوع (الأحد). */
export const weekStart = (key) => addDays(key, -fromKey(key).getDay());

const fmt = (options) => new Intl.DateTimeFormat('ar-u-ca-gregory-nu-latn', options);
export const formatLongDate = (key) => fmt({ weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }).format(fromKey(key));
export const formatDayMonth = (key) => fmt({ day: 'numeric', month: 'long' }).format(fromKey(key));
export const formatWeekday = (key) => fmt({ weekday: 'long' }).format(fromKey(key));
export const formatNumericDate = (key) => {
  const d = fromKey(key);
  return `${d.getDate()}/${d.getMonth() + 1}`;
};

/** صيغة مختصرة للبطاقات والرسوم: "2س 30د" */
export function formatShort(min) {
  const m = Math.round(Math.max(0, min));
  const h = Math.floor(m / 60);
  const r = m % 60;
  if (!h) return `${r}د`;
  return r ? `${h}س ${r}د` : `${h}س`;
}

/** عدد ساعات بخانة عشرية: 90 → "1.5" */
export const formatHours = (min) => String(Math.round((min / 60) * 10) / 10);

/** صيغة عربية للجمع: plural(3, forms) */
export function plural(n, { one, two, few, many }) {
  if (n === 1) return one;
  if (n === 2) return two;
  const mod = n % 100;
  if (mod >= 3 && mod <= 10) return `${n} ${few}`;
  if (n >= 100 && mod <= 2) return `${n} ${one.split(' ')[0]}`;
  return `${n} ${many}`;
}

/**
 * مدة بالكلمات: 90 → "ساعة ونصف".
 * oblique = true لحالة النصب والجر: "ساعتين" بدل "ساعتان".
 */
export function formatWords(min, oblique = false) {
  const m = Math.round(Math.max(0, min));
  if (!m) return 'لا شيء';
  const h = Math.floor(m / 60);
  const r = m % 60;
  const hours = h ? plural(h, { one: 'ساعة', two: oblique ? 'ساعتين' : 'ساعتان', few: 'ساعات', many: 'ساعة' }) : '';
  if (!r) return hours;
  let mins;
  if (r === 30) mins = h ? 'نصف' : 'نصف ساعة';
  else if (r === 15) mins = h ? 'ربع' : 'ربع ساعة';
  else mins = plural(r, { one: 'دقيقة', two: oblique ? 'دقيقتين' : 'دقيقتان', few: 'دقائق', many: 'دقيقة' });
  return h ? `${hours} و${mins}` : mins;
}

// oblique = true بعد حرف جر أو في الإضافة: "يومين" بدل "يومان"
export const tasksCount = (n, oblique) => (n === 0 ? 'لا مهام' : plural(n, { one: 'مهمة واحدة', two: oblique ? 'مهمتين' : 'مهمتان', few: 'مهام', many: 'مهمة' }));
export const daysCount = (n, oblique) => (n === 0 ? '0 يوم' : plural(n, { one: 'يوم واحد', two: oblique ? 'يومين' : 'يومان', few: 'أيام', many: 'يوماً' }));
export const pointsCount = (n) => plural(n, { one: 'نقطة واحدة', two: 'نقطتين', few: 'نقاط', many: 'نقطة' });

/** تحويل الأرقام العربية المشرقية والفارسية إلى لاتينية. */
export const latinDigits = (s) =>
  String(s).replace(/[٠-٩]/g, (c) => c.charCodeAt(0) - 0x0660).replace(/[۰-۹]/g, (c) => c.charCodeAt(0) - 0x06f0);

export const timeToMin = (t) => {
  const [h, m] = String(t).split(':').map(Number);
  return h * 60 + m;
};
export const minToTime = (min) => `${pad(Math.floor(min / 60) % 24)}:${pad(min % 60)}`;
export const isValidTime = (t) => /^([01]\d|2[0-3]):[0-5]\d$/.test(t);

/** نهاية الفترة بالدقائق؛ 00:00 كنهاية تعني منتصف الليل (24:00). */
export const slotEnd = (slot) => (slot.end === '00:00' ? 1440 : timeToMin(slot.end));
export const slotDuration = (slot) => slotEnd(slot) - timeToMin(slot.start);
