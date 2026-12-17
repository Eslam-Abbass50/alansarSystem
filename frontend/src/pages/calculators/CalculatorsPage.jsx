import { useState } from 'react';
import PageHeader from '../../components/PageHeader.jsx';
import { Icons } from '../../components/Icons.jsx';

const MATERIALS = [
  { label: 'لو (LDPE)', density: 0.92 },
  { label: 'هاي (HDPE)', density: 0.95 },
  { label: 'شرنك (SHRINK)', density: 0.92 },
  { label: 'هيفي (HEAVY)', density: 0.92 },
  { label: 'بولي بروبلين (BOPP / CPP)', density: 0.91 },
  { label: 'بولي إستر (PET)', density: 1.38 },
  { label: 'نايلون (PA)', density: 1.15 },
];

export default function CalculatorsPage() {
  // 1. حساب الوزن (العرض × الطول × السمك × الكثافة × 2 / 10000) — نفس قيم شيت "وزن العينة" الافتراضية
  const [wForm, setWForm] = useState({ width: 30, length: 45, thickness: 80, density: 0.92, layers: 2 });
  // 2. حساب السمك = (الوزن × 10000) / (العرض × الطول × الكثافة × 2)
  const [tForm, setTForm] = useState({ weight: 14, width: 31, length: 63, density: 0.95, layers: 2 });
  // 3. طول الرول بالمتر = (صافي الوزن × 1,000,000) / (العرض مم × السمك × الكثافة)
  const [rForm, setRForm] = useState({ netKg: 25, widthCm: 77, thickness: 42, density: 0.92 });

  const bagWeight =
    wForm.width > 0 && wForm.length > 0 && wForm.thickness > 0 && wForm.density > 0
      ? (Number(wForm.width) * Number(wForm.length) * Number(wForm.thickness) * Number(wForm.density) * Number(wForm.layers)) / 10000
      : 0;
  const bagsPerKg = bagWeight > 0 ? 1000 / bagWeight : 0;

  const denomT = Number(tForm.width) * Number(tForm.length) * Number(tForm.density) * Number(tForm.layers);
  const reverseMicron = denomT > 0 && tForm.weight > 0 ? (Number(tForm.weight) * 10000) / denomT : 0;

  const widthMm = Number(rForm.widthCm) * 10;
  const denomR = widthMm * Number(rForm.thickness) * Number(rForm.density);
  const rollMeters = denomR > 0 && rForm.netKg > 0 ? (Number(rForm.netKg) * 1000000) / denomR : 0;

  return (
    <div>
      <PageHeader
        title="الحاسبة الهندسية — وزن العينة والسمك والرول"
        subtitle="مطابقة لمعادلات شيت (وزن العينة) وحسابات طول الرول بالمتر وكثافات الخامات"
        icon={<Icons.Calculator size={20} />}
      />

      {/* Material Density Reference Strip */}
      <div className="card mb-4">
        <div style={{ fontSize: 13, fontWeight: 700, marginBottom: 10, color: 'var(--text-secondary)' }}>
          الكثافات القياسية للخامات (جم/سم³) — اضغط لاختيار الخامة:
        </div>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          {MATERIALS.map((m) => (
            <button
              key={m.label}
              type="button"
              className="btn-secondary btn-sm"
              onClick={() => {
                setWForm((p) => ({ ...p, density: m.density }));
                setTForm((p) => ({ ...p, density: m.density }));
                setRForm((p) => ({ ...p, density: m.density }));
              }}
            >
              <span>{m.label}</span>
              <strong className="tabular-nums" style={{ color: 'var(--brand-700)' }}>{m.density}</strong>
            </button>
          ))}
        </div>
      </div>

      <div className="grid-3 stagger-grid">
        {/* 1. Sample Weight Calculator */}
        <div className="card card-hover" style={{ borderTop: '4px solid var(--brand-600)' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 16 }}>
            <div style={{ width: 38, height: 38, borderRadius: 10, background: 'var(--brand-100)', color: 'var(--brand-700)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
              <Icons.Scale size={18} />
            </div>
            <div>
              <h3 style={{ margin: 0 }}>حساب الوزن بالجرام</h3>
              <div className="text-muted" style={{ fontSize: 11.5 }}>العرض × الطول × السمك × الكثافة × الطبقات ÷ 10000</div>
            </div>
          </div>

          <div className="grid-2 mb-3">
            <div className="form-group" style={{ marginBottom: 0 }}>
              <label>العرض (سم)</label>
              <input type="number" step="0.1" value={wForm.width} onChange={(e) => setWForm({ ...wForm, width: e.target.value })} />
            </div>
            <div className="form-group" style={{ marginBottom: 0 }}>
              <label>الطول (سم)</label>
              <input type="number" step="0.1" value={wForm.length} onChange={(e) => setWForm({ ...wForm, length: e.target.value })} />
            </div>
            <div className="form-group" style={{ marginBottom: 0 }}>
              <label>السمك (ميكرون)</label>
              <input type="number" step="0.1" value={wForm.thickness} onChange={(e) => setWForm({ ...wForm, thickness: e.target.value })} />
            </div>
            <div className="form-group" style={{ marginBottom: 0 }}>
              <label>الكثافة</label>
              <input type="number" step="0.01" value={wForm.density} onChange={(e) => setWForm({ ...wForm, density: e.target.value })} />
            </div>
            <div className="form-group" style={{ marginBottom: 0, gridColumn: '1 / -1' }}>
              <label>معامل الطبقات (الضرب × 2 للكيس المقفول / 1 للشيت)</label>
              <select value={wForm.layers} onChange={(e) => setWForm({ ...wForm, layers: e.target.value })}>
                <option value={2}>2 (كيس / تيوب مقفول)</option>
                <option value={1}>1 (فردة واحدة / شيت)</option>
              </select>
            </div>
          </div>

          <div style={{ padding: 14, borderRadius: 12, background: 'var(--brand-50)', border: '1px solid var(--brand-200)', textAlign: 'center' }}>
            <div className="text-muted" style={{ fontSize: 12 }}>الوزن بالجرام</div>
            <div className="tabular-nums" style={{ fontSize: 30, fontWeight: 900, color: 'var(--brand-700)' }}>
              {bagWeight.toFixed(2)} <span style={{ fontSize: 14 }}>جرام</span>
            </div>
            <div className="text-muted tabular-nums" style={{ fontSize: 12, marginTop: 4 }}>
              عدد الأكياس في الكيلو ≈ <strong>{bagsPerKg.toFixed(1)}</strong> كيس
            </div>
          </div>
        </div>

        {/* 2. Reverse Thickness Calculator */}
        <div className="card card-hover" style={{ borderTop: '4px solid var(--success)' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 16 }}>
            <div style={{ width: 38, height: 38, borderRadius: 10, background: 'var(--success-soft)', color: 'var(--success)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
              <Icons.Layers size={18} />
            </div>
            <div>
              <h3 style={{ margin: 0 }}>حساب السمك العكسي</h3>
              <div className="text-muted" style={{ fontSize: 11.5 }}>(الوزن × 10000) ÷ (العرض × الطول × الكثافة × الطبقات)</div>
            </div>
          </div>

          <div className="grid-2 mb-3">
            <div className="form-group" style={{ marginBottom: 0 }}>
              <label>وزن العينة (جرام)</label>
              <input type="number" step="0.01" value={tForm.weight} onChange={(e) => setTForm({ ...tForm, weight: e.target.value })} />
            </div>
            <div className="form-group" style={{ marginBottom: 0 }}>
              <label>الكثافة</label>
              <input type="number" step="0.01" value={tForm.density} onChange={(e) => setTForm({ ...tForm, density: e.target.value })} />
            </div>
            <div className="form-group" style={{ marginBottom: 0 }}>
              <label>العرض (سم)</label>
              <input type="number" step="0.1" value={tForm.width} onChange={(e) => setTForm({ ...tForm, width: e.target.value })} />
            </div>
            <div className="form-group" style={{ marginBottom: 0 }}>
              <label>الطول (سم)</label>
              <input type="number" step="0.1" value={tForm.length} onChange={(e) => setTForm({ ...tForm, length: e.target.value })} />
            </div>
            <div className="form-group" style={{ marginBottom: 0, gridColumn: '1 / -1' }}>
              <label>معامل الطبقات</label>
              <select value={tForm.layers} onChange={(e) => setTForm({ ...tForm, layers: e.target.value })}>
                <option value={2}>2 (كيس / تيوب مقفول)</option>
                <option value={1}>1 (فردة واحدة / شيت)</option>
              </select>
            </div>
          </div>

          <div style={{ padding: 14, borderRadius: 12, background: 'var(--success-soft)', border: '1px solid var(--success-border)', textAlign: 'center' }}>
            <div className="text-muted" style={{ fontSize: 12 }}>السمك بالميكرون</div>
            <div className="tabular-nums" style={{ fontSize: 30, fontWeight: 900, color: 'var(--success)' }}>
              {reverseMicron.toFixed(2)} <span style={{ fontSize: 14 }}>ميكرون</span>
            </div>
          </div>
        </div>

        {/* 3. Roll Length Calculator */}
        <div className="card card-hover" style={{ borderTop: '4px solid var(--info)' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 16 }}>
            <div style={{ width: 38, height: 38, borderRadius: 10, background: 'var(--info-soft)', color: 'var(--info)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
              <Icons.Film size={18} />
            </div>
            <div>
              <h3 style={{ margin: 0 }}>حساب طول الرول بالمتر</h3>
              <div className="text-muted" style={{ fontSize: 11.5 }}>(صافي الوزن × 1,000,000) ÷ (العرض مم × السمك × الكثافة)</div>
            </div>
          </div>

          <div className="grid-2 mb-3">
            <div className="form-group" style={{ marginBottom: 0 }}>
              <label>صافي الوزن (كجم)</label>
              <input type="number" step="0.01" value={rForm.netKg} onChange={(e) => setRForm({ ...rForm, netKg: e.target.value })} />
            </div>
            <div className="form-group" style={{ marginBottom: 0 }}>
              <label>العرض (سم)</label>
              <input type="number" step="0.1" value={rForm.widthCm} onChange={(e) => setRForm({ ...rForm, widthCm: e.target.value })} />
            </div>
            <div className="form-group" style={{ marginBottom: 0 }}>
              <label>السمك (ميكرون)</label>
              <input type="number" step="0.1" value={rForm.thickness} onChange={(e) => setRForm({ ...rForm, thickness: e.target.value })} />
            </div>
            <div className="form-group" style={{ marginBottom: 0 }}>
              <label>الكثافة</label>
              <input type="number" step="0.01" value={rForm.density} onChange={(e) => setRForm({ ...rForm, density: e.target.value })} />
            </div>
          </div>

          <div style={{ padding: 14, borderRadius: 12, background: 'var(--info-soft)', border: '1px solid var(--info-border)', textAlign: 'center', marginTop: 22 }}>
            <div className="text-muted" style={{ fontSize: 12 }}>الطول المتري للرول</div>
            <div className="tabular-nums" style={{ fontSize: 30, fontWeight: 900, color: 'var(--info)' }}>
              {rollMeters.toFixed(1)} <span style={{ fontSize: 14 }}>متر</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
