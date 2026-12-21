export const HR_DEPARTMENTS = [
  'الفيلم',
  'الطباعة',
  'التبطين',
  'السليتر',
  'التقطيع',
  'المخزن',
  'الجودة',
  'الصيانة',
  'الأمن والخدمات',
  'الإدارة',
];

export const SHIFTS = [
  { label: 'الأولى (صباحي)', value: 'الأولى', start: '08:00', end: '16:00' },
  { label: 'الثانية (مسائي)', value: 'الثانية', start: '16:00', end: '00:00' },
  { label: 'الثالثة (ليلي)', value: 'الثالثة', start: '00:00', end: '08:00' },
  { label: 'إداري', value: 'إداري', start: '09:00', end: '17:00' },
];

export const EMP_STATUS_META = {
  ACTIVE: { label: 'على رأس العمل', bg: 'var(--success-soft)', color: 'var(--success)' },
  ON_LEAVE: { label: 'في إجازة', bg: 'var(--info-soft)', color: 'var(--info)' },
  SUSPENDED: { label: 'موقوف مؤقتاً', bg: 'var(--warning-soft)', color: 'var(--warning)' },
  TERMINATED: { label: 'منتهي الخدمة', bg: 'var(--danger-soft)', color: 'var(--danger)' },
};

export const ATT_STATUS_META = {
  PRESENT: { label: 'حاضر', bg: 'var(--success-soft)', color: 'var(--success)' },
  LATE: { label: 'متأخر', bg: 'var(--warning-soft)', color: 'var(--warning)' },
  ABSENT: { label: 'غائب', bg: 'var(--danger-soft)', color: 'var(--danger)' },
  LEAVE: { label: 'إجازة', bg: 'var(--info-soft)', color: 'var(--info)' },
  HALF_DAY: { label: 'نصف يوم', bg: 'var(--brand-50)', color: 'var(--brand-700)' },
  HOLIDAY: { label: 'عطلة رسمية', bg: 'var(--bg-subtle)', color: 'var(--text-muted)' },
};

export const LEAVE_TYPES = [
  { value: 'ANNUAL', label: 'إجازة سنوية' },
  { value: 'SICK', label: 'إجازة مرضية' },
  { value: 'CASUAL', label: 'إجازة عارضة' },
  { value: 'UNPAID', label: 'إجازة بدون أجر' },
  { value: 'PERMISSION', label: 'إذن تأخير / انصراف' },
];
