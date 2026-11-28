// طبقة التخزين. لاستبدال LocalStorage بخادم مستقبلاً يكفي تعديل هذا الملف.
import { emptyState, normalizeState, hasContent, DATA_VERSION } from './model.js';

export const STORAGE_KEY = 'daily-planner:v1';

export function loadState(storage) {
  let raw = null;
  try {
    storage ??= globalThis.localStorage;
    raw = storage.getItem(STORAGE_KEY);
  } catch {
    return { state: emptyState(), problem: 'blocked' };
  }
  if (!raw) return { state: emptyState(), problem: '' };
  try {
    return { state: parseState(raw), problem: '' };
  } catch {
    try {
      storage.setItem(`${STORAGE_KEY}:corrupt:${Date.now()}`, raw);
    } catch {
      /* لا مساحة كافية للنسخة الاحتياطية */
    }
    return { state: emptyState(), problem: 'corrupt' };
  }
}

export function saveState(state, storage) {
  try {
    (storage ?? globalThis.localStorage).setItem(STORAGE_KEY, JSON.stringify(state));
    return true;
  } catch {
    return false;
  }
}

export function parseState(text) {
  const data = JSON.parse(text);
  if (!data || typeof data !== 'object' || typeof data.days !== 'object' || !data.days || Array.isArray(data.days))
    throw new Error('ليس ملف نسخة احتياطية للمخطط اليومي.');
  if (data.version > DATA_VERSION) throw new Error('الملف من إصدار أحدث من التطبيق.');
  return normalizeState(data);
}

/** دمج نسخة مستوردة: الأيام المستوردة تحل محل المطابقة لها، وتبقى بقية أيامك. */
export function mergeStates(current, incoming) {
  const days = { ...current.days };
  for (const [key, day] of Object.entries(incoming.days)) if (hasContent(day)) days[key] = day;
  return { ...current, days };
}
