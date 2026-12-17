import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';
import { Icons } from '../components/Icons.jsx';

export default function Login() {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPass, setShowPass] = useState(false);
  const { login, loading, error } = useAuth();
  const navigate = useNavigate();

  async function handleSubmit(e) {
    e.preventDefault();
    try {
      await login(username, password);
      navigate('/');
    } catch {
      /* error handled in context */
    }
  }

  return (
    <div className="login-grid">
      {/* Right (RTL): Branding Panel */}
      <div
        className="login-brand-panel"
        style={{
          background: 'linear-gradient(145deg, #0b1120 0%, #0f172a 48%, #1e3a8a 100%)',
          color: '#f1f5f9',
          padding: '52px 48px',
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'space-between',
          position: 'relative',
          overflow: 'hidden',
        }}
      >
        {/* Subtle Decorative Orbs & Grid */}
        <div
          style={{
            position: 'absolute',
            inset: 0,
            backgroundImage:
              'radial-gradient(rgba(148, 163, 184, 0.14) 1px, transparent 1px)',
            backgroundSize: '26px 26px',
            opacity: 0.45,
          }}
        />
        <div
          style={{
            position: 'absolute',
            top: -120,
            left: -80,
            width: 340,
            height: 340,
            borderRadius: '50%',
            background: 'rgba(59, 130, 246, 0.25)',
            filter: 'blur(64px)',
          }}
        />
        <div
          style={{
            position: 'absolute',
            bottom: -140,
            right: -80,
            width: 380,
            height: 380,
            borderRadius: '50%',
            background: 'rgba(14, 165, 233, 0.14)',
            filter: 'blur(70px)',
          }}
        />

        <div style={{ position: 'relative', zIndex: 1 }}>
          <div
            style={{
              width: 60,
              height: 60,
              borderRadius: 16,
              background: 'linear-gradient(135deg, #3b82f6 0%, #1d4ed8 100%)',
              color: '#ffffff',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              boxShadow: '0 10px 28px rgba(37, 99, 235, 0.45)',
              marginBottom: 24,
            }}
          >
            <Icons.Factory size={30} />
          </div>
          <h1 style={{ fontSize: 32, marginBottom: 10, color: '#ffffff', fontWeight: 700 }}>
            الأنصار ERP
          </h1>
          <p style={{ fontSize: 15.5, color: 'rgba(226, 232, 240, 0.85)', lineHeight: 1.8, maxWidth: 420 }}>
            منظومة متكاملة لإدارة أوامر التشغيل، متابعة خطوط الإنتاج، وأرشفة المواصفات الفنية لمصنع الأنصار للبلاستيك.
          </p>
        </div>

        <div className="login-features" style={{ position: 'relative', zIndex: 1 }}>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            {[
              { icon: Icons.Orders, title: 'إدارة أوامر الشغل', desc: 'تتبع دقيق من المواصفات وحتى التسليم' },
              { icon: Icons.Activity, title: 'متابعة الإنتاج والهالك', desc: 'تسجيل لحظي للورديات والماكينات' },
              { icon: Icons.Archive, title: 'أرشيف ذكي وسريع', desc: 'نسخ المواصفات وطباعة بطاقات التشغيل' },
            ].map((f, i) => {
              const IconCmp = f.icon;
              return (
                <div
                  key={i}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: 14,
                    padding: '12px 14px',
                    borderRadius: 12,
                    background: 'rgba(255, 255, 255, 0.05)',
                    border: '1px solid rgba(148, 163, 184, 0.16)',
                  }}
                >
                  <div
                    style={{
                      width: 40,
                      height: 40,
                      borderRadius: 10,
                      background: 'rgba(59, 130, 246, 0.2)',
                      color: '#93c5fd',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      flexShrink: 0,
                    }}
                  >
                    <IconCmp size={20} />
                  </div>
                  <div>
                    <div style={{ fontSize: 13.5, fontWeight: 700, color: '#ffffff' }}>{f.title}</div>
                    <div style={{ fontSize: 12, color: 'rgba(203, 213, 225, 0.78)' }}>{f.desc}</div>
                  </div>
                </div>
              );
            })}
          </div>
          <p style={{ marginTop: 32, fontSize: 12, color: 'rgba(148, 163, 184, 0.65)' }}>
            © 2026 Al-Ansar Plastic Factory — ERP / MES Platform
          </p>
        </div>
      </div>

      {/* Left (RTL): Form Panel */}
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          padding: '32px 24px',
        }}
      >
        <div className="card" style={{ width: '100%', maxWidth: 420, padding: '34px 30px' }}>
          <div style={{ marginBottom: 28 }}>
            <div
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: 6,
                padding: '4px 10px',
                borderRadius: 999,
                background: 'var(--brand-100)',
                color: 'var(--brand-700)',
                fontSize: 11.5,
                fontWeight: 700,
                marginBottom: 12,
              }}
            >
              بوابة الدخول الآمن
            </div>
            <h2 style={{ fontSize: 25, marginBottom: 6 }}>تسجيل الدخول</h2>
            <p className="text-muted" style={{ fontSize: 13.5 }}>
              أدخل بيانات حسابك للوصول إلى لوحة التحكم
            </p>
          </div>

          <form onSubmit={handleSubmit}>
            <div className="form-group">
              <label>اسم المستخدم</label>
              <div className="input-with-icon">
                <span className="input-icon">
                  <Icons.User size={16} />
                </span>
                <input
                  type="text"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  placeholder="أدخل اسم المستخدم"
                  required
                  autoComplete="username"
                  autoFocus
                />
              </div>
            </div>

            <div className="form-group">
              <label>كلمة المرور</label>
              <div style={{ position: 'relative' }}>
                <input
                  type={showPass ? 'text' : 'password'}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  required
                  autoComplete="current-password"
                  style={{ paddingLeft: 42 }}
                />
                <button
                  type="button"
                  onClick={() => setShowPass(!showPass)}
                  aria-label={showPass ? 'إخفاء كلمة المرور' : 'إظهار كلمة المرور'}
                  style={{
                    position: 'absolute',
                    left: 6,
                    top: '50%',
                    transform: 'translateY(-50%)',
                    background: 'transparent',
                    color: 'var(--text-muted)',
                    padding: 6,
                  }}
                >
                  {showPass ? <Icons.EyeOff size={17} /> : <Icons.Eye size={17} />}
                </button>
              </div>
            </div>

            {error && (
              <div className="alert alert-danger">
                <Icons.AlertTriangle size={16} />
                <span>{error}</span>
              </div>
            )}

            <button type="submit" className="btn btn-lg" disabled={loading} style={{ width: '100%', marginTop: 4 }}>
              <span>{loading ? 'جاري التحقق والدخول...' : 'دخول إلى النظام'}</span>
              {!loading && <Icons.ArrowLeft size={17} />}
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
