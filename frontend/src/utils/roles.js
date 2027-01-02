// خريطة الأدوار والصلاحيات المركزية

export const ROLE_META = {
  FACTORY_GM: {
    label: 'مدير عام المصنع',
    badgeColor: '#1e3a8a',
    description: 'صلاحيات كاملة على كافة أقسام المصنع + وضع واعتماد أرشيف خلطات الفيلم',
  },
  ADMIN: {
    label: 'مدير عام المصنع',
    badgeColor: '#1e3a8a',
    description: 'صلاحيات كاملة على كافة أقسام المصنع + وضع واعتماد أرشيف خلطات الفيلم',
  },
  PRODUCTION_MANAGER: {
    label: 'مدير الإنتاج',
    badgeColor: '#0284c7',
    description: 'إدارة أوامر التشغيل، وضع خطة الفيلم واختيار الخلطات المعتمدة، ومتابعة الأقسام الإنتاجية والهالك',
  },
  QUALITY_MANAGER: {
    label: 'مدير الجودة',
    badgeColor: '#059669',
    description: 'مراقبة الجودة في الأقسام، متابعة الهالك والعجز/الزيادة، وحاسبة وزن العينة والسمك',
  },
  WAREHOUSE_MANAGER: {
    label: 'مدير المخزن',
    badgeColor: '#d97706',
    description: 'صرف الخامات للإنتاج، استلام المنتج النهائي والتحميل، ومتابعة الكور وخطط السحب',
  },
  HR_MANAGER: {
    label: 'مسؤول الموارد البشرية (HR)',
    badgeColor: '#7c3aed',
    description: 'إدارة ملفات الموظفين، أجهزة البصمة والحضور والانصراف، الإجازات، السلف والرواتب الشهرية',
  },
  STAGE_SUPERVISOR: {
    label: 'مسؤول المرحلة',
    badgeColor: '#0891b2',
    description: 'تسجيل الإنتاج والهالك والتسليم والاستلام في المرحلة الإنتاجية المكلف بها',
  },
  SHIFT_SUPERVISOR: {
    label: 'مسؤول الوردية',
    badgeColor: '#0d9488',
    description: 'تسجيل إنتاج وهالك الورديات الثلاث ومتابعة الأوردرات الجارية',
  },
  IT_MANAGER: {
    label: 'مسؤول تكنولوجيا المعلومات والصيانة (IT)',
    badgeColor: '#4f46e5',
    description: 'إدارة أجهزة وأصول IT، الدعم الفني والأعطال، الصيانة الدورية، النسخ الاحتياطي وأمان الشبكة',
  },
};

export function normalizeRole(role) {
  if (!role) return 'VIEWER';
  if (role === 'ADMIN') return 'FACTORY_GM';
  if (role === 'PLANNER') return 'PRODUCTION_MANAGER';
  if (role === 'WAREHOUSE') return 'WAREHOUSE_MANAGER';
  return role;
}

export function getRoleLabel(role) {
  return ROLE_META[role]?.label || ROLE_META[normalizeRole(role)]?.label || role;
}

export function isFactoryGM(user) {
  const r = normalizeRole(user?.role);
  return r === 'FACTORY_GM';
}

export function canManageOrders(user) {
  const r = normalizeRole(user?.role);
  return r === 'FACTORY_GM' || r === 'PRODUCTION_MANAGER' || r === 'QUALITY_MANAGER';
}

export function canAccessPath(user, path) {
  const r = normalizeRole(user?.role);
  if (r === 'FACTORY_GM') return true;

  const rules = {
    PRODUCTION_MANAGER: [
      '/',
      '/prod-mgmt',
      '/quality',
      '/center',
      '/orders',
      '/departments',
      '/film-plan',
      '/film-recipes', // قراءة فقط للاطلاع على الخلطات المعتمدة
      '/waste',
      '/archive',
      '/developer',
    ],
    QUALITY_MANAGER: [
      '/',
      '/quality',
      '/prod-mgmt',
      '/center',
      '/orders',
      '/departments',
      '/waste',
      '/calculators',
      '/archive',
      '/customers',
      '/developer',
    ],
    WAREHOUSE_MANAGER: [
      '/',
      '/prod-mgmt/tracking',
      '/center',
      '/orders',
      '/departments',
      '/film-plan', // قراءة فقط لتجهيز خامات الفيلم
      '/customers',
      '/archive',
      '/developer',
    ],
    STAGE_SUPERVISOR: [
      '/',
      '/prod-mgmt',
      '/departments',
      '/developer',
    ],
    SHIFT_SUPERVISOR: [
      '/',
      '/prod-mgmt',
      '/departments',
      '/developer',
    ],
    IT_MANAGER: [
      '/',
      '/it',
      '/users',
      '/calculators',
      '/developer',
    ],
    HR_MANAGER: [
      '/',
      '/hr',
      '/developer',
    ],
  };

  const allowed = rules[r] || ['/'];
  if (path === '/') return true;
  return allowed.some((prefix) => prefix !== '/' && (path === prefix || path.startsWith(prefix + '/')));
}
