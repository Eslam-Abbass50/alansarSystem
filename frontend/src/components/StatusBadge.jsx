const LABELS = {
  PENDING: 'قيد الانتظار',
  IN_PROGRESS: 'قيد التنفيذ',
  COMPLETED: 'مكتمل',
  HOLD: 'معلق',
  CANCELLED: 'ملغي',
  OVER_PRODUCTION: 'زيادة إنتاج',
  SHORTAGE: 'عجز',
  EXACT: 'مطابق',
};

export default function StatusBadge({ status }) {
  return (
    <span className={`badge badge-${status}`}>
      <span className="badge-dot" />
      {LABELS[status] || status}
    </span>
  );
}
