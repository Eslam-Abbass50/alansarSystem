export default function Loading({ message = 'جاري تحميل البيانات...' }) {
  return (
    <div className="flex-center" style={{ padding: '72px 24px', flexDirection: 'column', gap: 14 }}>
      <div className="spinner" />
      <p className="text-muted" style={{ fontSize: 13.5, fontWeight: 500 }}>
        {message}
      </p>
    </div>
  );
}
