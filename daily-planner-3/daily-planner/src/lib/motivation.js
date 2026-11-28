const LEVELS = [
  { min: 100, title: 'يوم مكتمل', messages: ['أنجزت كل ما خططت له. استمتع براحتك، فقد استحققتها.', 'خطة كاملة من أولها لآخرها. هكذا تُبنى العادة.'] },
  { min: 75, title: 'قريب جداً', messages: ['بقي القليل. أغلق ما تبقى بهدوء.', 'معظم يومك تحقق، وخطوة أخيرة تكمله.'] },
  { min: 50, title: 'تجاوزت النصف', messages: ['إيقاعك جيد، استمر عليه.', 'ما أنجزته أكثر مما بقي.'] },
  { min: 25, title: 'بداية ثابتة', messages: ['انطلقت فعلاً. اختر المهمة التالية وابدأ بها.', 'كل جلسة قصيرة تقربك من هدفك.'] },
  { min: 1, title: 'الخطوة الأولى', messages: ['البداية أصعب جزء وقد تجاوزتها.', 'واصل بجلسة أخرى مدتها 25 دقيقة.'] },
  { min: 0, title: 'جاهز للبدء', messages: ['ابدأ بأصغر خطوة ممكنة.', 'خمس عشرة دقيقة تكفي لكسر الجمود.'] },
];

/** رسالة تتغير حسب مستوى الإنجاز، وثابتة خلال اليوم نفسه. */
export function motivation(percent, hasPlan, dateKey) {
  if (!hasPlan) return { level: -1, title: 'ضع خطة يومك', message: 'حدد هدفك وساعاتك ومهامك، ثم تابع تقدمك من هنا.' };
  const index = LEVELS.findIndex((l) => percent >= l.min);
  const level = LEVELS[index];
  const seed = [...dateKey].reduce((n, c) => n + c.charCodeAt(0), 0);
  return { level: LEVELS.length - 1 - index, title: level.title, message: level.messages[seed % level.messages.length] };
}
