import { fmtKg } from './prodConstants.jsx';

/**
 * Interactive Horizontal Comparison Bar Chart (Stages or Shifts).
 */
export function HorizontalBarChart({ items = [], valueKey = 'produced_kg', secondaryKey = null, labelKey = 'label', unit = 'كجم', height = 10 }) {
  const maxVal = Math.max(1, ...items.map((x) => Math.max(Number(x[valueKey]) || 0, secondaryKey ? Number(x[secondaryKey]) || 0 : 0)));

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
      {items.map((item, idx) => {
        const val = Number(item[valueKey]) || 0;
        const pct = val > 0 ? Math.max(4, Math.round((val / maxVal) * 100)) : 0;
        const secVal = secondaryKey ? Number(item[secondaryKey]) || 0 : 0;
        const secPct = secVal > 0 ? Math.max(3, Math.round((secVal / maxVal) * 100)) : 0;

        return (
          <div key={item.key || item[labelKey] || idx}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: 12.5, marginBottom: 5, gap: 8 }}>
              <span style={{ fontWeight: 700, color: 'var(--text-primary)' }}>{item[labelKey]}</span>
              <span className="tabular-nums" style={{ fontWeight: 700, color: 'var(--text-secondary)' }}>
                {fmtKg(val)} {unit}
                {secondaryKey && secVal > 0 && (
                  <span style={{ color: 'var(--danger)', fontSize: 11, marginRight: 8 }}>
                    (هالك {fmtKg(secVal)})
                  </span>
                )}
              </span>
            </div>
            <div style={{ height, borderRadius: 999, background: 'var(--bg-secondary)', overflow: 'hidden', position: 'relative' }}>
              <div
                style={{
                  width: `${pct}%`,
                  height: '100%',
                  borderRadius: 999,
                  background: item.color || 'var(--brand-600)',
                  transition: 'width 650ms cubic-bezier(0.22, 1, 0.36, 1)',
                }}
              />
            </div>
            {secondaryKey && secVal > 0 && (
              <div style={{ height: 4, borderRadius: 999, background: 'transparent', overflow: 'hidden', marginTop: 3 }}>
                <div
                  style={{
                    width: `${secPct}%`,
                    height: '100%',
                    borderRadius: 999,
                    background: '#ef4444',
                    transition: 'width 650ms cubic-bezier(0.22, 1, 0.36, 1)',
                  }}
                />
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}

/**
 * Interactive Daily Production & Waste Column Chart (7-day or custom range).
 */
export function DailyTrendChart({ series = [], showWaste = true }) {
  const maxVal = Math.max(1, ...series.map((d) => Number(d.produced_kg) || 0));

  return (
    <div style={{ width: '100%', overflowX: 'auto' }}>
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: `repeat(${Math.max(1, series.length)}, minmax(48px, 1fr))`,
          gap: 10,
          alignItems: 'end',
          minHeight: 190,
          padding: '16px 6px 4px',
        }}
      >
        {series.map((d) => {
          const p = Number(d.produced_kg) || 0;
          const w = Number(d.waste_kg) || 0;
          const pH = p > 0 ? Math.max(8, Math.round((p / maxVal) * 135)) : 4;
          const wH = w > 0 ? Math.max(5, Math.round((w / maxVal) * 135)) : 0;
          const shortDate = d.date ? d.date.slice(5) : '';

          return (
            <div
              key={d.date}
              title={`${d.date}\nالإنتاج السليم: ${fmtKg(p)} كجم\nالهالك: ${fmtKg(w)} كجم\nوردية 1: ${fmtKg(d.shift1)} | وردية 2: ${fmtKg(d.shift2)} | وردية 3: ${fmtKg(d.shift3)}`}
              style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 6 }}
            >
              <div className="tabular-nums" style={{ fontSize: 10.5, fontWeight: 700, color: 'var(--text-secondary)' }}>
                {p > 0 ? fmtKg(p) : '0'}
              </div>
              <div style={{ display: 'flex', alignItems: 'flex-end', gap: 3, height: 140 }}>
                <div
                  style={{
                    width: showWaste ? 18 : 26,
                    height: pH,
                    borderRadius: '6px 6px 2px 2px',
                    background: p > 0 ? 'linear-gradient(180deg, #3b82f6 0%, #1d4ed8 100%)' : 'var(--bg-secondary)',
                    transition: 'height 600ms cubic-bezier(0.22, 1, 0.36, 1)',
                  }}
                />
                {showWaste && w > 0 && (
                  <div
                    style={{
                      width: 10,
                      height: wH,
                      borderRadius: '4px 4px 2px 2px',
                      background: 'linear-gradient(180deg, #f87171 0%, #dc2626 100%)',
                      transition: 'height 600ms cubic-bezier(0.22, 1, 0.36, 1)',
                    }}
                  />
                )}
              </div>
              <div className="tabular-nums text-muted" style={{ fontSize: 11, fontWeight: 600 }}>
                {shortDate}
              </div>
            </div>
          );
        })}
      </div>
      <div style={{ display: 'flex', gap: 16, justifyContent: 'center', fontSize: 11.5, color: 'var(--text-muted)', marginTop: 6 }}>
        <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
          <span style={{ width: 10, height: 10, borderRadius: 3, background: '#2563eb' }} /> إنتاج سليم (كجم)
        </span>
        {showWaste && (
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
            <span style={{ width: 10, height: 10, borderRadius: 3, background: '#dc2626' }} /> هالك منفصل (كجم)
          </span>
        )}
      </div>
    </div>
  );
}

/**
 * Grouped Shift Comparison Columns (Shift 1 vs Shift 2 vs Shift 3).
 */
export function ShiftComparisonChart({ shifts = [] }) {
  const colors = { 1: '#2563eb', 2: '#0891b2', 3: '#7c3aed' };
  const maxVal = Math.max(1, ...shifts.map((s) => Number(s.produced_kg) || 0));

  return (
    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', gap: 12, alignItems: 'end', paddingTop: 10 }}>
      {shifts.map((sh) => {
        const p = Number(sh.produced_kg) || 0;
        const w = Number(sh.waste_kg) || 0;
        const h = p > 0 ? Math.max(14, Math.round((p / maxVal) * 110)) : 8;
        const col = colors[sh.shift] || '#2563eb';
        return (
          <div
            key={sh.shift}
            style={{
              padding: 12,
              borderRadius: 12,
              background: 'var(--bg-subtle)',
              border: '1px solid var(--border)',
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              gap: 8,
            }}
          >
            <div style={{ fontSize: 12, fontWeight: 700, color: col }}>{sh.label}</div>
            <div style={{ height: 118, display: 'flex', alignItems: 'flex-end' }}>
              <div
                style={{
                  width: 38,
                  height: h,
                  borderRadius: '8px 8px 3px 3px',
                  background: `linear-gradient(180deg, ${col}cc 0%, ${col} 100%)`,
                  transition: 'height 650ms cubic-bezier(0.22, 1, 0.36, 1)',
                }}
              />
            </div>
            <div className="tabular-nums" style={{ fontSize: 15, fontWeight: 800, color: 'var(--text-primary)' }}>
              {fmtKg(p)} <span style={{ fontSize: 11, color: 'var(--text-muted)' }}>كجم</span>
            </div>
            <div className="tabular-nums" style={{ fontSize: 11.5, color: w > 0 ? 'var(--danger)' : 'var(--text-muted)', fontWeight: 600 }}>
              هالك: {fmtKg(w)} كجم
            </div>
          </div>
        );
      })}
    </div>
  );
}
