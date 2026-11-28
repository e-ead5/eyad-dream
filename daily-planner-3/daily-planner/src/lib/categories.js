// مصدر الحقيقة الوحيد للأنشطة. لإضافة نشاط جديد أضف عنصراً هنا ولوناً في styles.css.
export const GROUPS = [
  { id: 'sport', title: 'الرياضة واللياقة البدنية' },
  { id: 'study', title: 'الدراسة والتعلم' },
];

export const ACTIVITIES = [
  { id: 'run', group: 'sport', name: 'الجري والمشي', short: 'الجري', hint: 'جري، مشي سريع، خطوات' },
  { id: 'football', group: 'sport', name: 'كرة القدم', short: 'الكرة', hint: 'تمرين أو مباراة' },
  { id: 'iron', group: 'sport', name: 'تمارين الحديد', short: 'الحديد', hint: 'مقاومة وبناء عضلي' },
  { id: 'self', group: 'study', name: 'التعلم الذاتي', short: 'ذاتي', hint: 'الذكاء الاصطناعي، البرمجة، اللغات، مهارات جديدة' },
  { id: 'school', group: 'study', name: 'التعلم المدرسي', short: 'مدرسي', hint: 'مذاكرة، مراجعة، واجبات، استعداد للاختبارات' },
];

export const OTHER = { id: 'other', group: null, name: 'أخرى', short: 'أخرى', hint: '' };
export const ALL_CATEGORIES = [...ACTIVITIES, OTHER];
export const ACTIVITY_IDS = ACTIVITIES.map((a) => a.id);
export const categoryById = (id) => ALL_CATEGORIES.find((c) => c.id === id) || OTHER;
export const colorOf = (id) => `var(--cat-${categoryById(id).id})`;

export const PRIORITIES = [
  { id: 'high', name: 'عالية', rank: 0 },
  { id: 'medium', name: 'متوسطة', rank: 1 },
  { id: 'low', name: 'منخفضة', rank: 2 },
];
export const priorityById = (id) => PRIORITIES.find((p) => p.id === id) || PRIORITIES[1];
