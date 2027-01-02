import { useState, useEffect } from 'react';
import { api } from '../../api/client.js';
import { useToast } from '../../components/Motion.jsx';
import { Icons } from '../../components/Icons.jsx';
import { EXTERNAL_MATERIALS, fmtKg, JOB_TYPES, PROD_STAGES } from './prodConstants.jsx';

const ROUTE_PRESETS = [
  { label: 'سادة ← فيلم ← تقطيع مباشرة', stages: ['FILM', 'CUTTING'], output: 'CUT_BAGS', job: 'INTERNAL' },
  { label: 'سادة ← فيلم ← سليتر (رولات)', stages: ['FILM', 'SLITTER'], output: 'ROLLS', job: 'INTERNAL' },
  { label: 'سادة ← فيلم ← سليتر ← تقطيع', stages: ['FILM', 'SLITTER', 'CUTTING'], output: 'CUT_BAGS', job: 'INTERNAL' },
  { label: 'مطبوع ← فيلم ← طباعة ← سليتر (رولات)', stages: ['FILM', 'PRINT', 'SLITTER'], output: 'ROLLS', job: 'INTERNAL' },
  { label: 'مطبوع ← فيلم ← طباعة ← تقطيع مباشرة', stages: ['FILM', 'PRINT', 'CUTTING'], output: 'CUT_BAGS', job: 'INTERNAL' },
  { label: 'مطبوع + تبطين ← سليتر (رولات تامة)', stages: ['FILM', 'PRINT', 'LAMINATION', 'SLITTER'], output: 'ROLLS', job: 'INTERNAL' },
  { label: 'مطبوع + تبطين ← سليتر ← تقطيع', stages: ['FILM', 'PRINT', 'LAMINATION', 'SLITTER', 'CUTTING'], output: 'CUT_BAGS', job: 'INTERNAL' },
  { label: 'وارد خارجي ← تبطين ← سليتر (رولات)', stages: ['LAMINATION', 'SLITTER'], output: 'ROLLS', job: 'EXTERNAL_INBOUND' },
  { label: 'وارد خارجي ← تبطين ← سليتر ← تقطيع', stages: ['LAMINATION', 'SLITTER', 'CUTTING'], output: 'CUT_BAGS', job: 'EXTERNAL_INBOUND' },
];

export default function RouteDecisionModal({ isOpen, onClose, onSuccess, orderState }) {
  const { showToast } = useToast();
  const [stages, setStages] = useState(['FILM', 'PRINT', 'LAMINATION', 'SLITTER', 'CUTTING']);
  const [outputType, setOutputType] = useState('ROLLS');
  const [jobType, setJobType] = useState('INTERNAL');
  const [externalSource, setExternalSource] = useState('');
  const [externalMaterial, setExternalMaterial] = useState('');
  const [notes, setNotes] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!isOpen || !orderState) return;
    setError('');
    setStages(orderState.required_stages?.length ? orderState.required_stages : ['FILM', 'PRINT', 'SLITTER']);
    setOutputType(orderState.output_type && orderState.output_type !== 'UNDECIDED' ? orderState.output_type : 'ROLLS');
    setJobType(orderState.job_type || 'INTERNAL');
    setExternalSource(orderState.external_source || '');
    setExternalMaterial(orderState.external_material || '');
    setNotes(orderState.notes || '');
  }, [isOpen, orderState]);

  if (!isOpen || !orderState) return null;

  function applyPreset(preset) {
    setStages(preset.stages);
    setOutputType(preset.output);
    setJobType(preset.job);
  }

  function toggleStage(key) {
    setStages((prev) =>
      prev.includes(key) ? (prev.length > 1 ? prev.filter((x) => x !== key) : prev) : PROD_STAGES.filter((s) => s.key === key || prev.includes(s.key)).map((s) => s.key)
    );
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');
    setSaving(true);
    try {
      await api.post(`/prod-mgmt/orders/${orderState.id || orderState._id || orderState.state_id}/decide`, {
        required_stages: stages,
        output_type: outputType,
        job_type: jobType,
        external_source: externalSource,
        external_material: externalMaterial,
        notes,
      });
      const firstLabel = PROD_STAGES.find((s) => s.key === stages[0])?.label || stages[0];
      showToast(`تم اعتماد قرار التشغيل وتوجيه #${orderState.order_code} إلى ${firstLabel}`);
      onSuccess?.();
      onClose?.();
    } catch (err) {
      setError(err.response?.data?.error || 'تعذر حفظ قرار التشغيل');
    } finally {
      setSaving(false);
    }
  }

  return (
    <div
      style={{
        position: 'fixed', inset: 0, zIndex: 1000, background: 'rgba(2,6,23,0.65)',
        backdropFilter: 'blur(3px)', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 14,
      }}
      onClick={() => !saving && onClose?.()}
    >
      <div className="card modal-pop" style={{ width: '100%', maxWidth: 800, maxHeight: '92vh', overflowY: 'auto', padding: 22 }} onClick={(e) => e.stopPropagation()}>
        <div className="flex-between mb-3" style={{ paddingBottom: 12, borderBottom: '1px solid var(--border)' }}>
          <div>
            <h2 style={{ margin: 0, fontSize: 18 }}>قرار التشغيل وتوجيه المسار — #{orderState.order_code}</h2>
            <div className="text-muted" style={{ fontSize: 12.5, marginTop: 2 }}>
              {orderState.product_name} • {orderState.customer_name || '—'} • الكمية: <strong className="tabular-nums">{fmtKg(orderState.ordered_qty_kg)} كجم</strong>
            </div>
          </div>
          <button type="button" className="btn-ghost btn-icon" onClick={onClose}><Icons.X size={18} /></button>
        </div>

        {/* Smart Presets */}
        <div className="mb-3">
          <div style={{ fontSize: 12.5, fontWeight: 700, marginBottom: 8 }}>اختر مسار تشغيل جاهز (بنقرة واحدة):</div>
          <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
            {ROUTE_PRESETS.map((p) => (
              <button
                key={p.label}
                type="button"
                className="btn-secondary btn-sm"
                onClick={() => applyPreset(p)}
                style={{ fontSize: 11.5 }}
              >
                {p.label}
              </button>
            ))}
          </div>
        </div>

        <form onSubmit={handleSubmit}>
          {/* Manual Stage Toggles */}
          <div className="card mb-3" style={{ background: 'var(--bg-subtle)', padding: 14 }}>
            <div style={{ fontSize: 12.5, fontWeight: 700, marginBottom: 8 }}>أو خصّص المراحل المطلوبة يدوياً:</div>
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginBottom: 10 }}>
              {PROD_STAGES.map((st) => {
                const active = stages.includes(st.key);
                return (
                  <button
                    key={st.key}
                    type="button"
                    onClick={() => toggleStage(st.key)}
                    style={{
                      padding: '8px 14px', borderRadius: 999, fontSize: 12.5,
                      background: active ? st.color : 'var(--bg-card)',
                      color: active ? '#ffffff' : 'var(--text-primary)',
                      border: `1.5px solid ${active ? st.color : 'var(--border-strong)'}`,
                    }}
                  >
                    {active ? '✓ ' : ''}{st.label}
                  </button>
                );
              })}
            </div>
            <div style={{ fontSize: 12, color: 'var(--brand-700)', fontWeight: 700 }}>
              المسار المعتمد: {stages.map((k) => PROD_STAGES.find((s) => s.key === k)?.short || k).join('  ←  ')}
              {'  ←  '}{outputType === 'ROLLS' ? 'رولات منتج تام' : 'تقطيع وأكياس'}
            </div>
          </div>

          <div className="grid-3 mb-3">
            <div className="form-group" style={{ marginBottom: 0 }}>
              <label>شكل المنتج النهائي</label>
              <select value={outputType} onChange={(e) => setOutputType(e.target.value)}>
                <option value="ROLLS">رولات تامة (لا يُقطع)</option>
                <option value="CUT_BAGS">مقطّع / أكياس (يدخل التقطيع)</option>
              </select>
            </div>
            <div className="form-group" style={{ marginBottom: 0 }}>
              <label>نوع التشغيل</label>
              <select value={jobType} onChange={(e) => setJobType(e.target.value)}>
                {JOB_TYPES.map((j) => <option key={j.value} value={j.value}>{j.label}</option>)}
              </select>
            </div>
            {jobType !== 'INTERNAL' && (
              <div className="form-group" style={{ marginBottom: 0 }}>
                <label>الخامة الخارجية</label>
                <select value={externalMaterial} onChange={(e) => setExternalMaterial(e.target.value)}>
                  <option value="">— اختر —</option>
                  {EXTERNAL_MATERIALS.map((m) => <option key={m} value={m}>{m}</option>)}
                </select>
              </div>
            )}
          </div>

          {jobType !== 'INTERNAL' && (
            <div className="form-group">
              <label>المصدر الخارجي / جهة التشغيل</label>
              <input value={externalSource} onChange={(e) => setExternalSource(e.target.value)} placeholder="اسم المصنع أو المورد" />
            </div>
          )}

          <div className="form-group">
            <label>ملاحظات قرار التشغيل</label>
            <input value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="ملاحظة للقسم الأول..." />
          </div>

          {error && <div className="alert alert-danger"><Icons.AlertTriangle size={16} /><span>{error}</span></div>}

          <div className="flex-between">
            <button type="button" className="btn-secondary" onClick={onClose} disabled={saving}>إلغاء</button>
            <button type="submit" className="btn" disabled={saving}>
              <Icons.CheckCircle size={16} />
              <span>{saving ? 'جاري التوجيه...' : `اعتماد وإرسال إلى ${PROD_STAGES.find((s) => s.key === stages[0])?.short || ''}`}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
