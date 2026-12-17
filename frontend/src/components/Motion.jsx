import { createContext, useContext, useEffect, useState, useCallback } from 'react';
import { Icons } from './Icons.jsx';

/* ============================================================
   AnimatedNumber — عداد رقمي متحرك بسلاسة عند التحميل أو التغير
   ============================================================ */
export function AnimatedNumber({ value, duration = 650, decimals = 0, suffix = '', prefix = '' }) {
  const numTarget = Number(value);
  const isNumeric = !isNaN(numTarget) && value !== '' && value !== null && value !== undefined;
  const [display, setDisplay] = useState(isNumeric ? 0 : value);

  useEffect(() => {
    if (!isNumeric) {
      setDisplay(value);
      return;
    }
    let rafId;
    const startVal = 0;
    const startTime = performance.now();

    function step(now) {
      const elapsed = now - startTime;
      const t = Math.min(1, elapsed / duration);
      // easeOutCubic
      const eased = 1 - Math.pow(1 - t, 3);
      const curr = startVal + (numTarget - startVal) * eased;
      setDisplay(curr);
      if (t < 1) rafId = requestAnimationFrame(step);
    }

    rafId = requestAnimationFrame(step);
    return () => cancelAnimationFrame(rafId);
  }, [numTarget, isNumeric, duration, value]);

  if (!isNumeric) return <span>{value}</span>;

  const formatted = Number(display).toLocaleString('ar-EG', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  });

  return (
    <span className="tabular-nums">
      {prefix}
      {formatted}
      {suffix}
    </span>
  );
}

/* ============================================================
   ProgressRing — مؤشر دائري متحرك للنسب المئوية
   ============================================================ */
export function ProgressRing({ percent = 0, size = 76, stroke = 7, color = 'var(--brand-600)', label }) {
  const clamped = Math.max(0, Math.min(100, Number(percent) || 0));
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const offset = c - (clamped / 100) * c;

  return (
    <div style={{ position: 'relative', width: size, height: size, display: 'inline-flex', alignItems: 'center', justifyContent: 'center' }}>
      <svg width={size} height={size} style={{ transform: 'rotate(-90deg)' }}>
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke="var(--bg-secondary)"
          strokeWidth={stroke}
        />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke={color}
          strokeWidth={stroke}
          strokeDasharray={c}
          strokeDashoffset={offset}
          strokeLinecap="round"
          style={{ transition: 'stroke-dashoffset 800ms cubic-bezier(0.22, 1, 0.36, 1)' }}
        />
      </svg>
      <div style={{ position: 'absolute', textAlign: 'center', lineHeight: 1.1 }}>
        <div className="tabular-nums" style={{ fontSize: size * 0.21, fontWeight: 800, color: 'var(--text-primary)' }}>
          {Math.round(clamped)}%
        </div>
        {label && <div style={{ fontSize: 9.5, color: 'var(--text-muted)' }}>{label}</div>}
      </div>
    </div>
  );
}

/* ============================================================
   Toast Notification System
   ============================================================ */
const ToastContext = createContext({ showToast: () => {} });

export function ToastProvider({ children }) {
  const [toasts, setToasts] = useState([]);

  const showToast = useCallback((message, type = 'success', duration = 3400) => {
    const id = Date.now() + Math.random();
    setToasts((prev) => [...prev, { id, message, type }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, duration);
  }, []);

  return (
    <ToastContext.Provider value={{ showToast }}>
      {children}
      <div
        className="no-print"
        style={{
          position: 'fixed',
          bottom: 22,
          left: 22,
          zIndex: 2000,
          display: 'flex',
          flexDirection: 'column',
          gap: 10,
          maxWidth: 360,
          pointerEvents: 'none',
        }}
      >
        {toasts.map((t) => {
          const palette = {
            success: { bg: '#065f46', border: '#10b981', icon: Icons.CheckCircle },
            error: { bg: '#991b1b', border: '#f87171', icon: Icons.AlertTriangle },
            info: { bg: '#1e3a8a', border: '#60a5fa', icon: Icons.Sparkles },
          }[t.type] || { bg: '#0f172a', border: '#3b82f6', icon: Icons.CheckCircle };
          const IconCmp = palette.icon;
          return (
            <div
              key={t.id}
              className="toast-pop"
              style={{
                pointerEvents: 'auto',
                background: palette.bg,
                color: '#ffffff',
                border: `1px solid ${palette.border}`,
                padding: '12px 16px',
                borderRadius: 12,
                boxShadow: '0 14px 30px rgba(0,0,0,0.28)',
                display: 'flex',
                alignItems: 'center',
                gap: 10,
                fontSize: 13.5,
                fontWeight: 600,
              }}
            >
              <IconCmp size={18} />
              <span>{t.message}</span>
            </div>
          );
        })}
      </div>
    </ToastContext.Provider>
  );
}

export function useToast() {
  return useContext(ToastContext);
}
