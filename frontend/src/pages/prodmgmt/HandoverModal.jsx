import { useState, useEffect } from 'react';
import { api } from '../../api/client.js';
import { useToast } from '../../components/Motion.jsx';
import { Icons } from '../../components/Icons.jsx';
import { fmtKg, getStageLabel, makeIdempotencyKey, SHIFTS, todayIso } from './prodConstants.jsx';

export default function HandoverModal({
  isOpen,
  onClose,
  onSuccess,
  mode = 'SEND', // 'SEND' | 'ACCEPT'
  orderRow = null,
  fromStage = null,
  toStage = null,
  handover = null,
}) {
  const { showToast } = useToast();
  const [qty, setQty] = useState('');
  const [targetStage, setTargetStage] = useState('SLITTER');
  const [shiftNumber, setShiftNumber] = useState(1);
  const [transferDate, setTransferDate] = useState(todayIso());
  const [notes, setNotes] = useState('');
  const [idempotencyKey, setIdempotencyKey] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!isOpen) return;
    setError('');
    setNotes('');
    setIdempotencyKey(makeIdempotencyKey('ho'));
    if (mode === 'ACCEPT' && handover) {
      setQty(String(handover.sent_qty_kg || ''));
    } else if (mode === 'SEND' && orderRow) {
      setQty(String(orderRow.awaiting_transfer_qty_kg > 0 ? orderRow.awaiting_transfer_qty_kg : ''));
      const defaultNext = toStage || orderRow.next_stage || (fromStage === 'LAMINATION' ? 'SLITTER' : 'WAREHOUSE');
      setTargetStage(defaultNext);
    }
    setTransferDate(todayIso());
  }, [isOpen, mode, handover, orderRow, toStage, fromStage]);

  if (!isOpen) return null;

  const variance = mode === 'ACCEPT' && handover ? (Number(qty) || 0) - Number(handover.sent_qty_kg || 0) : 0;

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');
    setSaving(true);
    try {
      if (mode === 'ACCEPT' && handover) {
        await api.patch(`/prod-mgmt/handovers/${handover.id}/accept`, {
          received_qty_kg: Number(qty) || 0,
          notes,
        });
        showToast(
          Math.abs(variance) > 0.01
            ? `تم الاستلام مع تسجيل فرق كمية (${fmtKg(variance)} كجم)`
            : `تم استلام واعتماد ${fmtKg(qty)} كجم في ${getStageLabel(handover.to_stage)}`
        );
      } else if (orderRow) {
        const res = await api.post('/prod-mgmt/handovers', {
          state_id: orderRow.state_id,
          from_stage: fromStage,
          to_stage: targetStage,
          sent_qty_kg: Number(qty) || 0,
          transfer_date: transferDate,
          shift_number: Number(shiftNumber),
          notes,
          idempotency_key: idempotencyKey,
        });
        if (res.data?.duplicate) {
          showToast('تم منع تكرار حركة التسليم تلقائياً', 'info');
        } else {
          showToast(`تم إرسال ${fmtKg(qty)} كجم من ${getStageLabel(fromStage)} إلى ${getStageLabel(targetStage)}`);
        }
      }
      onSuccess?.();
      onClose?.();
    } catch (err) {
      setError(err.response?.data?.error || 'حدث خطأ أثناء تنفيذ الحركة');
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
      <div className="card modal-pop" style={{ width: '100%', maxWidth: 500, padding: 22 }} onClick={(e) => e.stopPropagation()}>
        <div className="flex-between mb-3" style={{ paddingBottom: 12, borderBottom: '1px solid var(--border)' }}>
          <div>
            <h3 style={{ margin: 0 }}>
              {mode === 'ACCEPT' ? 'اعتماد واستلام كمية من مرحلة سابقة' : 'تسليم كمية للمرحلة التالية (كلي / جزئي)'}
            </h3>
            <div className="text-muted" style={{ fontSize: 12.5, marginTop: 2 }}>
              {mode === 'ACCEPT'
                ? `#${handover?.order_code} • من ${getStageLabel(handover?.from_stage)} ← ${getStageLabel(handover?.to_stage)}`
                : `#${orderRow?.order_code} • من ${getStageLabel(fromStage)} ← ${getStageLabel(toStage || orderRow?.next_stage)}`}
            </div>
          </div>
          <button type="button" className="btn-ghost btn-icon" onClick={onClose}><Icons.X size={18} /></button>
        </div>

        <form onSubmit={handleSubmit}>
          {mode === 'SEND' && orderRow && (
            <div className="alert alert-info" style={{ fontSize: 12.5 }}>
              <Icons.Layers size={16} />
              <span>
                الكمية المنتجة الجاهزة للتسليم من هذه المرحلة: <strong className="tabular-nums">{fmtKg(orderRow.awaiting_transfer_qty_kg)} كجم</strong>
                {' '}— لن تُضاف الكمية للمرحلة التالية إلا بعد اعتماد الاستلام.
              </span>
            </div>
          )}

          {mode === 'ACCEPT' && handover && (
            <div className="alert alert-info" style={{ fontSize: 12.5 }}>
              <Icons.CheckCircle size={16} />
              <span>الكمية المرسلة من {getStageLabel(handover.from_stage)}: <strong className="tabular-nums">{fmtKg(handover.sent_qty_kg)} كجم</strong></span>
            </div>
          )}

          <div className="grid-2 mb-3">
            <div className="form-group" style={{ marginBottom: 0 }}>
              <label>{mode === 'ACCEPT' ? 'الكمية المستلمة فعلياً (كجم)' : 'الكمية المرسلة (كجم)'} <span className="required">*</span></label>
              <input
                type="number"
                step="0.01"
                min="0.01"
                value={qty}
                onChange={(e) => setQty(e.target.value)}
                required
              />
            </div>

            {mode === 'SEND' && (
              <>
                <div className="form-group" style={{ marginBottom: 0 }}>
                  <label>الوجهة (المرحلة التالية)</label>
                  <select value={targetStage} onChange={(e) => setTargetStage(e.target.value)}>
                    <option value="PRINT">قسم الطباعة</option>
                    <option value="LAMINATION">قسم التبطين</option>
                    <option value="SLITTER">قسم السليتر (الأكثر شيوعاً بعد التبطين)</option>
                    <option value="CUTTING">قسم التقطيع (أكياس)</option>
                    <option value="WAREHOUSE">المخزن (منتج تام — رولات)</option>
                    <option value="EXTERNAL">تشغيل خارجي</option>
                  </select>
                </div>
                <div className="form-group" style={{ marginBottom: 0 }}>
                  <label>الوردية</label>
                  <select value={shiftNumber} onChange={(e) => setShiftNumber(Number(e.target.value))}>
                    {SHIFTS.map((s) => <option key={s.number} value={s.number}>{s.label}</option>)}
                  </select>
                </div>
                <div className="form-group" style={{ marginBottom: 0 }}>
                  <label>تاريخ التسليم</label>
                  <input type="date" value={transferDate} onChange={(e) => setTransferDate(e.target.value)} />
                </div>
              </>
            )}

            <div className="form-group col-span-2" style={{ marginBottom: 0 }}>
              <label>ملاحظات التسليم / الاستلام</label>
              <textarea rows={2} value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="مثال: تسليم دفعة أولى / فرق وزن ميزان..." />
            </div>
          </div>

          {mode === 'ACCEPT' && Math.abs(variance) > 0.01 && (
            <div className="alert alert-warning" style={{ fontSize: 12.5 }}>
              <Icons.AlertTriangle size={16} />
              <span>
                تنبيه فرق كميات: <strong className="tabular-nums">{variance > 0 ? `+${fmtKg(variance)}` : fmtKg(variance)} كجم</strong> — سيتم تمييز الحركة كـ "فرق كمية" للتدقيق.
              </span>
            </div>
          )}

          {error && <div className="alert alert-danger"><Icons.AlertTriangle size={16} /><span>{error}</span></div>}

          <div className="flex-between mt-2">
            <button type="button" className="btn-secondary" onClick={onClose} disabled={saving}>إلغاء</button>
            <button type="submit" className={mode === 'ACCEPT' ? 'btn-success' : 'btn'} disabled={saving}>
              <Icons.CheckCircle size={16} />
              <span>{saving ? 'جاري التنفيذ...' : mode === 'ACCEPT' ? 'تأكيد الاستلام' : 'إرسال الحركة'}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
