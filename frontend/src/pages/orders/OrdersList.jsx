import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { api } from '../../api/client.js';
import Loading from '../../components/Loading.jsx';
import StatusBadge from '../../components/StatusBadge.jsx';
import PageHeader from '../../components/PageHeader.jsx';
import StatCard from '../../components/StatCard.jsx';
import EmptyState from '../../components/EmptyState.jsx';
import ConfirmDeleteModal from '../../components/ConfirmDeleteModal.jsx';
import { useToast } from '../../components/Motion.jsx';
import { Icons } from '../../components/Icons.jsx';
import { useAuth } from '../../context/AuthContext.jsx';
import { canManageOrders } from '../../utils/roles.js';

const STATUS_TABS = [
  { value: '', label: 'الكل' },
  { value: 'PENDING', label: 'قيد الانتظار' },
  { value: 'IN_PROGRESS', label: 'قيد التنفيذ' },
  { value: 'COMPLETED', label: 'مكتمل' },
  { value: 'HOLD', label: 'معلق' },
];

export default function OrdersList() {
  const navigate = useNavigate();
  const { user } = useAuth();
  const { showToast } = useToast();
  const canManage = canManageOrders(user);
  const [orders, setOrders] = useState([]);
  const [years, setYears] = useState([]);
  const [selectedYear, setSelectedYear] = useState('');
  const [loading, setLoading] = useState(true);
  const [filters, setFilters] = useState({ search: '', status: '', line_type: 'STACK' });
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    api.get('/orders/years').then((r) => setYears(r.data || [])).catch(() => {});
  }, []);

  async function load(activeFilters = filters, activeYear = selectedYear) {
    setLoading(true);
    try {
      const params = {};
      if (activeYear) params.year = activeYear;
      if (activeFilters.search) params.search = activeFilters.search;
      if (activeFilters.status) params.status = activeFilters.status;
      if (activeFilters.line_type) params.line_type = activeFilters.line_type;
      const { data } = await api.get('/orders', { params });
      setOrders(data || []);
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    load(filters, selectedYear);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [filters.status, filters.line_type, selectedYear]);

  function resetFilters() {
    const empty = { search: '', status: '', line_type: 'STACK' };
    setFilters(empty);
    setSelectedYear('');
    load(empty, '');
  }

  const stats = {
    total: orders.length,
    inProgress: orders.filter((o) => o.status === 'IN_PROGRESS').length,
    completed: orders.filter((o) => o.status === 'COMPLETED').length,
    totalKg: orders.reduce((acc, o) => acc + (Number(o.ordered_qty_kg) || 0), 0),
  };

  return (
    <div>
      <PageHeader
        title="أوامر التشغيل النشطة"
        subtitle="متابعة أوامر التشغيل قيد التنفيذ — السجل التاريخي والسنوي الكامل لخط الأستاك متاح في الأرشيف"
        icon={<Icons.Orders size={20} />}
        actions={
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            <Link to="/archive">
              <button className="btn-secondary">
                <Icons.Archive size={16} />
                <span>خط الأستاك (الأرشيف)</span>
              </button>
            </Link>
            {canManage && (
              <Link to="/orders/new">
                <button className="btn btn-lg">
                  <Icons.Plus size={17} />
                  <span>أمر تشغيل جديد</span>
                </button>
              </Link>
            )}
          </div>
        }
      />

      <div className="grid-4 mb-4 stagger-grid">
        <StatCard label="إجمالي الأوامر" value={stats.total} accent="brand" icon={<Icons.Orders size={20} />} />
        <StatCard label="قيد التنفيذ" value={stats.inProgress} accent="info" icon={<Icons.Activity size={20} />} />
        <StatCard label="مكتملة" value={stats.completed} accent="success" icon={<Icons.CheckCircle size={20} />} />
        <StatCard label="إجمالي الكميات (كجم)" value={Math.round(stats.totalKg)} accent="warning" icon={<Icons.Scale size={20} />} />
      </div>

      {/* Filters */}
      <div className="card mb-4">
        {years.length > 0 && (
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap', marginBottom: 14 }}>
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontWeight: 700, fontSize: 13, color: 'var(--text-secondary)' }}>
              <Icons.Calendar size={15} style={{ color: 'var(--brand-600)' }} />
              <span>السنة:</span>
            </span>
            <button
              type="button"
              onClick={() => setSelectedYear('')}
              style={{
                background: selectedYear === '' ? 'var(--brand-700)' : 'var(--bg-subtle)',
                color: selectedYear === '' ? '#ffffff' : 'var(--text-primary)',
                border: selectedYear === '' ? '1px solid var(--brand-700)' : '1px solid var(--border)',
                padding: '5px 13px', borderRadius: 999, fontSize: 12.5, fontWeight: 700,
              }}
            >
              الكل
            </button>
            {years.map((y) => {
              const active = String(selectedYear) === String(y.year);
              return (
                <button
                  key={y.year}
                  type="button"
                  onClick={() => setSelectedYear(String(y.year))}
                  className="tabular-nums"
                  style={{
                    background: active ? 'var(--brand-700)' : 'var(--bg-subtle)',
                    color: active ? '#ffffff' : 'var(--text-primary)',
                    border: active ? '1px solid var(--brand-700)' : '1px solid var(--border)',
                    padding: '5px 13px', borderRadius: 999, fontSize: 12.5, fontWeight: 700,
                  }}
                >
                  {y.year} ({y.count})
                </button>
              );
            })}
          </div>
        )}

        <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginBottom: 14 }}>
          {STATUS_TABS.map((t) => {
            const active = filters.status === t.value;
            return (
              <button
                key={t.value || 'ALL'}
                type="button"
                onClick={() => setFilters({ ...filters, status: t.value })}
                style={{
                  background: active ? 'var(--brand-700)' : 'var(--bg-subtle)',
                  color: active ? '#ffffff' : 'var(--text-primary)',
                  border: active ? '1px solid var(--brand-700)' : '1px solid var(--border)',
                  padding: '6px 14px', borderRadius: 999, fontSize: 12.5, fontWeight: 700,
                }}
              >
                {t.label}
              </button>
            );
          })}
        </div>

        <div className="grid-3" style={{ marginBottom: 14 }}>
          <div className="form-group" style={{ marginBottom: 0, gridColumn: 'span 2' }}>
            <label>بحث بالصنف أو الكود أو العميل</label>
            <div className="input-with-icon">
              <span className="input-icon"><Icons.Search size={16} /></span>
              <input
                placeholder="اسم الصنف / كود الأمر / العميل..."
                value={filters.search}
                onChange={(e) => setFilters({ ...filters, search: e.target.value })}
                onKeyDown={(e) => e.key === 'Enter' && load()}
              />
            </div>
          </div>
          <div className="form-group" style={{ marginBottom: 0 }}>
            <label>خط الإنتاج</label>
            <select
              value={filters.line_type}
              onChange={(e) => setFilters({ ...filters, line_type: e.target.value })}
            >
              <option value="STACK">خط الأستاك (STACK)</option>
              <option value="CENTER">خط السنتر (CENTER)</option>
              <option value="">جميع الخطوط</option>
            </select>
          </div>
        </div>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          <button className="btn" onClick={() => load()}>
            <Icons.Filter size={15} /><span>تطبيق الفلتر</span>
          </button>
          {(filters.search || filters.status || filters.line_type !== 'STACK' || selectedYear) && (
            <button className="btn-secondary" onClick={resetFilters}>
              <Icons.RotateCcw size={15} /><span>إعادة تعيين</span>
            </button>
          )}
        </div>
      </div>

      {loading ? (
        <Loading />
      ) : orders.length === 0 ? (
        <EmptyState
          icon={<Icons.Orders size={28} />}
          title="لا توجد أوامر مطابقة"
          description="لم يتم العثور على أوامر تشغيل تطابق معايير البحث الحالية."
          action={
            <Link to="/orders/new">
              <button className="btn"><Icons.Plus size={16} /><span>إنشاء أمر أستاك جديد</span></button>
            </Link>
          }
        />
      ) : (
        <div className="table-container">
          <table>
            <thead>
              <tr>
                <th>الكود</th>
                <th>الصنف</th>
                <th>العميل</th>
                <th>الخط</th>
                <th>الكمية (كجم)</th>
                <th>الحالة</th>
                <th>تاريخ التسليم</th>
                <th style={{ width: canManage ? 240 : 140 }}>إجراءات</th>
              </tr>
            </thead>
            <tbody>
              {orders.map((o) => (
                <tr key={o.id}>
                  <td className="tabular-nums">
                    <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                      <strong style={{ color: 'var(--brand-700)' }}>#{o.order_code}</strong>
                      {o.is_urgent && <Icons.Zap size={14} style={{ color: 'var(--warning)' }} />}
                    </div>
                    <div className="text-muted" style={{ fontSize: 11 }}>{o.fiscal_year}</div>
                  </td>
                  <td style={{ fontWeight: 600 }}>{o.product_name}</td>
                  <td className="text-secondary">{o.customer_id?.trade_name || o.customer_name_snapshot || '—'}</td>
                  <td>
                    <span className="badge badge-BRAND">{o.line_type === 'CENTER' ? 'السنتر' : 'الأستاك'}</span>
                  </td>
                  <td className="tabular-nums" style={{ fontWeight: 600 }}>
                    {Number(o.ordered_qty_kg || 0).toLocaleString('ar-EG')}
                  </td>
                  <td><StatusBadge status={o.status} /></td>
                  <td className="text-muted tabular-nums" style={{ fontSize: 12.5 }}>
                    {o.delivery_date ? new Date(o.delivery_date).toLocaleDateString('ar-EG') : o.delivery_status_text || '—'}
                  </td>
                  <td>
                    <div style={{ display: 'flex', gap: 6 }}>
                      <Link to={`/orders/${o.id}`}>
                        <button className="btn-secondary btn-sm"><Icons.Eye size={14} /><span>فتح</span></button>
                      </Link>
                      <Link to={`/orders/${o.id}/print`}>
                        <button className="btn-secondary btn-icon" title="طباعة بطاقات الأقسام">
                          <Icons.Printer size={14} />
                        </button>
                      </Link>
                      {canManage && (
                        <>
                          <button
                            className="btn-secondary btn-icon"
                            onClick={() => navigate(o.line_type === 'CENTER' ? `/center/new?edit=${o.id}` : `/orders/new?edit=${o.id}`)}
                            title="تعديل الأمر"
                            aria-label="تعديل الأمر"
                          >
                            <Icons.Edit size={14} />
                          </button>
                          <button
                            className="btn btn-sm"
                            onClick={() => navigate(o.line_type === 'CENTER' ? `/center/new?copy=${o.id}` : `/orders/new?copy=${o.id}`)}
                            title="نسخ المواصفات"
                          >
                            <Icons.Copy size={13} />
                          </button>
                          <button
                            className="btn-danger btn-icon"
                            onClick={() => setDeleteTarget(o)}
                            title="حذف الأمر"
                            aria-label="حذف الأمر"
                          >
                            <Icons.Trash size={14} />
                          </button>
                        </>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <ConfirmDeleteModal
        isOpen={Boolean(deleteTarget)}
        title="حذف أمر الشغل"
        itemLabel={deleteTarget ? `#${deleteTarget.order_code} — ${deleteTarget.product_name}` : ''}
        description="سيتم حذف أمر الشغل ومواصفات الفيلم والطباعة والتقطيع وسجلات الإنتاج المرتبطة به نهائياً."
        deleting={deleting}
        onCancel={() => !deleting && setDeleteTarget(null)}
        onConfirm={async () => {
          if (!deleteTarget) return;
          setDeleting(true);
          try {
            await api.delete(`/orders/${deleteTarget.id}`);
            showToast(`تم حذف الأمر #${deleteTarget.order_code}`);
            setDeleteTarget(null);
            load(filters, selectedYear);
          } catch (e) {
            showToast(e.response?.data?.error || 'تعذر حذف الأمر', 'error');
          } finally {
            setDeleting(false);
          }
        }}
      />
    </div>
  );
}
