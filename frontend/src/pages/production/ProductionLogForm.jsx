import { useState, useEffect } from 'react';
import { api } from '../../api/client.js';
import { Icons } from '../../components/Icons.jsx';

const STAGES = [
  { value: 'FILM', label: 'الفيلم / البثق' },
  { value: 'PRINT', label: 'الطباعة' },
  { value: 'LAMINATION', label: 'التبطين' },
  { value: 'SLITTER', label: 'السليتر' },
  { value: 'CUTTING', label: 'التقطيع' },
];

export default function ProductionLogForm({ orderId, onClose, onSuccess }) {
  const [form, setForm] = useState({
    stage: 'FILM',
    shift_date: new Date().toISOString().slice(0, 10),
    shift_name: 'الأولى',
    machine_code: '',
    operator_name: '',
    roll_or_lot_number: '',
    gross_weight_kg: '',
    core_weight_kg: '',
    waste_weight_kg: '',
    notes: '',
  });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    function onKeyDown(e) {
      if (e.key === 'Escape') onClose?.();
    }
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  const net = Math.max(
    0,
    (Number(form.gross_weight_kg) || 0) - (Number(form.core_weight_kg) || 0)
  );

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');
    setSaving(true);
    try {
      await api.post('/production', {
        order_id: orderId,
        ...form,
        gross_weight_kg: Number(form.gross_weight_kg),
        core_weight_kg: Number(form.core_weight_kg) || 0,
        waste_weight_kg: Number(form.waste_weight_kg) || 0,
      });
      onSuccess?.();
      onClose?.();
    } catch (err) {
      setError(err.response?.data?.error || err.message);
    } finally {
      setSaving(false);
    }
  }

  return (
    <div
      style={{
        position: 'fixed',
        inset: 0,
        background: 'rgba(15, 3, 7, 0.58)',
        backdropFilter: 'blur(3px)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        zIndex: 1000,
        padding: 20,
      }}
      onClick={onClose}
    >
      <div
        className="card modal-pop"
        style={{ width: '100%', maxWidth: 660, maxHeight: '90vh', overflow: 'auto', padding: 24 }}
        onClick={(e) => e.stopPropagation()}
      >
        <div
          className="flex-between mb-4"
          style={{ paddingBottom: 14, borderBottom: '1px solid var(--border)' }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <div
              style={{
                width: 36,
                height: 36,
                borderRadius: 10,
                background: 'var(--brand-100)',
                color: 'var(--brand-700)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <Icons.Factory size={18} />
            </div>
            <div>
              <h2 style={{ margin: 0, fontSize: 18 }}>إضافة سجل إنتاج</h2>
              <p className="text-muted" style={{ fontSize: 12 }}>
                تسجيل كميات الوردية والهالك للمرحلة الحالية
              </p>
            </div>
          </div>
          <button type="button" className="btn-ghost btn-icon" onClick={onClose} aria-label="إغلاق">
            <Icons.X size={18} />
          </button>
        </div>

        <form onSubmit={handleSubmit}>
          <div className="grid-2">
            <div className="form-group" style={{ marginBottom: 0 }}>
              <label>المرحلة <span className="required">*</span></label>
              <select
                value={form.stage}
                onChange={(e) => setForm({ ...form, stage: e.target.value })}
              >
                {STAGES.map((s) => (
                  <option key={s.value} value={s.value}>
                    {s.label}
                  </option>
                ))}
              </select>
            </div>

            <div className="form-group" style={{ marginBottom: 0 }}>
              <label>التاريخ <span className="required">*</span></label>
              <input
                type="date"
                value={form.shift_date}
                onChange={(e) => setForm({ ...form, shift_date: e.target.value })}
                required
              />
            </div>

            <div className="form-group" style={{ marginBottom: 0 }}>
              <label>الوردية</label>
              <select
                value={form.shift_name}
                onChange={(e) => setForm({ ...form, shift_name: e.target.value })}
              >
                <option>الأولى</option>
                <option>الثانية</option>
                <option>الثالثة</option>
              </select>
            </div>

            <div className="form-group" style={{ marginBottom: 0 }}>
              <label>كود الماكينة</label>
              <input
                value={form.machine_code}
                onChange={(e) => setForm({ ...form, machine_code: e.target.value })}
                placeholder="EX-01"
              />
            </div>

            <div className="form-group" style={{ marginBottom: 0 }}>
              <label>المشغل</label>
              <input
                value={form.operator_name}
                onChange={(e) => setForm({ ...form, operator_name: e.target.value })}
                placeholder="اسم المشغل"
              />
            </div>

            <div className="form-group" style={{ marginBottom: 0 }}>
              <label>رقم البكرة / التشغيلة</label>
              <input
                value={form.roll_or_lot_number}
                onChange={(e) => setForm({ ...form, roll_or_lot_number: e.target.value })}
              />
            </div>

            <div className="form-group" style={{ marginBottom: 0 }}>
              <label>الوزن القائم (كجم) <span className="required">*</span></label>
              <input
                type="number"
                step="0.01"
                value={form.gross_weight_kg}
                onChange={(e) => setForm({ ...form, gross_weight_kg: e.target.value })}
                required
              />
            </div>

            <div className="form-group" style={{ marginBottom: 0 }}>
              <label>وزن الكور (كجم)</label>
              <input
                type="number"
                step="0.01"
                value={form.core_weight_kg}
                onChange={(e) => setForm({ ...form, core_weight_kg: e.target.value })}
              />
            </div>

            <div className="form-group" style={{ marginBottom: 0 }}>
              <label>الهالك (كجم)</label>
              <input
                type="number"
                step="0.01"
                value={form.waste_weight_kg}
                onChange={(e) => setForm({ ...form, waste_weight_kg: e.target.value })}
              />
            </div>

            <div className="form-group" style={{ marginBottom: 0 }}>
              <label>الصافي المحسوب (كجم)</label>
              <div
                className="tabular-nums"
                style={{
                  padding: '10px 13px',
                  borderRadius: 'var(--radius)',
                  background: 'var(--success-soft)',
                  border: '1.5px solid var(--success-border)',
                  fontWeight: 800,
                  fontSize: 15,
                  color: 'var(--success)',
                }}
              >
                {net.toFixed(2)} كجم
              </div>
            </div>

            <div className="form-group" style={{ gridColumn: '1 / -1', marginBottom: 0 }}>
              <label>ملاحظات</label>
              <textarea
                value={form.notes}
                onChange={(e) => setForm({ ...form, notes: e.target.value })}
                rows={2}
              />
            </div>
          </div>

          {error && (
            <div className="alert alert-danger mt-4">
              <Icons.AlertTriangle size={16} />
              <span>{error}</span>
            </div>
          )}

          <div
            className="flex-between mt-4"
            style={{ paddingTop: 16, borderTop: '1px solid var(--border)' }}
          >
            <button type="button" className="btn-secondary" onClick={onClose}>
              إلغاء
            </button>
            <button type="submit" className="btn" disabled={saving}>
              <Icons.Save size={16} />
              <span>{saving ? 'جاري الحفظ...' : 'حفظ السجل'}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
