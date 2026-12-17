import { Router } from 'express';
import { User, ROLE_VALUES } from '../models/User.js';
import { auth, requireRole } from '../middleware/auth.js';
import { notifyAll } from '../utils/notificationHub.js';

const router = Router();
router.use(auth);
router.use(requireRole('FACTORY_GM', 'ADMIN'));

// GET /api/users
router.get('/', async (req, res, next) => {
  try {
    const users = await User.find().sort({ created_at: -1 });
    res.json(users);
  } catch (err) {
    next(err);
  }
});

// POST /api/users
router.post('/', async (req, res, next) => {
  try {
    const { username, password, full_name, role } = req.body;
    if (!username || !password) {
      return res.status(400).json({ error: 'اسم المستخدم وكلمة المرور مطلوبان' });
    }
    if (role && !ROLE_VALUES.includes(role)) {
      return res.status(400).json({ error: 'الدور الوظيفي غير صالح' });
    }
    const exists = await User.findOne({ username: username.toLowerCase() });
    if (exists) return res.status(409).json({ error: 'اسم المستخدم موجود بالفعل' });

    const created = await User.create({
      username,
      password_hash: password,
      full_name: full_name || '',
      role: role || 'PRODUCTION_MANAGER',
    });
    await notifyAll({
      user: req.user,
      category: 'USER',
      action: 'CREATE',
      title: `إنشاء حساب مدير جديد: ${created.full_name || created.username}`,
      message: `الدور: ${created.role}`,
      target_path: '/users',
      allowed_roles: ['FACTORY_GM'],
    });
    res.status(201).json(created);
  } catch (err) {
    next(err);
  }
});

// PATCH /api/users/:id
router.patch('/:id', async (req, res, next) => {
  try {
    const user = await User.findById(req.params.id).select('+password_hash');
    if (!user) return res.status(404).json({ error: 'المستخدم غير موجود' });

    const { full_name, role, is_active, password } = req.body;
    if (full_name !== undefined) user.full_name = full_name;
    if (role !== undefined && ROLE_VALUES.includes(role)) user.role = role;
    if (is_active !== undefined) user.is_active = Boolean(is_active);
    if (password && String(password).trim()) user.password_hash = String(password).trim();

    await user.save();
    await notifyAll({
      user: req.user,
      category: 'USER',
      action: 'UPDATE',
      title: `تحديث صلاحيات/حالة المستخدم: ${user.full_name || user.username}`,
      message: `الدور: ${user.role} • ${user.is_active ? 'نشط' : 'موقوف'}`,
      target_path: '/users',
      allowed_roles: ['FACTORY_GM'],
    });
    res.json(user);
  } catch (err) {
    next(err);
  }
});

// DELETE /api/users/:id
router.delete('/:id', async (req, res, next) => {
  try {
    if (req.params.id === req.user.id) {
      return res.status(400).json({ error: 'لا يمكنك حذف حسابك الحالي' });
    }
    await User.findByIdAndDelete(req.params.id);
    res.json({ ok: true });
  } catch (err) {
    next(err);
  }
});

export default router;
