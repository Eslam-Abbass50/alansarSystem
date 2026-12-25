import { useState, useEffect } from 'react';
import { api } from '../../api/client.js';
import { useToast } from '../../components/Motion.jsx';
import { Icons } from '../../components/Icons.jsx';
import { EXTERNAL_MATERIALS, JOB_TYPES, PROD_STAGES, todayIso } from './prodConstants.jsx';

export default function EnrollOrderModal({ isOpen, onClose, onSuccess }) {
  const { showToast } = useToast();
  const [mode, setMode] = useState('EXISTING'); // 'EXISTING' | 'EXTERNAL'
  const [searchQ, setSearchQ] = useState('');
  const [searchResults, setSearchResults] = useState([]);
  const [searching, setSearching] = useState(false);
  const [selectedExisting, setSelectedExisting] = useState(null);

  const [jobType, setJobType] = useState('INTERNAL');
  const [requiredStages, setRequiredStages] = useState(['FILM', 'PRINT', 'LAMINATION', 'SLITTER', 'CUTTING']);
  const [externalSource, setExternalSource] = useState('');
  const [externalMaterial, setExternalMaterial] = useState('');
  const [notes, setNotes] = useState('');

  // Standalone external order fields
  const [extForm, setExtForm] = useState({
    order_code: '',
    customer_name: '',
    product_name: '',
    ordered_qty_kg: '',
    order_date: todayIso(),
  });

  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!isOpen) return;
    setError('');
    setSelectedExisting(null);
    loadExisting('');
  }, [isOpen]);

  async function loadExisting(q) {
    setSearching(true);
    try {
      const { data } = await api.get('/prod-mgmt/search-existing-orders', { params: { q } });
      setSearchResults(data || []);
    } catch {
      /* ignore */
    } finally {
      setSearching(false);
    }
  }

  function toggleStage(key) {
    setRequiredStages((prev) =>
      prev.includes(key) ? (prev.length > 1 ? prev.filter((x) => x !== key) : prev) : [...prev, key]
    );
  }

  function handleJobTypeChange(val) {
    setJobType(val);
    if (val === 'EXTERNAL_INBOUND') {
      // شغل وارد من الخارج غالباً يبدأ من التبطين أو الطباعة أو السليتر (لا يُسجل كإنتاج فيلم داخلي)
      setRequiredStages(['LAMINATION', 'SLITTER', 'CUTTING']);
    } else if (val === 'INTERNAL') {
      setRequiredStages(['FILM', 'PRINT', 'LAMINATION', 'SLITTER', 'CUTTING']);
    }
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');
    setSaving(true);
    try {
      if (mode === 'EXISTING') {
        if (!selectedExisting) {
          setError('اختر أمراً من القائمة أولاً');
          setSaving(false);
          return;
        }
        const res = await api.post('/prod-mgmt/orders/enroll', {
          order_source: selectedExisting.order_source,
          order_ref_id: selectedExisting.order_ref_id,
          job_type: jobType,
          required_stages: requiredStages,
          external_source: externalSource,
          external_material: externalMaterial,
          notes,
        });
        showToast(res.data?.already_existed ? 'الأمر مدرج بالفعل في خطة الإنتاج' : `تم إدراج الأمر #${selectedExisting.order_code} في إدارة الإنتاج`);
      } else {
        await api.post('/prod-mgmt/orders/enroll', {
          order_source: 'EXTERNAL_STANDALONE',
          order_code: extForm.order_code,
          customer_name: extForm.customer_name || externalSource,
          product_name: extForm.product_name,
          ordered_qty_kg: Number(extForm.ordered_qty_kg) || 0,
          order_date: extForm.order_date,
          job_type: jobType === 'INTERNAL' ? 'EXTERNAL_INBOUND' : jobType,
          required_stages: requiredStages,
          external_source: externalSource,
          external_material: externalMaterial,
          material_type: externalMaterial,
          notes,
        });
        showToast(`تم تسجيل شغل خارجي #${extForm.order_code} في إدارة الإنتاج`);
      }
      onSuccess?.();
      onClose?.();
    } catch (err) {
      setError(err.response?.data?.error || 'تعذر إدراج الأمر');
    } finally {
      setSaving(false);
    }
  }

  if (!isOpen) return null;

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
        style={{ width: '100%', maxWidth: 780, maxHeight: '92vh', overflowY: 'auto', padding: 22 }}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex-between mb-3" style={{ paddingBottom: 12, borderBottom: '1px solid var(--border)' }}>
          <div>
            <h2 style={{ margin: 0, fontSize: 18 }}>إدراج أوردر في إدارة الإنتاج</h2>
            <div className="text-muted" style={{ fontSize: 12.5 }}>
              اربط أوردر موجود من النظام أو سجّل شغل وارد من الخارج / صادر للخارج وحدد مراحله الفعلية
            </div>
          </div>
          <button type="button" className="btn-ghost btn-icon" onClick={onClose}><Icons.X size={18} /></button>
        </div>

        <div style={{ display: 'flex', gap: 8, marginBottom: 14, flexWrap: 'wrap' }}>
          <button
            type="button"
            className={mode === 'EXISTING' ? 'btn btn-sm' : 'btn-secondary btn-sm'}
            onClick={() => { setMode('EXISTING'); setJobType('INTERNAL'); }}
          >
            <Icons.Orders size={14} /><span>اختيار أمر موجود (السنتر / الأستاك)</span>
          </button>
          <button
            type="button"
            className={mode === 'EXTERNAL' ? 'btn btn-sm' : 'btn-secondary btn-sm'}
            onClick={() => { setMode('EXTERNAL'); handleJobTypeChange('EXTERNAL_INBOUND'); }}
          >
            <Icons.Truck size={14} /><span>تسجيل شغل وارد من الخارج / صادر</span>
          </button>
        </div>

        <form onSubmit={handleSubmit}>
          {mode === 'EXISTING' ? (
            <div className="mb-3">
              <div style={{ display: 'flex', gap: 8, marginBottom: 10 }}>
                <input
                  placeholder="ابحث بكود الأمر أو اسم العميل أو الصنف..."
                  value={searchQ}
                  onChange={(e) => setSearchQ(e.target.value)}
                  onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); loadExisting(searchQ); } }}
                />
                <button type="button" className="btn-secondary" onClick={() => loadExisting(searchQ)}>
                  <Icons.Search size={15} /><span>بحث</span>
                </button>
              </div>
              <div style={{ maxHeight: 210, overflowY: 'auto', border: '1px solid var(--border)', borderRadius: 10 }}>
                {searching ? (
                  <div className="text-center text-muted" style={{ padding: 18 }}>جاري البحث...</div>
                ) : searchResults.length === 0 ? (
                  <div className="text-center text-muted" style={{ padding: 18 }}>لا توجد نتائج مطابقة</div>
                ) : (
                  <table style={{ minWidth: 0 }}>
                    <tbody>
                      {searchResults.map((r) => {
                        const isSel = selectedExisting?.order_ref_id === r.order_ref_id && selectedExisting?.order_source === r.order_source;
                        return (
                          <tr
                            key={`${r.order_source}:${r.order_ref_id}`}
                            onClick={() => !r.already_enrolled && setSelectedExisting(r)}
                            style={{
                              cursor: r.already_enrolled ? 'not-allowed' : 'pointer',
                              opacity: r.already_enrolled ? 0.55 : 1,
                              background: isSel ? 'var(--brand-50)' : undefined,
                            }}
                          >
                            <td style={{ width: 95 }} className="tabular-nums">
                              <strong>#{r.order_code}</strong>
                              <div className="text-muted" style={{ fontSize: 10.5 }}>{r.line_type} • {r.fiscal_year}</div>
                            </td>
                            <td>
                              <div style={{ fontWeight: 700, fontSize: 13 }}>{r.product_name}</div>
                              <div className="text-muted" style={{ fontSize: 11.5 }}>{r.customer_name || '—'}</div>
                            </td>
                            <td className="tabular-nums" style={{ fontWeight: 700, fontSize: 12.5 }}>
                              {r.ordered_qty_kg} كجم
                            </td>
                            <td style={{ width: 95 }}>
                              {r.already_enrolled ? (
                                <span className="badge badge-COMPLETED" style={{ fontSize: 10.5 }}>مدرج بالفعل</span>
                              ) : isSel ? (
                                <span className="badge badge-BRAND" style={{ fontSize: 10.5 }}>مختار ✓</span>
                              ) : null}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                )}
              </div>
            </div>
          ) : (
            <div className="grid-3 mb-3">
              <div className="form-group" style={{ marginBottom: 0 }}>
                <label>رقم الأمر / التشغيلة <span className="required">*</span></label>
                <input
                  placeholder="مثال: EXT-101"
                  value={extForm.order_code}
                  onChange={(e) => setExtForm({ ...extForm, order_code: e.target.value })}
                  required
                />
              </div>
              <div className="form-group" style={{ marginBottom: 0 }}>
                <label>اسم العميل / الشركة</label>
                <input
                  value={extForm.customer_name}
                  onChange={(e) => setExtForm({ ...extForm, customer_name: e.target.value })}
                />
              </div>
              <div className="form-group" style={{ marginBottom: 0 }}>
                <label>اسم الشغل / الصنف <span className="required">*</span></label>
                <input
                  placeholder="مثال: تبطين رول بولي بروبلين"
                  value={extForm.product_name}
                  onChange={(e) => setExtForm({ ...extForm, product_name: e.target.value })}
                  required
                />
              </div>
              <div className="form-group" style={{ marginBottom: 0 }}>
                <label>الكمية (كجم) <span className="required">*</span></label>
                <input
                  type="number"
                  step="0.01"
                  min="0.1"
                  value={extForm.ordered_qty_kg}
                  onChange={(e) => setExtForm({ ...extForm, ordered_qty_kg: e.target.value })}
                  required
                />
              </div>
              <div className="form-group" style={{ marginBottom: 0 }}>
                <label>تاريخ الاستلام / الأمر</label>
                <input
                  type="date"
                  value={extForm.order_date}
                  onChange={(e) => setExtForm({ ...extForm, order_date: e.target.value })}
                />
              </div>
            </div>
          )}

          {/* Routing & Job Type */}
          <div className="card mb-3" style={{ background: 'var(--bg-subtle)', padding: 14 }}>
            <div className="grid-3 mb-3">
              <div className="form-group" style={{ marginBottom: 0 }}>
                <label>نوع التشغيل</label>
                <select value={jobType} onChange={(e) => handleJobTypeChange(e.target.value)}>
                  {JOB_TYPES.filter((j) => mode === 'EXISTING' || j.value !== 'INTERNAL').map((j) => (
                    <option key={j.value} value={j.value}>{j.label}</option>
                  ))}
                </select>
              </div>
              {jobType !== 'INTERNAL' && (
                <>
                  <div className="form-group" style={{ marginBottom: 0 }}>
                    <label>{jobType === 'EXTERNAL_INBOUND' ? 'المصدر الخارجي (الجهة المرسلة)' : 'جهة التشغيل الخارجية'}</label>
                    <input
                      placeholder="اسم المصنع / المورد"
                      value={externalSource}
                      onChange={(e) => setExternalSource(e.target.value)}
                    />
                  </div>
                  <div className="form-group" style={{ marginBottom: 0 }}>
                    <label>نوع الخامة الخارجية</label>
                    <select value={externalMaterial} onChange={(e) => setExternalMaterial(e.target.value)}>
                      <option value="">— اختر الخامة —</option>
                      {EXTERNAL_MATERIALS.map((m) => <option key={m} value={m}>{m}</option>)}
                    </select>
                  </div>
                </>
              )}
            </div>

            <label style={{ fontSize: 12.5, fontWeight: 700, display: 'block', marginBottom: 8 }}>
              مراحل التشغيل المطلوبة لهذا الأوردر (مرتبة حسب خط السير):
            </label>
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
              {PROD_STAGES.map((st) => {
                const active = requiredStages.includes(st.key);
                return (
                  <button
                    key={st.key}
                    type="button"
                    onClick={() => toggleStage(st.key)}
                    style={{
                      padding: '7px 13px',
                      fontSize: 12.5,
                      borderRadius: 999,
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
            {jobType === 'EXTERNAL_INBOUND' && !requiredStages.includes('FILM') && (
              <div className="text-muted" style={{ fontSize: 11.5, marginTop: 8 }}>
                ✓ لن يُسجل هذا العمل كإنتاج فيلم داخلي، وسيبدأ مباشرة من أول مرحلة مختارة.
              </div>
            )}
          </div>

          <div className="form-group">
            <label>ملاحظات</label>
            <input value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="ملاحظات خطة التشغيل..." />
          </div>

          {error && <div className="alert alert-danger"><Icons.AlertTriangle size={16} /><span>{error}</span></div>}

          <div className="flex-between">
            <button type="button" className="btn-secondary" onClick={onClose} disabled={saving}>إلغاء</button>
            <button type="submit" className="btn" disabled={saving}>
              <Icons.Plus size={16} />
              <span>{saving ? 'جاري الإدراج...' : 'إدراج في خطة الإنتاج'}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
