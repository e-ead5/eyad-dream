export default function Tooltip({ x, y, width, children }) {
  const half = 88;
  const left = Math.min(Math.max(x, half), Math.max(half, width - half));
  return (
    <div
      role="status" dir="rtl"
      className="pointer-events-none absolute z-10 w-44 -translate-x-1/2 -translate-y-full rounded-xl bg-ink px-3 py-2 text-center text-xs leading-relaxed text-white shadow-lg"
      style={{ left, top: Math.max(y - 8, 70) }}
    >
      {children}
    </div>
  );
}
