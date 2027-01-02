import { Notification } from '../models/Notification.js';

const ROLE_LABELS = {
  FACTORY_GM: 'مدير عام المصنع',
  ADMIN: 'مدير عام المصنع',
  PRODUCTION_MANAGER: 'مدير الإنتاج',
  PLANNER: 'مدير الإنتاج',
  QUALITY_MANAGER: 'مدير الجودة',
  WAREHOUSE_MANAGER: 'مدير المخزن',
  HR_MANAGER: 'مسؤول الموارد البشرية (HR)',
  STAGE_SUPERVISOR: 'مسؤول المرحلة',
  SHIFT_SUPERVISOR: 'مسؤول الوردية',
  IT_MANAGER: 'مسؤول تكنولوجيا المعلومات (IT)',
  WAREHOUSE: 'مدير المخزن',
  OPERATOR: 'مشغل',
  SALES: 'مبيعات',
  VIEWER: 'مشاهد',
};

export function normalizeRoleServer(role) {
  if (!role) return 'VIEWER';
  if (role === 'ADMIN') return 'FACTORY_GM';
  if (role === 'PLANNER') return 'PRODUCTION_MANAGER';
  if (role === 'WAREHOUSE') return 'WAREHOUSE_MANAGER';
  return role;
}

export function canRoleOpenNotification(userRole, allowedRoles = []) {
  const norm = normalizeRoleServer(userRole);
  if (norm === 'FACTORY_GM') return true;
  if (!Array.isArray(allowedRoles) || allowedRoles.length === 0) return true;
  return allowedRoles.map(normalizeRoleServer).includes(norm);
}

// متجر اتصالات SSE النشطة لكل المستخدمين
const sseClients = new Set();

export function addSseClient(client) {
  sseClients.add(client);
}

export function removeSseClient(client) {
  sseClients.delete(client);
}

export async function notifyAll({
  user,
  category = 'SYSTEM',
  action = 'UPDATE',
  title,
  message = '',
  target_path = '/',
  allowed_roles = ['FACTORY_GM'],
}) {
  try {
    if (!title) return null;
    const actorName = user?.full_name || user?.username || 'مستخدم النظام';
    const actorRole = user?.role || '';
    const actorRoleLabel = ROLE_LABELS[actorRole] || ROLE_LABELS[normalizeRoleServer(actorRole)] || actorRole;

    const doc = await Notification.create({
      actor_id: user?.id || null,
      actor_name: actorName,
      actor_role: actorRole,
      actor_role_label: actorRoleLabel,
      category,
      action,
      title,
      message,
      target_path,
      allowed_roles,
      read_by: user?.id ? [user.id] : [], // الفاعل يعتبر قرأ إشعاره تلقائياً
    });

    const plain = doc.toJSON();
    for (const client of sseClients) {
      try {
        const can_open = canRoleOpenNotification(client.role, plain.allowed_roles);
        const payload = JSON.stringify({
          ...plain,
          can_open,
          is_read: client.userId && plain.actor_id && String(plain.actor_id) === String(client.userId),
        });
        client.res.write(`event: notification\ndata: ${payload}\n\n`);
      } catch {
        // تجاهل خطأ عميل مفصول
      }
    }
    return doc;
  } catch (err) {
    console.error('Notification error:', err.message);
    return null;
  }
}
