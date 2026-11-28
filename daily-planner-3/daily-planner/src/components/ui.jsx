import { useEffect, useId, useRef, useState } from 'react';
import { LuStar, LuX } from 'react-icons/lu';
import { categoryById, colorOf, priorityById } from '../lib/categories.js';
import { latinDigits, formatShort } from '../lib/time.js';
import { CATEGORY_ICONS } from './icons.js';

export const cx = (...parts) => parts.filter(Boolean).join(' ');

export function Card({ title, subtitle, action, className, children, ...rest }) {
  return (
    <section className={cx('card min-w-0 p-4 sm:p-5', className)} {...rest}>
      {(title || action) && (
        <header className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <div className="min-w-0">
            {title && <h2 className="text-lg font-bold">{title}</h2>}
            {subtitle && <p className="text-sm text-muted">{subtitle}</p>}
          </div>
          {action}
        </header>
      )}
      {children}
    </section>
  );
}

export function PageTitle({ title, subtitle, action }) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-3">
      <div className="min-w-0">
        <h1 className="text-2xl font-bold">{title}</h1>
        {subtitle && <p className="text-muted">{subtitle}</p>}
      </div>
      {action}
    </div>
  );
}

export function Progress({ value, color = 'var(--brand)', label, className }) {
  const v = Math.min(100, Math.max(0, value || 0));
  return (
    <div
      role="progressbar"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={v}
      className={cx('h-2.5 w-full overflow-hidden rounded-full bg-cream-deep', className)}
    >
      <div className="bar-fill h-full rounded-full" style={{ width: `${v}%`, background: color }} />
    </div>
  );
}

export function Ring({ value, size = 132, stroke = 12, track = 'var(--cream-deep)', color = 'var(--brand)', label, children }) {
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const v = Math.min(100, Math.max(0, value || 0));
  return (
    <div className="relative grid shrink-0 place-items-center" style={{ width: size, height: size }} role="img" aria-label={`${label}: ${v}%`}>
      <svg width={size} height={size} className="-rotate-90" aria-hidden="true">
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke={track} strokeWidth={stroke} />
        <circle
          cx={size / 2} cy={size / 2} r={r} fill="none" stroke={color} strokeWidth={stroke}
          strokeLinecap="round" strokeDasharray={c} strokeDashoffset={c * (1 - v / 100)}
          opacity={v ? 1 : 0} style={{ transition: 'stroke-dashoffset .6s ease' }}
        />
      </svg>
      <div className="absolute inset-0 grid place-content-center text-center">{children}</div>
    </div>
  );
}

export function Stat({ label, value, hint, tone, testId }) {
  return (
    <div className="card min-w-0 p-4" data-testid={testId}>
      <div className="text-sm text-muted">{label}</div>
      <div className={cx('mt-1 text-2xl font-bold', tone === 'brand' && 'text-brand-strong', tone === 'good' && 'text-good')}>{value}</div>
      {hint && <div className="text-xs text-muted">{hint}</div>}
    </div>
  );
}

export function CategoryTag({ id, className }) {
  const Icon = CATEGORY_ICONS[categoryById(id).id];
  return (
    <span className={cx('inline-flex items-center gap-1.5 text-sm text-muted', className)}>
      <Icon aria-hidden="true" style={{ color: colorOf(id) }} />
      {categoryById(id).name}
    </span>
  );
}

export function PriorityTag({ id }) {
  const tone = { high: 'bg-bad-soft text-bad', medium: 'bg-brand-soft text-brand-strong', low: 'bg-cream-deep text-muted' }[id];
  return <span className={cx('rounded-full px-2.5 py-0.5 text-xs font-semibold', tone)}>أولوية {priorityById(id).name}</span>;
}

export function Empty({ icon: Icon, title, children }) {
  return (
    <div className="rounded-2xl border border-dashed border-line bg-cream/60 px-4 py-8 text-center">
      {Icon && <Icon className="mx-auto mb-2 size-7 text-brand" aria-hidden="true" />}
      <p className="font-semibold">{title}</p>
      {children && <div className="mt-1 text-sm text-muted">{children}</div>}
    </div>
  );
}

export function Segmented({ value, onChange, options, label }) {
  return (
    <div role="group" aria-label={label} className="inline-flex flex-wrap gap-1 rounded-xl bg-cream-deep p-1">
      {options.map(([id, text]) => (
        <button
          key={id} type="button" aria-pressed={value === id} onClick={() => onChange(id)}
          className={cx('rounded-lg px-3 py-1 text-sm font-semibold transition-colors', value === id ? 'bg-surface text-brand-strong shadow-sm' : 'text-muted hover:text-ink')}
        >
          {text}
        </button>
      ))}
    </div>
  );
}

/** حقلان للساعات والدقائق. القيمة بالدقائق. */
export function DurationInput({ label, value, onChange, hideLabel }) {
  const id = useId();
  const split = (v) => ({ h: v >= 60 ? String(Math.floor(v / 60)) : '', m: v % 60 ? String(v % 60) : '' });
  const [text, setText] = useState(() => split(value));
  const emitted = useRef(value);
  useEffect(() => {
    if (value !== emitted.current) {
      emitted.current = value;
      setText(split(value));
    }
  }, [value]);

  const edit = (part, raw) => {
    const digits = latinDigits(raw).replace(/\D/g, '').slice(0, part === 'h' ? 2 : 3);
    const next = { ...text, [part]: digits };
    const total = Math.min(1440, Number(next.h || 0) * 60 + Number(next.m || 0));
    setText(next);
    emitted.current = total;
    onChange(total);
  };

  return (
    <fieldset className="min-w-0">
      <legend className={cx('mb-1 text-xs font-semibold text-muted', hideLabel && 'sr-only')}>{label}</legend>
      <div className="flex items-center gap-1.5">
        {[['h', 'ساعة'], ['m', 'دقيقة']].map(([part, unit]) => (
          <label key={part} htmlFor={`${id}-${part}`} className="field flex items-center gap-1 !py-1.5 !px-2 focus-within:border-brand">
            <input
              id={`${id}-${part}`} inputMode="numeric" autoComplete="off" placeholder="0" value={text[part]}
              aria-label={`${label} - ${unit}`}
              onChange={(e) => edit(part, e.target.value)}
              onBlur={() => setText(split(emitted.current))}
              className="w-full min-w-0 bg-transparent text-center font-semibold tabular-nums outline-none"
            />
            <span className="shrink-0 text-xs text-muted">{unit}</span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}

export function Modal({ title, onClose, children }) {
  const ref = useRef(null);
  const close = useRef(onClose);
  close.current = onClose;
  useEffect(() => {
    const previous = document.activeElement;
    const panel = ref.current;
    (panel.querySelector('[data-autofocus]') || panel).focus();
    const onKey = (e) => {
      if (e.key === 'Escape') close.current();
      if (e.key !== 'Tab') return;
      const items = [...panel.querySelectorAll('button, input, select, textarea')].filter((x) => !x.disabled);
      const [first, last] = [items[0], items.at(-1)];
      if (e.shiftKey && (document.activeElement === first || document.activeElement === panel)) { e.preventDefault(); last?.focus(); }
      else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first?.focus(); }
    };
    document.addEventListener('keydown', onKey);
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = '';
      previous?.focus?.();
    };
  }, []);
  return (
    <div className="fixed inset-0 z-40 flex items-end justify-center bg-black/35 sm:items-center sm:p-4" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div
        ref={ref} tabIndex={-1} role="dialog" aria-modal="true" aria-label={title}
        className="rise max-h-[92%] w-full max-w-lg overflow-y-auto rounded-t-3xl bg-surface p-5 pb-[calc(1.25rem+env(safe-area-inset-bottom,0px))] shadow-2xl outline-none sm:rounded-3xl"
      >
        <header className="mb-4 flex items-center justify-between gap-3">
          <h2 className="text-lg font-bold">{title}</h2>
          <button type="button" className="icon-btn" onClick={onClose} aria-label="إغلاق"><LuX /></button>
        </header>
        {children}
      </div>
    </div>
  );
}

export function Confirm({ title, children, confirmLabel, danger, onConfirm, onClose }) {
  return (
    <Modal title={title} onClose={onClose}>
      <div className="text-muted">{children}</div>
      <div className="mt-5 flex flex-wrap justify-end gap-2">
        <button type="button" className="btn btn-ghost" onClick={onClose} data-autofocus>إلغاء</button>
        <button type="button" className={cx('btn', danger ? 'btn-danger' : 'btn-primary')} onClick={() => { onConfirm(); onClose(); }}>{confirmLabel}</button>
      </div>
    </Modal>
  );
}

export function Stars({ value, onChange }) {
  const names = ['سيئ', 'دون المتوقع', 'مقبول', 'جيد', 'ممتاز'];
  return (
    <div className="flex flex-wrap items-center gap-3">
      <div role="radiogroup" aria-label="تقييم اليوم من 1 إلى 5" className="flex gap-1">
        {[1, 2, 3, 4, 5].map((n) => (
          <button
            key={n} type="button" role="radio" aria-checked={value === n} aria-label={`${n} من 5`}
            onClick={() => onChange(value === n ? 0 : n)}
            className="rounded-lg p-1 transition-transform hover:scale-110"
          >
            <LuStar className={cx('size-8', n <= value ? 'fill-brand text-brand' : 'text-muted/50')} />
          </button>
        ))}
      </div>
      <span className="text-sm text-muted">{value ? `${value} من 5 · ${names[value - 1]}` : 'اختر عدد النجوم'}</span>
    </div>
  );
}

export const Duration = ({ min }) => <span className="whitespace-nowrap tabular-nums">{formatShort(min)}</span>;
export const TimeRange = ({ start, end }) => <bdi dir="ltr" className="whitespace-nowrap tabular-nums">{start} – {end}</bdi>;
