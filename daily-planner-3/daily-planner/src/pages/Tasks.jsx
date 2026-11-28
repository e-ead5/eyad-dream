import { useState } from 'react';
import { LuCheck, LuListChecks, LuPencil, LuPlus, LuTrash2 } from 'react-icons/lu';
import { Card, CategoryTag, DurationInput, Empty, Modal, PageTitle, PriorityTag, Progress, Segmented, cx } from '../components/ui.jsx';
import { ALL_CATEGORIES, PRIORITIES } from '../lib/categories.js';
import { addTask, removeTask, restoreTask, sortTasks, updateTask } from '../lib/model.js';
import { dayStats } from '../lib/stats.js';
import { formatShort } from '../lib/time.js';
import { useStore } from '../state/store.jsx';

const BLANK = { title: '', category: 'self', estimate: 30, priority: 'medium' };

function TaskForm({ initial, submitLabel, onSubmit, autoFocus, idPrefix }) {
  const [task, setTask] = useState(initial);
  const set = (patch) => setTask((t) => ({ ...t, ...patch }));
  const submit = (e) => {
    e.preventDefault();
    if (!task.title.trim()) return;
    onSubmit({ title: task.title.trim(), category: task.category, estimate: task.estimate, priority: task.priority });
    setTask({ ...initial, category: task.category });
  };
  return (
    <form onSubmit={submit} className="grid gap-3 md:grid-cols-2">
      <label className="md:col-span-2">
        <span className="mb-1 block text-xs font-semibold text-muted">المهمة</span>
        <input id={`${idPrefix}-title`} className="field" maxLength={300} placeholder="ماذا تريد أن تنجز؟" value={task.title} onChange={(e) => set({ title: e.target.value })} data-autofocus={autoFocus ? true : undefined} />
      </label>
      <label>
        <span className="mb-1 block text-xs font-semibold text-muted">الفئة</span>
        <select id={`${idPrefix}-category`} className="field" value={task.category} onChange={(e) => set({ category: e.target.value })}>
          {ALL_CATEGORIES.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
        </select>
      </label>
      <DurationInput label="الوقت المتوقع" value={task.estimate} onChange={(v) => set({ estimate: v })} />
      <div>
        <span className="mb-1 block text-xs font-semibold text-muted">الأولوية</span>
        <Segmented label="الأولوية" value={task.priority} onChange={(priority) => set({ priority })} options={PRIORITIES.map((p) => [p.id, p.name])} />
      </div>
      <div className="flex items-end justify-end">
        <button type="submit" className="btn btn-primary" disabled={!task.title.trim()}>{submitLabel}</button>
      </div>
    </form>
  );
}

function TaskRow({ task, onEdit }) {
  const { date, updateDay, notify } = useStore();
  const remove = () => {
    updateDay(date, (d) => removeTask(d, task.id));
    notify('حُذفت المهمة.', { label: 'تراجع', run: () => updateDay(date, (d) => restoreTask(d, task)) });
  };
  return (
    <li className="flex items-start gap-3 rounded-2xl border border-line bg-surface p-3" data-testid="task-row">
      <button
        type="button" role="checkbox" aria-checked={task.done} aria-label={`إتمام: ${task.title}`}
        onClick={() => updateDay(date, (d) => updateTask(d, task.id, { done: !task.done }))}
        className={cx('mt-0.5 grid size-7 shrink-0 place-items-center rounded-lg border-2 transition-colors', task.done ? 'border-good bg-good text-white' : 'border-brand/60 hover:bg-brand-soft')}
      >
        {task.done && <LuCheck className="size-4" aria-hidden="true" />}
      </button>
      <div className="min-w-0 flex-1">
        <p className={cx('break-words font-semibold', task.done && 'text-muted line-through')}>{task.title}</p>
        <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1">
          <PriorityTag id={task.priority} />
          <CategoryTag id={task.category} />
          {task.estimate > 0 && <span className="text-sm text-muted">{formatShort(task.estimate)}</span>}
        </div>
      </div>
      <div className="flex flex-col sm:flex-row">
        <button type="button" className="icon-btn" onClick={() => onEdit(task)} aria-label={`تعديل: ${task.title}`}><LuPencil /></button>
        <button type="button" className="icon-btn hover:!text-bad" onClick={remove} aria-label={`حذف: ${task.title}`}><LuTrash2 /></button>
      </div>
    </li>
  );
}

export default function Tasks() {
  const { day, date, updateDay, notify } = useStore();
  const [editing, setEditing] = useState(null);
  const [filter, setFilter] = useState('all');
  const stats = dayStats(day);
  const visible = sortTasks(day.tasks).filter((t) => filter === 'all' || t.category === filter);
  const open = visible.filter((t) => !t.done);
  const done = visible.filter((t) => t.done);
  const openTime = open.reduce((n, t) => n + t.estimate, 0);

  const column = (title, list, emptyText) => (
    <Card title={`${title} (${list.length})`} subtitle={title === 'غير المكتملة' && openTime ? `الوقت المتوقع ${formatShort(openTime)} · مرتبة حسب الأولوية` : undefined} aria-label={title}>
      {list.length ? <ul className="m-0 flex list-none flex-col gap-2 p-0">{list.map((t) => <TaskRow key={t.id} task={t} onEdit={setEditing} />)}</ul> : <Empty icon={LuListChecks} title={emptyText} />}
    </Card>
  );

  return (
    <>
      <PageTitle title="مهامي اليوم" subtitle={stats.tasksTotal ? `أنجزت ${stats.tasksDone} من ${stats.tasksTotal}` : 'أضف مهامك ورتبها حسب الأولوية.'} />
      {stats.tasksTotal > 0 && <Progress value={stats.tasksPct} label="إنجاز المهام" />}
      <Card title="مهمة جديدة" action={<LuPlus className="size-5 text-brand" aria-hidden="true" />}>
        <TaskForm idPrefix="new" initial={BLANK} submitLabel="أضف المهمة" onSubmit={(t) => { updateDay(date, (d) => addTask(d, t)); notify('أضيفت المهمة.'); }} />
      </Card>
      <label className="flex flex-wrap items-center gap-2 text-sm font-semibold">
        عرض فئة
        <select className="field !w-auto" value={filter} onChange={(e) => setFilter(e.target.value)}>
          <option value="all">كل الفئات</option>
          {ALL_CATEGORIES.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
        </select>
      </label>
      <div className="grid items-start gap-4 sm:gap-5 lg:grid-cols-2">
        {column('غير المكتملة', open, stats.tasksTotal && !stats.tasksOpen ? 'أنجزت كل مهامك' : 'لا توجد مهام معلقة')}
        {column('المكتملة', done, 'لم تكتمل أي مهمة بعد')}
      </div>
      {editing && (
        <Modal title="تعديل المهمة" onClose={() => setEditing(null)}>
          <TaskForm idPrefix="edit" initial={editing} submitLabel="احفظ التعديل" autoFocus onSubmit={(t) => { updateDay(date, (d) => updateTask(d, editing.id, t)); setEditing(null); }} />
        </Modal>
      )}
    </>
  );
}
