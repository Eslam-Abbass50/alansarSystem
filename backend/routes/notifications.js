import { Router } from 'express';
import jwt from 'jsonwebtoken';
import { Notification } from '../models/Notification.js';
import { auth } from '../middleware/auth.js';
import {
  addSseClient,
  removeSseClient,
  canRoleOpenNotification,
} from '../utils/notificationHub.js';

const router = Router();

// GET /api/notifications/stream?token=... — بث لحظي عبر Server-Sent Events
router.get('/stream', (req, res) => {
  const token = req.query.token || (req.headers.authorization || '').replace(/^Bearer\s+/i, '');
  if (!token) return res.status(401).json({ error: 'No token provided' });

  let decoded;
  try {
    decoded = jwt.verify(token, process.env.JWT_SECRET);
  } catch {
    return res.status(401).json({ error: 'Invalid or expired token' });
  }

  res.status(200);
  res.set({
    'Content-Type': 'text/event-stream',
    'Cache-Control': 'no-cache, no-transform',
    Connection: 'keep-alive',
    'X-Accel-Buffering': 'no',
  });
  res.flushHeaders?.();
  res.write(`event: connected\ndata: ${JSON.stringify({ ok: true })}\n\n`);

  const client = {
    userId: decoded.id,
    role: decoded.role,
    res,
  };
  addSseClient(client);

  const heartbeat = setInterval(() => {
    try {
      res.write(': ping\n\n');
    } catch {
      clearInterval(heartbeat);
    }
  }, 25000);

  req.on('close', () => {
    clearInterval(heartbeat);
    removeSseClient(client);
  });
});

router.use(auth);

// GET /api/notifications — جلب آخر الإشعارات مع حساب حالة القراءة والصلاحية للفتح
router.get('/', async (req, res, next) => {
  try {
    const limit = Math.min(Number(req.query.limit) || 50, 120);
    const docs = await Notification.find()
      .sort({ created_at: -1 })
      .limit(limit)
      .lean();

    const userIdStr = String(req.user.id);
    const items = docs.map((d) => {
      const readBy = (d.read_by || []).map((id) => String(id));
      const is_read = readBy.includes(userIdStr);
      const can_open = canRoleOpenNotification(req.user.role, d.allowed_roles);
      return {
        id: d._id.toString(),
        actor_id: d.actor_id ? String(d.actor_id) : null,
        actor_name: d.actor_name,
        actor_role: d.actor_role,
        actor_role_label: d.actor_role_label,
        category: d.category,
        action: d.action,
        title: d.title,
        message: d.message,
        target_path: can_open ? d.target_path : null, // لا نكشف أو نسمح بفتح الرابط لغير المصرح له
        allowed_roles: d.allowed_roles,
        can_open,
        is_read,
        created_at: d.created_at,
      };
    });

    const unread_count = items.filter((i) => !i.is_read).length;
    res.json({ items, unread_count });
  } catch (err) {
    next(err);
  }
});

// PATCH /api/notifications/read-all
router.patch('/read-all', async (req, res, next) => {
  try {
    await Notification.updateMany(
      { read_by: { $ne: req.user.id } },
      { $addToSet: { read_by: req.user.id } }
    );
    res.json({ ok: true });
  } catch (err) {
    next(err);
  }
});

// PATCH /api/notifications/:id/read
router.patch('/:id/read', async (req, res, next) => {
  try {
    await Notification.findByIdAndUpdate(req.params.id, {
      $addToSet: { read_by: req.user.id },
    });
    res.json({ ok: true });
  } catch (err) {
    next(err);
  }
});

export default router;
