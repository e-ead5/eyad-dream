import { useState } from 'react';
import { LuCopy, LuDownload, LuTrash2, LuUpload } from 'react-icons/lu';
import { Card, Confirm, Modal, PageTitle } from '../components/ui.jsx';
import { withDemoData, withoutDemoData } from '../lib/demo.js';
import { saveFile } from '../lib/files.js';
import { emptyState, hasContent } from '../lib/model.js';
import { mergeStates, parseState } from '../lib/storage.js';
import { daysCount } from '../lib/time.js';
import { useStore } from '../state/store.jsx';

export default function Data() {
  const { state, setState, today, notify } = useStore();
  const [confirm, setConfirm] = useState(null);
  const [incoming, setIncoming] = useState(null);
  const [error, setError] = useState('');
  const [backupText, setBackupText] = useState('');
  const count = Object.values(state.days).filter(hasContent).length;
  const demoCount = Object.values(state.days).filter((d) => d.demo).length;
  const backup = () => JSON.stringify(state, null, 2);

  const download = async () => {
    try {
      await saveFile(`daily-planner-${today}.json`, backup());
    } catch (e) {
      if (e?.code === 'declined') return;
      setBackupText(backup());
    }
  };
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(backup());
      notify('نُسخت النسخة الاحتياطية.');
    } catch {
      setBackupText(backup());
    }
  };
  const readFile = async (e) => {
    const file = e.target.files[0];
    e.target.value = '';
    if (!file) return;
    setError('');
    try {
      setIncoming(parseState(await file.text()));
    } catch (err) {
      setError(err instanceof SyntaxError ? 'تعذرت قراءة الملف. اختر ملف JSON صدّرته من هذا التطبيق.' : err.message);
    }
  };
  const apply = (mode) => {
    setState((s) => (mode === 'replace' ? incoming : mergeStates(s, incoming)));
    setIncoming(null);
    notify('استُوردت البيانات.');
  };

  return (
    <>
      <PageTitle title="البيانات والإعدادات" subtitle={`محفوظ في هذا المتصفح: ${daysCount(count)}`} />
      <Card title="النسخ الاحتياطي" subtitle="البيانات تبقى على هذا الجهاز وهذا المتصفح فقط. احتفظ بنسخة أو انقلها لجهاز آخر.">
        <div className="flex flex-wrap gap-2">
          <button type="button" className="btn btn-primary" onClick={download}><LuDownload aria-hidden="true" />تنزيل نسخة</button>
          <button type="button" className="btn btn-ghost" onClick={copy}><LuCopy aria-hidden="true" />نسخ كنص</button>
          <label className="btn btn-ghost cursor-pointer has-focus-visible:outline-2 has-focus-visible:outline-brand-strong">
            <LuUpload aria-hidden="true" />استيراد نسخة
            <input id="import-file" type="file" accept=".json,application/json" className="sr-only" onChange={readFile} />
          </label>
        </div>
        {error && <p role="alert" className="mt-3 rounded-xl bg-bad-soft p-3 text-sm text-bad">{error}</p>}
        {backupText && (
          <label className="mt-3 block text-sm">
            انسخ النص التالي واحفظه في ملف ينتهي بـ .json
            <textarea readOnly rows={6} dir="ltr" className="field mt-1 text-xs" value={backupText} onFocus={(e) => e.target.select()} />
          </label>
        )}
      </Card>
      <Card title="بداية اليوم" subtitle="إن كنت تسهر، فاجعل ما بعد منتصف الليل تابعاً لليوم نفسه.">
        <label className="flex flex-wrap items-center gap-2">
          يبدأ يومي الجديد عند
          <select id="day-start" className="field !w-auto" value={state.settings.dayStartHour} onChange={(e) => setState((s) => ({ ...s, settings: { ...s.settings, dayStartHour: Number(e.target.value) } }))}>
            {['منتصف الليل', 'الساعة 1 فجراً', 'الساعة 2 فجراً', 'الساعة 3 فجراً', 'الساعة 4 فجراً', 'الساعة 5 فجراً', 'الساعة 6 صباحاً'].map((t, i) => <option key={t} value={i}>{t}</option>)}
          </select>
        </label>
      </Card>
      <Card title="بيانات تجريبية" subtitle="أسبوعان من الأمثلة لتجربة الرسوم والتقارير. لا تكتب فوق أيامك.">
        <div className="flex flex-wrap gap-2">
          <button type="button" className="btn btn-soft" disabled={demoCount > 0} onClick={() => { setState((s) => withDemoData(s, today)); notify('أضيفت البيانات التجريبية.'); }}>أضف بيانات تجريبية</button>
          <button type="button" className="btn btn-ghost" disabled={!demoCount} onClick={() => setConfirm('demo')}>حذف التجريبية ({daysCount(demoCount)})</button>
        </div>
      </Card>
      <Card title="مسح كل شيء" subtitle="يحذف جميع الأيام والتقارير والإعدادات من هذا المتصفح.">
        <button type="button" className="btn btn-ghost !text-bad" disabled={!count} onClick={() => setConfirm('all')}><LuTrash2 aria-hidden="true" />حذف جميع البيانات</button>
      </Card>

      {confirm === 'demo' && (
        <Confirm title="حذف البيانات التجريبية؟" confirmLabel="احذفها" danger onClose={() => setConfirm(null)} onConfirm={() => { setState(withoutDemoData); notify('حُذفت البيانات التجريبية.'); }}>
          ستُحذف الأيام التجريبية وأي تعديل أجريته عليها. أيامك الأخرى تبقى كما هي.
        </Confirm>
      )}
      {confirm === 'all' && (
        <Confirm title="حذف جميع البيانات؟" confirmLabel="نعم، احذف الكل" danger onClose={() => setConfirm(null)} onConfirm={() => { setState(emptyState()); notify('حُذفت جميع البيانات.'); }}>
          لا يمكن التراجع عن هذه الخطوة. نزّل نسخة احتياطية أولاً إن أردت الاحتفاظ بسجلك.
        </Confirm>
      )}
      {incoming && (
        <Modal title="استيراد النسخة" onClose={() => setIncoming(null)}>
          <p>عدد الأيام في النسخة: {Object.values(incoming.days).filter(hasContent).length}.</p>
          <p className="mt-2 text-sm text-muted"><b>الدمج</b> يضيفها إلى بياناتك، والأيام المتطابقة تؤخذ من الملف. <b>الاستبدال</b> يمسح بياناتك الحالية.</p>
          <div className="mt-5 flex flex-wrap justify-end gap-2">
            <button type="button" className="btn btn-ghost" onClick={() => setIncoming(null)}>إلغاء</button>
            <button type="button" className="btn btn-ghost !text-bad" onClick={() => apply('replace')}>استبدال</button>
            <button type="button" className="btn btn-primary" onClick={() => apply('merge')} data-autofocus>دمج</button>
          </div>
        </Modal>
      )}
    </>
  );
}
