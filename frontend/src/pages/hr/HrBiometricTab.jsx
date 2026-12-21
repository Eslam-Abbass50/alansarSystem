import { useState } from 'react';
import { api, API_BASE_URL } from '../../api/client.js';
import { useToast } from '../../components/Motion.jsx';
import { Icons } from '../../components/Icons.jsx';

export default function HrBiometricTab({ devices, onReload }) {
  const { showToast } = useToast();
  const [form, setForm] = useState({
    name: '',
    brand: 'ZKTECO',
    ip_address: '192.168.1.201',
    port: 4370,
    device_serial: '',
    location: 'بوابة المصنع الرئيسية',
    sync_mode: 'BRIDGE_AGENT',
  });
  const [saving, setSaving] = useState(false);

  // Import file state
  const [selectedDeviceId, setSelectedDeviceId] = useState('');
  const [rawText, setRawText] = useState('');
  const [fileName, setFileName] = useState('');
  const [base64Data, setBase64Data] = useState('');
  const [importing, setImporting] = useState(false);
  const [syncResult, setSyncResult] = useState(null);

  // Quick test punch
  const [testPin, setTestPin] = useState('');
  const [testType, setTestType] = useState('AUTO');
  const [testing, setTesting] = useState(false);

  // Active device bridge preview
  const [bridgeDevice, setBridgeDevice] = useState(null);

  const publicApiBase = API_BASE_URL.startsWith('http')
    ? API_BASE_URL
    : `${window.location.origin}${API_BASE_URL}`;
  const backendOrigin = publicApiBase.replace(/\/api$/, '');

  async function addDevice(e) {
    e.preventDefault();
    setSaving(true);
    try {
      await api.post('/hr/devices', form);
      showToast('تم إضافة جهاز البصمة وتوليد مفتاح الربط');
      setForm({
        name: '',
        brand: 'ZKTECO',
        ip_address: '192.168.1.201',
        port: 4370,
        device_serial: '',
        location: 'بوابة المصنع الرئيسية',
        sync_mode: 'BRIDGE_AGENT',
      });
      onReload();
    } catch (err) {
      showToast(err.response?.data?.error || 'تعذر حفظ الجهاز', 'error');
    } finally {
      setSaving(false);
    }
  }

  async function toggleDevice(d) {
    await api.put(`/hr/devices/${d.id}`, { is_active: !d.is_active });
    showToast(d.is_active ? 'تم إيقاف الجهاز' : 'تم تفعيل الجهاز');
    onReload();
  }

  async function regenToken(d) {
    await api.post(`/hr/devices/${d.id}/regenerate-token`);
    showToast('تم تحديث رمز الأمان (API Token)');
    onReload();
  }

  async function deleteDevice(d) {
    await api.delete(`/hr/devices/${d.id}`);
    showToast('تم حذف الجهاز');
    onReload();
  }

  function handleFileSelect(e) {
    const file = e.target.files?.[0];
    if (!file) return;
    setFileName(file.name);
    const reader = new FileReader();
    reader.onload = () => {
      const result = String(reader.result || '');
      const b64 = result.includes(',') ? result.split(',')[1] : result;
      setBase64Data(b64);
    };
    reader.readAsDataURL(file);
  }

  async function importLogFile(e) {
    e.preventDefault();
    if (!base64Data && !rawText.trim()) {
      showToast('اختر ملف بصمة أو الصق البيانات أولاً', 'error');
      return;
    }
    setImporting(true);
    try {
      const { data } = await api.post('/hr/biometric/import-file', {
        device_id: selectedDeviceId || undefined,
        file_name: fileName,
        base64_data: base64Data || undefined,
        raw_text: rawText.trim() || undefined,
      });
      setSyncResult(data);
      setBase64Data('');
      setFileName('');
      setRawText('');
      showToast(`تم استيراد ${data.total_punches} بصمة وتحديث ${data.days_updated} سجل`);
      onReload();
    } catch (err) {
      showToast(err.response?.data?.error || 'فشل قراءة ملف البصمة', 'error');
    } finally {
      setImporting(false);
    }
  }

  async function sendTestPunch(e) {
    e.preventDefault();
    if (!testPin.trim()) return;
    setTesting(true);
    try {
      const { data } = await api.post('/hr/biometric/test-push', {
        pin: testPin.trim(),
        punch_type: testType,
        device_id: selectedDeviceId || devices[0]?.id || undefined,
      });
      setSyncResult(data);
      showToast(`تم تسجيل بصمة فورية للرقم #${testPin.trim()}`);
      setTestPin('');
      onReload();
    } catch (err) {
      showToast(err.response?.data?.error || 'تعذر تسجيل البصمة', 'error');
    } finally {
      setTesting(false);
    }
  }

  function downloadBridgeScript(dev) {
    const code = `// Al-Ansar ERP — Local Biometric Bridge (${dev.name})
// Install once: npm install node-zklib
// Run: node bridge-${dev.id.slice(-4)}.mjs
import ZKLib from 'node-zklib';

const BACKEND_URL = '${backendOrigin}';
const DEVICE_TOKEN = '${dev.api_token}';
const DEVICE_IP = '${dev.ip_address || '192.168.1.201'}';
const DEVICE_PORT = ${Number(dev.port || 4370)};

async function syncOnce() {
  const zk = new ZKLib(DEVICE_IP, DEVICE_PORT, 10000, 4000);
  try {
    await zk.createSocket();
    const res = await zk.getAttendances();
    const punches = (res?.data || []).map((l) => ({
      pin: String(l.deviceUserId || l.userSn || '').trim(),
      timestamp: new Date(l.recordTime),
      punch_type: 'AUTO',
      verify_mode: 'FP',
    }));
    if (!punches.length) return;
    const r = await fetch(BACKEND_URL + '/api/hr/biometric/push', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-device-token': DEVICE_TOKEN },
      body: JSON.stringify({ punches }),
    });
    console.log(new Date().toISOString(), await r.json());
  } catch (err) {
    console.error('Sync error:', err.message);
  } finally {
    try { await zk.disconnect(); } catch {}
  }
}

syncOnce();
setInterval(syncOnce, 60000);
`;
    const blob = new Blob([code], { type: 'application/javascript' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `zk-bridge-${dev.name.replace(/\s+/g, '_')}.mjs`;
    a.click();
    URL.revokeObjectURL(url);
    showToast('تم تحميل سكريبت الربط المحلي لجهاز البصمة');
  }

  return (
    <div>
      {/* 1. Register New Biometric Device */}
      <div className="card mb-4">
        <div className="flex-between mb-3">
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <Icons.Fingerprint size={19} style={{ color: 'var(--brand-600)' }} />
            <h3 style={{ margin: 0 }}>تسجيل وربط جهاز البصمة</h3>
          </div>
          <span className="badge badge-BRAND">يدعم ZKTeco / Hikvision / Anviz / USB</span>
        </div>

        <form onSubmit={addDevice} className="grid-4" style={{ alignItems: 'end' }}>
          <div className="form-group" style={{ marginBottom: 0 }}>
            <label>اسم الجهاز *</label>
            <input
              placeholder="مثال: بصمة بوابة الإنتاج"
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              required
            />
          </div>
          <div className="form-group" style={{ marginBottom: 0 }}>
            <label>الماركة</label>
            <select value={form.brand} onChange={(e) => setForm({ ...form, brand: e.target.value })}>
              <option value="ZKTECO">ZKTeco</option>
              <option value="HIKVISION">Hikvision</option>
              <option value="ANVIZ">Anviz</option>
              <option value="GENERIC">جهاز عام / Excel</option>
            </select>
          </div>
          <div className="form-group" style={{ marginBottom: 0 }}>
            <label>عنوان الشبكة (IP)</label>
            <input
              placeholder="192.168.1.201"
              value={form.ip_address}
              onChange={(e) => setForm({ ...form, ip_address: e.target.value })}
            />
          </div>
          <div className="form-group" style={{ marginBottom: 0 }}>
            <label>المنفذ (Port)</label>
            <input
              type="number"
              value={form.port}
              onChange={(e) => setForm({ ...form, port: Number(e.target.value) })}
            />
          </div>
          <div className="form-group" style={{ marginBottom: 0 }}>
            <label>السيريال (SN لنظام ADMS)</label>
            <input
              placeholder="اختياري (مثال: BRM922...)"
              value={form.device_serial}
              onChange={(e) => setForm({ ...form, device_serial: e.target.value })}
            />
          </div>
          <div className="form-group" style={{ marginBottom: 0 }}>
            <label>الموقع</label>
            <input
              value={form.location}
              onChange={(e) => setForm({ ...form, location: e.target.value })}
            />
          </div>
          <div className="form-group" style={{ marginBottom: 0 }}>
            <label>طريقة الربط</label>
            <select value={form.sync_mode} onChange={(e) => setForm({ ...form, sync_mode: e.target.value })}>
              <option value="BRIDGE_AGENT">ربط آلي عبر جهاز الكمبيوتر (LAN Bridge)</option>
              <option value="ADMS_PUSH">دفع مباشر (ZKTeco ADMS Cloud)</option>
              <option value="FILE_IMPORT">استيراد ملف USB / Excel</option>
            </select>
          </div>
          <button type="submit" className="btn" disabled={saving}>
            <Icons.Plus size={16} />
            <span>{saving ? 'جاري الحفظ...' : 'إضافة الجهاز'}</span>
          </button>
        </form>
      </div>

      {/* 2. Connected Devices List */}
      {devices.length > 0 && (
        <div className="grid-2 mb-4">
          {devices.map((d) => (
            <div key={d.id} className="card" style={{ borderRight: `4px solid ${d.is_active ? 'var(--success)' : 'var(--text-muted)'}` }}>
              <div className="flex-between mb-2">
                <div>
                  <strong style={{ fontSize: 15 }}>{d.name}</strong>
                  <div className="text-muted" style={{ fontSize: 12 }}>
                    {d.brand} • {d.location} • <span className="tabular-nums">{d.ip_address}:{d.port}</span>
                    {d.device_serial ? ` • SN: ${d.device_serial}` : ''}
                  </div>
                </div>
                <span className={`badge ${d.is_active ? 'badge-COMPLETED' : 'badge-CANCELLED'}`}>
                  {d.is_active ? 'متصل / مفعل' : 'متوقف'}
                </span>
              </div>

              <div style={{ padding: 10, borderRadius: 8, background: 'var(--bg-subtle)', border: '1px solid var(--border)', fontSize: 12, marginBottom: 10 }}>
                <div className="flex-between" style={{ gap: 6 }}>
                  <span className="text-muted">مفتاح الربط (API Token):</span>
                  <code style={{ fontSize: 11, direction: 'ltr', wordBreak: 'break-all' }}>{d.api_token}</code>
                </div>
                <div className="flex-between" style={{ marginTop: 6 }}>
                  <span className="text-muted">آخر مزامنة:</span>
                  <span className="tabular-nums">
                    {d.last_sync_at ? `${new Date(d.last_sync_at).toLocaleString('ar-EG')} (${d.last_sync_count} بصمة)` : 'لم تتم مزامنة بعد'}
                  </span>
                </div>
              </div>

              <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                <button type="button" className="btn btn-sm" onClick={() => downloadBridgeScript(d)}>
                  <Icons.Download size={14} /><span>تحميل سكريبت الربط</span>
                </button>
                <button type="button" className="btn-secondary btn-sm" onClick={() => setBridgeDevice(bridgeDevice?.id === d.id ? null : d)}>
                  <Icons.Code size={14} /><span>بيانات API / ADMS</span>
                </button>
                <button type="button" className="btn-secondary btn-sm" onClick={() => regenToken(d)}>
                  <Icons.RotateCcw size={14} /><span>تغيير التوكن</span>
                </button>
                <button type="button" className="btn-secondary btn-sm" onClick={() => toggleDevice(d)}>
                  <span>{d.is_active ? 'إيقاف' : 'تفعيل'}</span>
                </button>
                <button type="button" className="btn-danger btn-icon" onClick={() => deleteDevice(d)} title="حذف">
                  <Icons.Trash size={14} />
                </button>
              </div>

              {bridgeDevice?.id === d.id && (
                <div className="mt-2" style={{ padding: 10, borderRadius: 8, background: '#0f172a', color: '#e2e8f0', fontSize: 11.5, direction: 'ltr', textAlign: 'left' }}>
                  <div><strong>Push Endpoint (POST):</strong> {backendOrigin}/api/hr/biometric/push</div>
                  <div><strong>Header:</strong> x-device-token: {d.api_token}</div>
                  <div><strong>ZKTeco ADMS Path:</strong> {backendOrigin}/api/hr/biometric/iclock/cdata</div>
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      {/* 3. File Upload + Quick Punch Simulator */}
      <div className="grid-2">
        <div className="card">
          <h3 className="mb-2">استيراد سجل جهاز البصمة (فلاشة USB / Excel)</h3>
          <p className="text-muted mb-3" style={{ fontSize: 12.5 }}>
            ارفع ملف <code>1_attlog.dat</code> أو <code>.txt</code> أو <code>.csv</code> أو <code>.xlsx</code> المستخرج من جهاز البصمة ليتم ربطه تلقائياً بأكواد البصمة (PIN) للموظفين.
          </p>

          <form onSubmit={importLogFile}>
            {devices.length > 0 && (
              <div className="form-group">
                <label>الجهاز المصدر (اختياري)</label>
                <select value={selectedDeviceId} onChange={(e) => setSelectedDeviceId(e.target.value)}>
                  <option value="">— اختر جهاز البصمة —</option>
                  {devices.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
                </select>
              </div>
            )}

            <div className="form-group">
              <label>اختيار ملف السجل (.dat / .txt / .csv / .xlsx)</label>
              <input type="file" accept=".dat,.txt,.csv,.xlsx,.xls" onChange={handleFileSelect} />
              {fileName && <div className="text-success" style={{ fontSize: 12, marginTop: 4 }}>تم تجهيز الملف: {fileName}</div>}
            </div>

            <div className="form-group">
              <label>أو الصق سطور البصمة مباشرة</label>
              <textarea
                rows={4}
                style={{ direction: 'ltr', fontFamily: 'monospace', fontSize: 12 }}
                placeholder={'101\t2026-12-21 08:05:12\t1\t0\n101\t2026-12-21 16:12:40\t1\t1'}
                value={rawText}
                onChange={(e) => setRawText(e.target.value)}
              />
            </div>

            <button type="submit" className="btn" disabled={importing}>
              <Icons.Upload size={16} />
              <span>{importing ? 'جاري الاستيراد والمعالجة...' : 'رفع ومزامنة البصمات'}</span>
            </button>
          </form>
        </div>

        <div className="card">
          <h3 className="mb-2">اختبار بصمة فورية (أو تسجيل سريع بالـ PIN)</h3>
          <p className="text-muted mb-3" style={{ fontSize: 12.5 }}>
            لتجربة الربط الفوري أو تسجيل حركة دخول/خروج لحظية برقم الموظف المسجل على جهاز البصمة (PIN).
          </p>

          <form onSubmit={sendTestPunch} className="grid-2" style={{ alignItems: 'end' }}>
            <div className="form-group" style={{ marginBottom: 0 }}>
              <label>رقم البصمة (PIN) *</label>
              <input
                placeholder="مثال: 101"
                value={testPin}
                onChange={(e) => setTestPin(e.target.value)}
                required
              />
            </div>
            <div className="form-group" style={{ marginBottom: 0 }}>
              <label>نوع الحركة</label>
              <select value={testType} onChange={(e) => setTestType(e.target.value)}>
                <option value="AUTO">تلقائي (دخول ثم خروج)</option>
                <option value="IN">دخول (Check-In)</option>
                <option value="OUT">خروج (Check-Out)</option>
              </select>
            </div>
            <button type="submit" className="btn col-span-2" disabled={testing}>
              <Icons.Fingerprint size={16} />
              <span>{testing ? 'جاري التسجيل...' : 'إرسال بصمة الآن'}</span>
            </button>
          </form>

          {syncResult && (
            <div className="alert alert-success mt-4" style={{ flexDirection: 'column', alignItems: 'flex-start', gap: 4 }}>
              <strong>نتيجة آخر مزامنة:</strong>
              <div>• إجمالي الحركات المقروءة: <strong>{syncResult.total_punches}</strong></div>
              <div>• سجلات الأيام المحدثة: <strong>{syncResult.days_updated}</strong></div>
              <div>• أرقام بصمة مربوطة بموظفين: <strong>{syncResult.matched_pins}</strong></div>
              {syncResult.unmatched_pins?.length > 0 && (
                <div style={{ color: 'var(--warning)' }}>
                  • أرقام بصمة غير مربوطة بموظف حتى الآن: <strong>{syncResult.unmatched_pins.join(', ')}</strong> (يمكنك ربطها من تبويب الحضور والانصراف)
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
