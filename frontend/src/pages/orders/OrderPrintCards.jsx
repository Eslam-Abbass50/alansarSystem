import { useEffect, useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import { api } from '../../api/client.js';
import Loading from '../../components/Loading.jsx';
import EmptyState from '../../components/EmptyState.jsx';
import { Icons } from '../../components/Icons.jsx';

const CARDS = [
  { key: 'ALL', label: 'الشامل (كل الأقسام)' },
  { key: 'FILM', label: 'بطاقة قسم الفيلم' },
  { key: 'PRINT', label: 'بطاقة قسم الطباعة' },
  { key: 'LAMINATION', label: 'بطاقة قسم التبطين' },
  { key: 'SLITTER', label: 'بطاقة قسم السليتر' },
  { key: 'CUTTING', label: 'بطاقة قسم التقطيع' },
  { key: 'WAREHOUSE', label: 'بطاقة المخزن والصرف' },
];

export default function OrderPrintCards() {
  const { id } = useParams();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [activeCard, setActiveCard] = useState('ALL');

  useEffect(() => {
    api.get(`/orders/${id}`).then((r) => setData(r.data)).catch(() => {}).finally(() => setLoading(false));
  }, [id]);

  if (loading) return <Loading />;
  if (!data) {
    return (
      <div style={{ padding: 40, maxWidth: 600, margin: '0 auto' }}>
        <EmptyState title="الأمر غير موجود" action={<Link to="/orders"><button className="btn">العودة</button></Link>} />
      </div>
    );
  }

  const { order, film_spec, print_lam_spec, finishing_spec } = data;
  const f = film_spec || {};
  const p = print_lam_spec || {};
  const fin = finishing_spec || {};
  const isCenter = order.line_type === 'CENTER';
  const fmtDate = (d) => (d ? new Date(d).toLocaleDateString('ar-EG') : '—');
  const customerName = order.customer_id?.trade_name || order.customer_name_snapshot || '—';

  return (
    <div style={{ padding: 24, background: 'var(--bg-secondary)', minHeight: '100vh' }}>
      {/* Top Toolbar */}
      <div className="no-print flex-between mb-4" style={{ maxWidth: 1120, margin: '0 auto 16px' }}>
        <Link to={isCenter ? `/center/${order.id}` : `/orders/${order.id}`}>
          <button className="btn-secondary">
            <Icons.ArrowRight size={15} /><span>العودة لتفاصيل الأمر</span>
          </button>
        </Link>
        <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
          {CARDS.map((c) => (
            <button
              key={c.key}
              type="button"
              onClick={() => setActiveCard(c.key)}
              style={{
                background: activeCard === c.key ? '#1e3a8a' : '#ffffff',
                color: activeCard === c.key ? '#ffffff' : '#0f172a',
                border: '1px solid #cbd5e1',
                padding: '7px 12px', fontSize: 12,
              }}
            >
              {c.label}
            </button>
          ))}
        </div>
        <button className="btn" onClick={() => window.print()}>
          <Icons.Printer size={16} /><span>طباعة</span>
        </button>
      </div>

      {/* Printable Document */}
      <div
        className="print-card"
        style={{
          maxWidth: 1120, margin: '0 auto', background: '#ffffff', color: '#0f172a',
          borderRadius: 12, border: '1.5px solid #cbd5e1', overflow: 'hidden',
          boxShadow: '0 14px 38px rgba(15,23,42,0.12)',
        }}
      >
        {/* Header */}
        <div style={{ background: 'linear-gradient(135deg, #0f172a, #1e3a8a)', color: '#ffffff', padding: '18px 26px', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <div>
            <h2 style={{ color: '#ffffff', margin: 0, fontSize: 20 }}>الأنصار للبلاستيك — بطاقة أمر تشغيل</h2>
            <div style={{ fontSize: 11.5, color: '#bfdbfe', marginTop: 3 }}>
              {isCenter ? 'O.W.CENTER — خط السنتر' : 'امر شغل — خط الأستاك'} | {CARDS.find((c) => c.key === activeCard)?.label}
            </div>
          </div>
          <div style={{ textAlign: 'left' }}>
            <div style={{ fontSize: 11, color: '#bfdbfe' }}>Order No.</div>
            <div className="tabular-nums" style={{ fontSize: 30, fontWeight: 900, color: '#ffffff', lineHeight: 1 }}>
              {order.order_code}
            </div>
            <div style={{ fontSize: 11, color: '#dbeafe', marginTop: 4 }}>سنة {order.fiscal_year}</div>
          </div>
        </div>

        {/* Common Header Strip */}
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', borderBottom: '2px solid #cbd5e1', background: '#f8fafc' }}>
          <CellBox label="تاريخ الطلبية" value={fmtDate(order.order_date)} />
          <CellBox label="تاريخ التسليم" value={order.delivery_date ? fmtDate(order.delivery_date) : (order.delivery_status_text || '—')} />
          <CellBox label="اسم العميل" value={customerName} />
          <CellBox label="اسم الطلبية" value={order.product_name} />
          <CellBox label="الكمية المطلوبة" value={`${order.ordered_qty_kg} كجم`} highlight />
          <CellBox label="حالة الطلبية" value={order.order_condition || '—'} />
          <CellBox label="رقم أمر التوريد" value={order.client_po_number || '—'} />
          <CellBox label="معد التقرير" value={order.prepared_by_name || order.prepared_by_code || '—'} />
        </div>

        <div style={{ padding: 20, display: 'flex', flexDirection: 'column', gap: 16 }}>
          {/* FILM SECTION */}
          {(activeCard === 'ALL' || activeCard === 'FILM') && (
            <PrintBox title="قسم الفيلم (البثق)" color="#1d4ed8">
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 6 }}>
                <KV k="كمية البولي إيثيلين" v={f.pe_qty_kg ? `${f.pe_qty_kg} كجم` : f.pe_qty_text} />
                <KV k="نوع المنتج" v={f.material_type} />
                <KV k="العرض" v={f.width_spec} />
                <KV k="السمك" v={f.thickness_text || f.thickness_micron} />
                <KV k="لون الفيلم" v={f.film_color} />
                <KV k="المعالجة" v={f.treatment_text || f.corona_treatment} />
                <KV k="وزن العينة" v={f.sample_weight_text || f.sample_weight_g} />
                <KV k="الطول المتري" v={f.target_meters ? `${f.target_meters} م` : ''} />
                <KV k="وزن الرول / الكور" v={`${f.film_roll_weight || '—'} / ${f.film_core_weight || '—'}`} />
              </div>
              <div style={{ marginTop: 8, paddingTop: 8, borderTop: '1px dashed #cbd5e1', display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 6 }}>
                <KV k="خارجي" v={`${f.outer_recipe || '—'} (خلطات: ${f.outer_batches || '0'} | دفع: ${f.outer_feed_ratio || '0'})`} />
                <KV k="وسط" v={`${f.mid_recipe || '—'} (خلطات: ${f.mid_batches || '0'} | دفع: ${f.mid_feed_ratio || '0'})`} />
                <KV k="داخلي" v={`${f.inner_recipe || '—'} (خلطات: ${f.inner_batches || '0'} | دفع: ${f.inner_feed_ratio || '0'})`} />
              </div>
              {(f.raw_materials_weights || f.film_notes) && (
                <div style={{ marginTop: 6, fontSize: 12, background: '#eff6ff', padding: '6px 10px', borderRadius: 6 }}>
                  <strong>ملاحظات وأوزان الخامات:</strong> {f.raw_materials_weights} {f.film_notes}
                </div>
              )}
            </PrintBox>
          )}

          {/* PRINT SECTION */}
          {(activeCard === 'ALL' || activeCard === 'PRINT') && (
            <PrintBox title="قسم الطباعة" color="#6d28d9">
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 6 }}>
                <KV k="عدد الألوان" v={p.colors_count_text || p.colors_count} />
                <KV k="ألوان الطباعة" v={p.ink_colors} />
                <KV k="نوع الطباعة" v={p.print_type_text || p.print_surface} />
                <KV k="اتجاه اللف" v={p.unwind_direction} />
                <KV k="محيط السليندر" v={p.cylinder_circumference} />
                <KV k="الترس / سمك السريل" v={`${p.gear_teeth || '—'} / ${p.plate_thickness || '—'}`} />
                <KV k="الفوتوسيل / الوحدة" v={`${p.photocell_spec || '—'} / ${p.unit_width_cm || '—'}`} />
                <KV k="التكرار (طول × عرض)" v={`${p.repeat_length_count || '—'} × ${p.repeat_width_count || '—'}`} />
                <KV k="تاريخ الإنتاج" v={p.production_date_label} />
                <KV k="خامة الطباعة" v={`${p.print_substrate || '—'} (${p.print_sub_width || ''} × ${p.print_sub_thick || ''} | ${p.print_sub_qty_kg || ''})`} />
                <KV k="معالجة الخامة" v={p.print_sub_treatment} />
                <KV k="انالوكس / لزوجة" v={`${p.anilox || '—'} / ${p.viscosity || '—'}`} />
              </div>
              {p.print_notes && (
                <div style={{ marginTop: 6, fontSize: 12, background: '#f5f3ff', padding: '6px 10px', borderRadius: 6 }}>
                  <strong>ملاحظات الطباعة:</strong> {p.print_notes}
                </div>
              )}
            </PrintBox>
          )}

          {/* LAMINATION SECTION */}
          {(activeCard === 'ALL' || activeCard === 'LAMINATION') && (
            <PrintBox title="قسم التبطين" color="#0284c7">
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 6 }}>
                <KV k="خامة التبطين 1" v={`${p.lam1_substrate || '—'} (${p.lam1_width || ''} × ${p.lam1_thick || ''} | ${p.lam1_qty_kg || ''})`} />
                <KV k="خامة التبطين 2" v={`${p.lam2_substrate || '—'} (${p.lam2_width || ''} × ${p.lam2_thick || ''} | ${p.lam2_qty_kg || ''})`} />
                <KV k="الصمغ / ريزن / مثبت" v={`${p.glue_type || '—'} (${p.resin_ratio || '—'} : ${p.hardener_ratio || '—'})`} />
              </div>
            </PrintBox>
          )}

          {/* SLITTER SECTION */}
          {(activeCard === 'ALL' || activeCard === 'SLITTER') && (
            <PrintBox title="قسم السليتر" color="#b45309">
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 6 }}>
                <KV k="عرض الوحدة" v={fin.slit_unit_width_cm} />
                <KV k="اتجاه اللف السليتر" v={fin.slit_unwind_dir} />
                <KV k="الطول المتري" v={fin.slit_target_meters} />
                <KV k="الوزن / القطر الخارجي" v={fin.slit_target_wt_or_od} />
                <KV k="نوع الوزن" v={fin.slit_weight_type} />
                <KV k="خصم الكور / القطر الداخلي" v={`${fin.slit_core_deduction || '—'} / ${fin.slit_core_inner_diam || '—'}`} />
              </div>
              {fin.slit_notes && (
                <div style={{ marginTop: 6, fontSize: 12, background: '#fffbeb', padding: '6px 10px', borderRadius: 6 }}>
                  <strong>ملاحظات السليتر:</strong> {fin.slit_notes}
                </div>
              )}
            </PrintBox>
          )}

          {/* CUTTING SECTION */}
          {(activeCard === 'ALL' || activeCard === 'CUTTING') && (
            <PrintBox title="قسم التقطيع والتفصيل" color="#059669">
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 6 }}>
                <KV k="شكل المنتج" v={fin.bag_shape} />
                <KV k="مقاس التفصيل" v={fin.cut_dimensions} />
                <KV k="نوع اللحام" v={fin.seal_type} />
                <KV k="عرض × طول الكيس" v={`${fin.bag_width_cm || '—'} × ${fin.bag_length_cm || '—'}`} />
                <KV k="وزن الشيكارة / الكرتونة" v={fin.sack_or_box_weight_kg} />
              </div>
              {fin.cutting_notes && (
                <div style={{ marginTop: 6, fontSize: 12, background: '#ecfdf5', padding: '6px 10px', borderRadius: 6 }}>
                  <strong>ملاحظات التقطيع:</strong> {fin.cutting_notes}
                </div>
              )}
            </PrintBox>
          )}

          {/* WAREHOUSE SECTION */}
          {(activeCard === 'ALL' || activeCard === 'WAREHOUSE') && (
            <PrintBox title="قسم المخزن والخامات المنصرفة" color="#334155">
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 6, marginBottom: 8 }}>
                <KV k="السعر" v={order.price_display || order.unit_price} />
                <KV k="نوع الإذن" v={order.invoice_type_label || order.invoice_type} />
                <KV k="العميل يخصم كور / نوع الكور" v={`${order.customer_deducts_core || '—'} / ${order.core_type || '—'}`} />
                <KV k="ثمن السريل" v={order.plate_cost_display || order.plate_cost} />
                <KV k="ملاحظات المخزن" v={order.warehouse_notes} />
              </div>
              {order.warehouse_issuance?.length > 0 && (
                <table style={{ width: '100%', minWidth: 0, fontSize: 11.5, borderCollapse: 'collapse' }}>
                  <thead>
                    <tr>
                      <th style={{ padding: 6 }}>الصنف</th><th style={{ padding: 6 }}>التاريخ</th><th style={{ padding: 6 }}>الكمية</th>
                      <th style={{ padding: 6 }}>النوع</th><th style={{ padding: 6 }}>المستلم</th><th style={{ padding: 6 }}>أمين المخزن</th>
                    </tr>
                  </thead>
                  <tbody>
                    {order.warehouse_issuance.map((w, idx) => (
                      <tr key={idx}>
                        <td style={{ padding: 6 }}>{w.item_name}</td>
                        <td style={{ padding: 6 }}>{fmtDate(w.issue_date)}</td>
                        <td style={{ padding: 6 }}>{w.qty_kg} كجم</td>
                        <td style={{ padding: 6 }}>{w.material_type || '—'}</td>
                        <td style={{ padding: 6 }}>{w.receiver_name || '—'}</td>
                        <td style={{ padding: 6 }}>{w.warehouse_keeper || '—'}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </PrintBox>
          )}

          {/* Signatures */}
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 20, marginTop: 14, paddingTop: 14, borderTop: '2px dashed #cbd5e1' }}>
            {['الإدارة الفنية', 'مشرف القسم', 'مراقب الجودة', 'أمين المخزن'].map((sig) => (
              <div key={sig} style={{ textAlign: 'center' }}>
                <div style={{ borderBottom: '1.5px solid #1e3a8a', height: 36, marginBottom: 6 }} />
                <div style={{ fontSize: 11, fontWeight: 700 }}>{sig}</div>
              </div>
            ))}
          </div>
          <div style={{ textAlign: 'center', fontSize: 10, color: '#64748b' }}>
            Issue No. (2) Date: 1/1/2022 Page 1 of 1 — Al-Ansar Plastic Factory ERP
          </div>
        </div>
      </div>

      <style>{`
        @media print {
          body * { visibility: hidden; }
          .print-card, .print-card * { visibility: visible; }
          .print-card { position: absolute; left: 0; top: 0; width: 100%; box-shadow: none !important; border: none !important; border-radius: 0 !important; }
          @page { size: A4; margin: 8mm; }
        }
      `}</style>
    </div>
  );
}

function CellBox({ label, value, highlight }) {
  return (
    <div style={{ padding: '8px 12px', borderLeft: '1px solid #cbd5e1', borderBottom: '1px solid #e2e8f0', background: highlight ? '#eff6ff' : 'transparent' }}>
      <div style={{ fontSize: 10, color: '#64748b', fontWeight: 600 }}>{label}</div>
      <div style={{ fontSize: 12.5, fontWeight: 700, color: highlight ? '#1e3a8a' : '#0f172a' }}>{value || '—'}</div>
    </div>
  );
}

function PrintBox({ title, color, children }) {
  return (
    <div style={{ border: `1.5px solid ${color}40`, borderRadius: 10, overflow: 'hidden' }}>
      <div style={{ background: color, color: '#fff', padding: '6px 12px', fontSize: 12.5, fontWeight: 800 }}>{title}</div>
      <div style={{ padding: 10 }}>{children}</div>
    </div>
  );
}

function KV({ k, v }) {
  return (
    <div style={{ fontSize: 11.5, padding: '4px 6px', borderBottom: '1px solid #f1f5f9', display: 'flex', justifyContent: 'space-between', gap: 6 }}>
      <span style={{ color: '#64748b', fontWeight: 600 }}>{k}:</span>
      <strong style={{ color: '#0f172a', textAlign: 'left' }}>{v || '—'}</strong>
    </div>
  );
}
