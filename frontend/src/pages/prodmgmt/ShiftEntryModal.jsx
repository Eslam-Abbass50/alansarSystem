import { useState, useEffect } from 'react';
import { api } from '../../api/client.js';
import { useAuth } from '../../context/AuthContext.jsx';
import { useToast } from '../../components/Motion.jsx';
import { Icons } from '../../components/Icons.jsx';
import { canManageOrders } from '../../utils/roles.js';
import { fmtKg, getStageLabel, makeIdempotencyKey, SHIFTS, todayIso } from './prodConstants.jsx';

export default function ShiftEntryModal({
  isOpen,
  onClose,
  onSuccess,
  stage,
  orderRow,
  editingEntry = null,
}) {
  const { user } = useAuth();
  const { showToast } = useToast();
  const canOverride = canManageOrders(user);

  const [form, setForm] = useState({
    shift_number: 1,
    production_date: todayIso(),
    produced_qty_kg: '',
    waste_qty_kg: '0',
    waste_reason: '',
    machine_code: '',
    operator_name: '',
    notes: '',
    edit_reason: '',
    override_exceed_qty: false,
  });
  const [idempotencyKey, setIdempotencyKey] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [needsOverride, setNeedsOverride] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    setError('');
    setNeedsOverride(false);
    setIdempotencyKey(makeIdempotencyKey('entry'));
    if (editingEntry) {
      setForm({
        shift_number: editingEntry.shift_number || 1,
        production_date: editingEntry.production_date || todayIso(),
        produced_qty_kg: String(editingEntry.produced_qty_kg ?? ''),
        waste_qty_kg: String(editingEntry.waste_qty_kg ?? 0),
        waste_reason: editingEntry.waste_reason || '',
        machine_code: editingEntry.machine_code || '',
        operator_name: editingEntry.operator_name || '',
        notes: editingEntry.notes || '',
        edit_reason: '',
        override_exceed_qty: false,
      });
    } else {
      setForm({
        shift_number: 1,
        production_date: todayIso(),
        produced_qty_kg: '',
        waste_qty_kg: '0',
        waste_reason: '',
        machine_code: '',
        operator_name: '',
        notes: '',
        edit_reason: '',
        override_exceed_qty: false,
      });
    }
  }, [isOpen, editingEntry, orderRow?.state_id]);

  if (!isOpen || (!orderRow && !editingEntry)) return null;

  const availableRem = Number(orderRow?.remaining_qty_kg ?? 0);
  const enteredProd = Number(form.produced_qty_kg) || 0;
  const enteredWaste = Number(form.waste_qty_kg) || 0;
  const willExceed = !editingEntry && enteredProd > availableRem + 0.01;
  const afterRemaining = Math.max(0, availableRem - enteredProd);

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');
    setSaving(true);
    try {
      if (editingEntry) {
        await api.put(`/prod-mgmt/entries/${editingEntry.id}`, {
          shift_number: Number(form.shift_number),
          production_date: form.production_date,
          produced_qty_kg: Number(form.produced_qty_kg) || 0,
          waste_qty_kg: Number(form.waste_qty_kg) || 0,
          waste_reason: form.waste_reason,
          machine_code: form.machine_code,
          operator_name: form.operator_name,
          notes: form.notes,
          edit_reason: form.edit_reason || 'تعديل بيانات الوردية',
        });
        showToast('تم تحديث سجل الإنتاج وتسجيل التعديل في السجل التاريخي');
      } else {
        const res = await api.post('/prod-mgmt/entries', {
          state_id: orderRow.state_id,
          stage,
          shift_number: Number(form.shift_number),
          production_date: form.production_date,
          produced_qty_kg: Number(form.produced_qty_kg) || 0,
          waste_qty_kg: Number(form.waste_qty_kg) || 0,
          waste_reason: form.waste_reason,
          machine_code: form.machine_code,
          operator_name: form.operator_name,
          notes: form.notes,
          override_exceed_qty: Boolean(form.override_exceed_qty),
          idempotency_key: idempotencyKey,
        });
        if (res.data?.duplicate) {
          showToast('تم منع التسجيل المكرر لنفس الطلب تلقائياً', 'info');
        } else {
          showToast(`تم تسجيل إنتاج #${orderRow.order_code} وتحديث الكميات تلقائياً`);
        }
      }
      onSuccess?.();
      onClose?.();
    } catch (err) {
      if (err.response?.data?.code === 'EXCEEDS_AVAILABLE_QTY') {
        setNeedsOverride(true);
      }
      setError(err.response?.data?.error || 'حدث خطأ أثناء الحفظ');
    } finally {
      setSaving(false);
    }
  }

  return (
    <div
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 1000,
        background: 'rgba(2, 6, 23, 0.62)',
        backdropFilter: 'blur(3px)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: 14,
      }}
      onClick={() => !saving && onClose?.()}
    >
      <div
        className="card modal-pop"
        style={{ width: '100%', maxWidth: 640, maxHeight: '92vh', overflowY: 'auto', padding: 22 }}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex-between mb-3" style={{ paddingBottom: 12, borderBottom: '1px solid var(--border)' }}>
          <div>
            <h2 style={{ margin: 0, fontSize: 18 }}>
              {editingEntry ? 'تعديل حركة إنتاج وردية' : `تسجيل إنتاج وهالك — ${getStageLabel(stage)}`}
            </h2>
            <div className="text-muted" style={{ fontSize: 12.5, marginTop: 2 }}>
              أمر <strong>#{editingEntry?.order_code || orderRow?.order_code}</strong> • {editingEntry?.product_name || orderRow?.product_name}
            </div>
          </div>
          <button type="button" className="btn-ghost btn-icon" onClick={onClose}>
            <Icons.X size={18} />
          </button>
        </div>

        {!editingEntry && orderRow && (
          <div className="grid-4 mb-3" style={{ gap: 8 }}>
            <div style={{ padding: 9, borderRadius: 9, background: 'var(--bg-subtle)', border: '1px solid var(--border)', fontSize: 12 }}>
              <div className="text-muted">داخل المرحلة</div>
              <strong className="tabular-nums">{fmtKg(orderRow.input_qty_kg)} كجم</strong>
            </div>
            <div style={{ padding: 9, borderRadius: 9, background: 'var(--bg-subtle)', border: '1px solid var(--border)', fontSize: 12 }}>
              <div className="text-muted">المنتج سابقاً</div>
              <strong className="tabular-nums" style={{ color: 'var(--success)' }}>{fmtKg(orderRow.produced_qty_kg)} كجم</strong>
            </div>
            <div style={{ padding: 9, borderRadius: 9, background: 'var(--bg-subtle)', border: '1px solid var(--border)', fontSize: 12 }}>
              <div className="text-muted">الهالك السابق</div>
              <strong className="tabular-nums" style={{ color: 'var(--danger)' }}>{fmtKg(orderRow.waste_qty_kg)} كجم</strong>
            </div>
            <div style={{ padding: 9, borderRadius: 9, background: 'var(--brand-50)', border: '1px solid var(--brand-200)', fontSize: 12 }}>
              <div style={{ color: 'var(--brand-700)' }}>المتاح حالياً</div>
              <strong className="tabular-nums" style={{ color: 'var(--brand-700)' }}>{fmtKg(availableRem)} كجم</strong>
            </div>
          </div>
        )}

        <form onSubmit={handleSubmit}>
          <div className="grid-2 mb-3">
            <div className="form-group" style={{ marginBottom: 0 }}>
              <label>الوردية <span className="required">*</span></label>
              <select
                value={form.shift_number}
                onChange={(e) => setForm({ ...form, shift_number: Number(e.target.value) })}
                required
              >
                {SHIFTS.map((s) => (
                  <option key={s.number} value={s.number}>{s.label}</option>
                ))}
              </select>
            </div>
            <div className="form-group" style={{ marginBottom: 0 }}>
              <label>تاريخ الإنتاج <span className="required">*</span></label>
              <input
                type="date"
                value={form.production_date}
                onChange={(e) => setForm({ ...form, production_date: e.target.value })}
                required
              />
            </div>
            <div className="form-group" style={{ marginBottom: 0 }}>
              <label>الكمية المنتجة السليمة (كجم) <span className="required">*</span></label>
              <input
                type="number"
                step="0.01"
                min="0"
                placeholder="مثال: 300"
                value={form.produced_qty_kg}
                onChange={(e) => setForm({ ...form, produced_qty_kg: e.target.value })}
                required
              />
            </div>
            <div className="form-group" style={{ marginBottom: 0 }}>
              <label>كمية الهالك (كجم — منفصلة تماماً)</label>
              <input
                type="number"
                step="0.01"
                min="0"
                placeholder="مثال: 10"
                value={form.waste_qty_kg}
                onChange={(e) => setForm({ ...form, waste_qty_kg: e.target.value })}
              />
            </div>
            <div className="form-group" style={{ marginBottom: 0 }}>
              <label>الماكينة (اختياري)</label>
              <input
                placeholder="مثال: M-02"
                value={form.machine_code}
                onChange={(e) => setForm({ ...form, machine_code: e.target.value })}
              />
            </div>
            <div className="form-group" style={{ marginBottom: 0 }}>
              <label>اسم المشغل / الفنى (اختياري)</label>
              <input
                placeholder="اسم المشغل"
                value={form.operator_name}
                onChange={(e) => setForm({ ...form, operator_name: e.target.value })}
              />
            </div>
            {enteredWaste > 0 && (
              <div className="form-group col-span-2" style={{ marginBottom: 0 }}>
                <label>سبب الهالك</label>
                <input
                  placeholder="مثال: ضبط ألوان / بداية تشغيل / تقطيع أطراف..."
                  value={form.waste_reason}
                  onChange={(e) => setForm({ ...form, waste_reason: e.target.value })}
                />
              </div>
            )}
            <div className="form-group col-span-2" style={{ marginBottom: 0 }}>
              <label>ملاحظات التشغيل</label>
              <textarea
                rows={2}
                placeholder="أي ملاحظات خاصة بهذه الوردية..."
                value={form.notes}
                onChange={(e) => setForm({ ...form, notes: e.target.value })}
              />
            </div>
            {editingEntry && (
              <div className="form-group col-span-2" style={{ marginBottom: 0 }}>
                <label>سبب التعديل (يُسجل في سجل المراجعة التاريخي)</label>
                <input
                  placeholder="مثال: تصحيح وزن الميزان"
                  value={form.edit_reason}
                  onChange={(e) => setForm({ ...form, edit_reason: e.target.value })}
                />
              </div>
            )}
          </div>

          {!editingEntry && enteredProd > 0 && (
            <div className="alert alert-info" style={{ fontSize: 12.5 }}>
              <Icons.Activity size={16} />
              <span>
                بعد الحفظ: الصافي المتبقي في المرحلة = <strong className="tabular-nums">{fmtKg(afterRemaining)} كجم</strong>
                {' • '}الهالك يُسجّل كبند مستقل (<strong className="tabular-nums">{fmtKg(enteredWaste)} كجم</strong>).
              </span>
            </div>
          )}

          {(willExceed || needsOverride) && (
            <div className="alert alert-warning" style={{ flexDirection: 'column', alignItems: 'flex-start', gap: 6 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <Icons.AlertTriangle size={16} />
                <strong>تنبيه: الكمية تتجاوز المتاح للمرحلة ({fmtKg(availableRem)} كجم)</strong>
              </div>
              {canOverride ? (
                <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 12.5, cursor: 'pointer', margin: 0 }}>
                  <input
                    type="checkbox"
                    style={{ width: 'auto' }}
                    checked={form.override_exceed_qty}
                    onChange={(e) => setForm({ ...form, override_exceed_qty: e.target.checked })}
                  />
                  <span>أوافق بصلاحيتي الإدارية على تجاوز الكمية المتاحة</span>
                </label>
              ) : (
                <span style={{ fontSize: 12 }}>يرجى مراجعة مدير الإنتاج أو المدير العام لاعتماد التجاوز.</span>
              )}
            </div>
          )}

          {error && (
            <div className="alert alert-danger">
              <Icons.AlertTriangle size={16} />
              <span>{error}</span>
            </div>
          )}

          <div className="flex-between mt-2">
            <button type="button" className="btn-secondary" onClick={onClose} disabled={saving}>إلغاء</button>
            <button type="submit" className="btn" disabled={saving}>
              <Icons.Save size={16} />
              <span>{saving ? 'جاري الحفظ...' : editingEntry ? 'حفظ التعديلات' : 'اعتماد وحفظ الإنتاج'}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
