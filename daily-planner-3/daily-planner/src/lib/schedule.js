import { slotEnd, timeToMin } from './time.js';

export const sortSlots = (slots) => [...slots].sort((a, b) => timeToMin(a.start) - timeToMin(b.start) || slotEnd(a) - slotEnd(b));

/** أزواج الفترات المتداخلة. التلاصق (10:00 تنتهي و10:00 تبدأ) ليس تعارضاً. */
export function findConflicts(slots) {
  const sorted = sortSlots(slots);
  const out = [];
  for (let i = 0; i < sorted.length; i++) {
    for (let j = i + 1; j < sorted.length; j++) {
      const a = sorted[i];
      const b = sorted[j];
      if (timeToMin(b.start) >= slotEnd(a)) break;
      out.push({ a, b, overlap: Math.min(slotEnd(a), slotEnd(b)) - timeToMin(b.start) });
    }
  }
  return out;
}

/** توزيع الفترات على أعمدة متجاورة حتى لا تتراكب بصرياً. */
export function layoutSlots(slots, minVisual = 25) {
  const items = sortSlots(slots).map((slot) => {
    const start = timeToMin(slot.start);
    return { slot, start, end: Math.max(slotEnd(slot), start + minVisual) };
  });
  const result = [];
  let cluster = [];
  let columns = [];
  let clusterEnd = -1;
  const flush = () => {
    for (const item of cluster) result.push({ ...item, cols: columns.length });
    cluster = [];
    columns = [];
  };
  for (const item of items) {
    if (item.start >= clusterEnd) flush();
    let col = columns.findIndex((end) => end <= item.start);
    if (col === -1) col = columns.push(0) - 1;
    columns[col] = item.end;
    cluster.push({ ...item, col });
    clusterEnd = Math.max(clusterEnd, item.end);
  }
  flush();
  return result;
}

/** أول فراغ في الجدول بطول `length` دقيقة بين `from` و`to`. */
export function findFreeSlot(slots, length, from = 8 * 60, to = 22 * 60) {
  let cursor = from;
  for (const s of sortSlots(slots)) {
    if (timeToMin(s.start) - cursor >= length) break;
    cursor = Math.max(cursor, slotEnd(s));
  }
  return cursor + length <= to ? { start: cursor, end: cursor + length } : null;
}
