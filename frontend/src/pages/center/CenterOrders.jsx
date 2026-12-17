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

export default function CenterOrders() {
  const navigate = useNavigate();
  const { user } = useAuth();
  const { showToast } = useToast();
  const canManage = canManageOrders(user);
  const [orders, setOrders] = useState([]);
  const [years, setYears] = useState([]);
  const [selectedYear, setSelectedYear] = useState('');
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    api.get('/orders/years?line_type=CENTER').then((r) => setYears(r.data || [])).catch(() => {});
  }, []);

  async function load(activeStatus = statusFilter, activeSearch = search, activeYear = selectedYear) {
    setLoading(true);
    try {
      const params = { line_type: 'CENTER' };
      if (activeYear) params.year = activeYear;
      if (activeSearch.trim()) params.search = activeSearch.trim();
      if (activeStatus) params.status = activeStatus;
      const { data } = await api.get('/orders', { params });
      setOrders(data || []);
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    load(statusFilter, search, selectedYear);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [statusFilter, selectedYear]);

  const stats = {
    total: orders.length,
    inProgress: orders.filter((o) => o.status === 'IN_PROGRESS').length,
    completed: orders.filter((o) => o.status === 'COMPLETED').length,
    totalKg: orders.reduce((acc, o) => acc + (Number(o.ordered_qty_kg) || 0), 0),
  };

  return (
    <div>
      <PageHeader
        title="أوامر خط السنتر (CENTER)"
        subtitle="التشغيل المباشر، التبطين والطباعة العكسية، ومتابعة أوامر السنتر السنوية"
        icon={<Icons.Layers size={20} />}
        actions={
          <Link to="/center/new">
            <button className="btn btn-lg">
              <Icons.Plus size={17} />
              <span>أمر سنتر جديد</span>
            </button>
          </Link>
        }
      />

      <div className="grid-4 mb-4 stagger-grid">
        <StatCard label="إجمالي أوامر السنتر" value={stats.total} accent="brand" icon={<Icons.Orders size={20} />} />
        <StatCard label="قيد التنفيذ" value={stats.inProgress} accent="info" icon={<Icons.Activity size={20} />} />
        <StatCard label="مكتملة" value={stats.completed} accent="success" icon={<Icons.CheckCircle size={20} />} />
        <StatCard
          label="إجمالي الكميات (كجم)"
          value={Math.round(stats.totalKg)}
          accent="warning"
          icon={<Icons.Scale size={20} />}
        />
      </div>

      {/* Year & Status Filters */}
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
            const active = statusFilter === t.value;
            return (
              <button
                key={t.value || 'ALL'}
                type="button"
                onClick={() => setStatusFilter(t.value)}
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

        <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
          <div className="input-with-icon" style={{ flex: '1 1 260px' }}>
            <span className="input-icon"><Icons.Search size={16} /></span>
            <input
              placeholder="ابحث بكود الأمر (مثل A616) أو العميل أو الصنف أو رقم التوريد..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && load(statusFilter, search, selectedYear)}
            />
          </div>
          <button className="btn" onClick={() => load(statusFilter, search, selectedYear)}>
            <Icons.Search size={15} />
            <span>بحث</span>
          </button>
          {(search || statusFilter || selectedYear) && (
            <button
              className="btn-secondary"
              onClick={() => {
                setSearch('');
                setStatusFilter('');
                setSelectedYear('');
                load('', '', '');
              }}
            >
              <Icons.RotateCcw size={15} />
              <span>إعادة تعيين</span>
            </button>
          )}
        </div>
      </div>

      {loading ? (
        <Loading />
      ) : orders.length === 0 ? (
        <EmptyState
          icon={<Icons.Layers size={28} />}
          title="لا توجد أوامر في خط السنتر"
          description="أنشئ أمر سنتر جديد أو استورد شيتات السنتر (2014–2026) من مركز الاستيراد."
          action={
            <div style={{ display: 'flex', gap: 10, justifyContent: 'center' }}>
              <Link to="/center/new">
                <button className="btn"><Icons.Plus size={16} /><span>أمر سنتر جديد</span></button>
              </Link>
              <Link to="/import">
                <button className="btn-secondary"><Icons.FileSpreadsheet size={16} /><span>استيراد من الإكسل</span></button>
              </Link>
            </div>
          }
        />
      ) : (
        <div className="table-container">
          <table>
            <thead>
              <tr>
                <th>كود الأمر</th>
                <th>الطلبية</th>
                <th>العميل</th>
                <th>حالة الطلبية</th>
                <th>الكمية</th>
                <th>الحالة</th>
                <th>السعر</th>
                <th style={{ width: canManage ? 240 : 140 }}>إجراءات</th>
              </tr>
            </thead>
            <tbody>
              {orders.map((o) => (
                <tr key={o.id}>
                  <td className="tabular-nums">
                    <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                      <strong style={{ color: 'var(--brand-700)' }}>#{o.order_code}</strong>
                      {o.is_urgent && (
                        <span title="مستعجل" style={{ color: 'var(--warning)', display: 'inline-flex' }}>
                          <Icons.Zap size={14} />
                        </span>
                      )}
                    </div>
                    <div className="text-muted" style={{ fontSize: 11 }}>{o.fiscal_year}</div>
                  </td>
                  <td style={{ fontWeight: 600 }}>{o.product_name}</td>
                  <td className="text-secondary">{o.customer_id?.trade_name || o.customer_name_snapshot || '—'}</td>
                  <td>
                    <span className="badge badge-BRAND">{o.order_condition || 'جديدة'}</span>
                  </td>
                  <td className="tabular-nums" style={{ fontWeight: 600 }}>
                    {o.ordered_qty_kg ? `${Number(o.ordered_qty_kg).toLocaleString('ar-EG')} كجم` : o.raw_qty_text || '—'}
                  </td>
                  <td><StatusBadge status={o.status} /></td>
                  <td className="tabular-nums text-muted" style={{ fontSize: 12.5 }}>
                    {o.price_display || (o.unit_price ? `${o.unit_price} ج` : '—')}
                  </td>
                  <td>
                    <div style={{ display: 'flex', gap: 6 }}>
                      <Link to={`/center/${o.id}`}>
                        <button className="btn-secondary btn-sm" title="فتح">
                          <Icons.Eye size={14} />
                          <span>فتح</span>
                        </button>
                      </Link>
                      <Link to={`/orders/${o.id}/print`}>
                        <button className="btn-secondary btn-icon" title="طباعة بطاقات O.W.CENTER">
                          <Icons.Printer size={14} />
                        </button>
                      </Link>
                      {canManage && (
                        <>
                          <button
                            className="btn-secondary btn-icon"
                            onClick={() => navigate(`/center/new?edit=${o.id}`)}
                            title="تعديل الأمر"
                            aria-label="تعديل الأمر"
                          >
                            <Icons.Edit size={14} />
                          </button>
                          <button
                            className="btn btn-sm"
                            onClick={() => navigate(`/center/new?copy=${o.id}`)}
                            title="نسخ المواصفات لأمر جديد"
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
        title="حذف أمر شغل السنتر"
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
            load(statusFilter, search, selectedYear);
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
