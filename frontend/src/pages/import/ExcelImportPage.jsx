import { useState } from 'react';
import { api } from '../../api/client.js';
import PageHeader from '../../components/PageHeader.jsx';
import { useToast } from '../../components/Motion.jsx';
import { Icons } from '../../components/Icons.jsx';

const KIND_LABELS = {
  STACK_ARCHIVE: { label: 'أرشيف أستاك', color: 'var(--brand-700)' },
  CENTER_ARCHIVE: { label: 'أوامر سنتر', color: 'var(--info)' },
  VERIFIED_CUSTOMERS: { label: 'دليل العملاء المعتمدين', color: 'var(--success)' },
  WASTE: { label: 'شيت الهالك', color: 'var(--warning)' },
  CUSTOMER_LEDGER: { label: 'سجل عميل', color: 'var(--text-secondary)' },
  OTHER: { label: 'أخرى', color: 'var(--text-muted)' },
};

export default function ExcelImportPage() {
  const { showToast } = useToast();
  const [localPath, setLocalPath] = useState('c:\\Users\\Eslam Abbass Ramadan\\Desktop\\7-10-2026.xlsx');
  const [uploadedFile, setUploadedFile] = useState(null);
  const [mode, setMode] = useState('local'); // 'local' | 'upload'
  const [sheets, setSheets] = useState([]);
  const [selected, setSelected] = useState([]);
  const [scanning, setScanning] = useState(false);
  const [importing, setImporting] = useState(false);
  const [results, setResults] = useState([]);
  const [error, setError] = useState('');

  async function scanLocal() {
    setError('');
    setScanning(true);
    setResults([]);
    try {
      const { data } = await api.post('/import/preview-local', { filePath: localPath });
      setMode('local');
      setSheets(data.sheets || []);
      // Select 2026 & Verified Customers by default
      const defaults = (data.sheets || [])
        .filter((s) => s.year === 2026 || s.kind === 'VERIFIED_CUSTOMERS')
        .map((s) => s.name);
      setSelected(defaults);
      showToast(`تم فحص الملف واكتشاف ${data.sheets?.length || 0} شيت`);
    } catch (err) {
      setError(err.response?.data?.error || err.message);
    } finally {
      setScanning(false);
    }
  }

  async function handleFileUpload(e) {
    const file = e.target.files?.[0];
    if (!file) return;
    setError('');
    setScanning(true);
    setResults([]);
    setUploadedFile(file);
    try {
      const buf = await file.arrayBuffer();
      const { data } = await api.post('/import/preview-upload', buf, {
        headers: { 'Content-Type': 'application/octet-stream' },
        timeout: 60000,
      });
      setMode('upload');
      setSheets(data.sheets || []);
      setSelected((data.sheets || []).filter((s) => s.year === 2026 || s.kind === 'VERIFIED_CUSTOMERS').map((s) => s.name));
      showToast(`تمت قراءة ${file.name} بنجاح`);
    } catch (err) {
      setError(err.response?.data?.error || err.message);
    } finally {
      setScanning(false);
    }
  }

  function toggleSheet(name) {
    setSelected((prev) => (prev.includes(name) ? prev.filter((x) => x !== name) : [...prev, name]));
  }

  async function executeImport() {
    if (selected.length === 0) return;
    setError('');
    setImporting(true);
    try {
      let data;
      if (mode === 'local') {
        const res = await api.post('/import/execute-local', { filePath: localPath, sheets: selected }, { timeout: 180000 });
        data = res.data;
      } else {
        const buf = await uploadedFile.arrayBuffer();
        const q = encodeURIComponent(selected.map(encodeURIComponent).join(','));
        const res = await api.post(`/import/execute-upload?sheets=${q}&name=${encodeURIComponent(uploadedFile.name)}`, buf, {
          headers: { 'Content-Type': 'application/octet-stream' },
          timeout: 180000,
        });
        data = res.data;
      }
      setResults(data.results || []);
      showToast('تم استيراد الشيتات المختارة إلى قاعدة البيانات بنجاح');
    } catch (err) {
      setError(err.response?.data?.error || err.message);
    } finally {
      setImporting(false);
    }
  }

  return (
    <div>
      <PageHeader
        title="مركز استيراد ملفات الإكسل"
        subtitle="فحص واستيراد شيتات الأرشيف (2011–2026) وشيتات السنتر (2014–2026) ودليل العملاء المعتمدين"
        icon={<Icons.FileSpreadsheet size={20} />}
      />

      <div className="grid-2 mb-4">
        {/* Local Path Card */}
        <div className="card">
          <h3 className="mb-2">1. مسار الملف على الجهاز</h3>
          <p className="text-muted mb-3" style={{ fontSize: 12.5 }}>
            فحص مباشر لملف الإكسل دون الحاجة لإعادة رفعه:
          </p>
          <div style={{ display: 'flex', gap: 8 }}>
            <input value={localPath} onChange={(e) => setLocalPath(e.target.value)} dir="ltr" />
            <button className="btn" onClick={scanLocal} disabled={scanning}>
              <Icons.Search size={15} /><span>{scanning ? 'جاري الفحص...' : 'فحص الشيتات'}</span>
            </button>
          </div>
        </div>

        {/* Upload Card */}
        <div className="card">
          <h3 className="mb-2">2. أو رفع ملف Excel جديد (.xlsx)</h3>
          <p className="text-muted mb-3" style={{ fontSize: 12.5 }}>
            اختر أي ملف إكسل محدث لمعاينة الشيتات واستيرادها:
          </p>
          <label className="btn-secondary" style={{ display: 'inline-flex', cursor: 'pointer' }}>
            <Icons.Upload size={16} />
            <span>{uploadedFile ? uploadedFile.name : 'اختيار ملف Excel'}</span>
            <input type="file" accept=".xlsx,.xls" onChange={handleFileUpload} style={{ display: 'none' }} />
          </label>
        </div>
      </div>

      {error && <div className="alert alert-danger"><Icons.AlertTriangle size={16} /><span>{error}</span></div>}

      {sheets.length > 0 && (
        <div className="card mb-4">
          <div className="flex-between mb-3">
            <div>
              <h3 style={{ margin: 0 }}>الشيتات المكتشفة ({sheets.length})</h3>
              <p className="text-muted" style={{ fontSize: 12.5 }}>اختر الشيتات المراد استيرادها (يتم التحديث بدون تكرار)</p>
            </div>
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
              <button type="button" className="btn-secondary btn-sm" onClick={() => setSelected(sheets.filter((s) => ['STACK_ARCHIVE', 'CENTER_ARCHIVE', 'VERIFIED_CUSTOMERS'].includes(s.kind)).map((s) => s.name))}>
                تحديد الكل المدعوم
              </button>
              <button type="button" className="btn-secondary btn-sm" onClick={() => setSelected([])}>إلغاء التحديد</button>
              <button type="button" className="btn" onClick={executeImport} disabled={importing || selected.length === 0}>
                <Icons.Save size={15} />
                <span>{importing ? 'جاري الاستيراد...' : `بدء الاستيراد (${selected.length})`}</span>
              </button>
            </div>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(220px, 1fr))', gap: 10 }}>
            {sheets.map((s) => {
              const supported = ['STACK_ARCHIVE', 'CENTER_ARCHIVE', 'VERIFIED_CUSTOMERS'].includes(s.kind);
              const checked = selected.includes(s.name);
              const meta = KIND_LABELS[s.kind] || KIND_LABELS.OTHER;
              return (
                <div
                  key={s.name}
                  onClick={() => supported && toggleSheet(s.name)}
                  style={{
                    padding: '10px 12px', borderRadius: 10,
                    border: checked ? '1.5px solid var(--brand-600)' : '1px solid var(--border)',
                    background: checked ? 'var(--brand-50)' : 'var(--bg-subtle)',
                    opacity: supported ? 1 : 0.55,
                    cursor: supported ? 'pointer' : 'not-allowed',
                  }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 4 }}>
                    <strong style={{ fontSize: 13 }}>{s.name}</strong>
                    {supported && (
                      <input type="checkbox" checked={checked} onChange={() => {}} style={{ width: 'auto' }} />
                    )}
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 11.5 }}>
                    <span style={{ color: meta.color, fontWeight: 700 }}>{meta.label}</span>
                    <span className="tabular-nums text-muted">{s.estimated_rows.toLocaleString('ar-EG')} صف</span>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {results.length > 0 && (
        <div className="card">
          <h3 className="mb-3" style={{ color: 'var(--success)' }}>نتائج الاستيراد</h3>
          <div className="table-container">
            <table>
              <thead>
                <tr><th>الشيت</th><th>النوع</th><th>السنة</th><th>المقروء</th><th>المحفوظ / المحدث</th></tr>
              </thead>
              <tbody>
                {results.map((r, i) => (
                  <tr key={i}>
                    <td><strong>{r.sheet}</strong></td>
                    <td>{KIND_LABELS[r.kind]?.label || r.kind}</td>
                    <td className="tabular-nums">{r.year || '—'}</td>
                    <td className="tabular-nums">{r.parsed}</td>
                    <td className="tabular-nums" style={{ color: 'var(--success)', fontWeight: 700 }}>{r.upserted}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
