import { Router } from 'express';
import express from 'express';
import crypto from 'crypto';
import { auth, requireRole } from '../middleware/auth.js';
import { notifyAll } from '../utils/notificationHub.js';
import { Employee } from '../models/Employee.js';
import { FingerprintDevice } from '../models/FingerprintDevice.js';
import { AttendanceLog } from '../models/AttendanceLog.js';
import { LeaveRequest } from '../models/LeaveRequest.js';
import { AdvancePenalty } from '../models/AdvancePenalty.js';
import { PayrollRecord } from '../models/PayrollRecord.js';
import {
  computeAttendanceMetrics,
  formatLocalDate,
  ingestBiometricPunches,
  parseBiometricExcelBuffer,
  parseBiometricText,
} from '../utils/biometricParser.js';

const router = Router();
const HR_ROLES = ['FACTORY_GM', 'ADMIN', 'HR_MANAGER'];

// ============================================================
// 1. PUBLIC BIOMETRIC PUSH ENDPOINTS (Authenticated by Device Token / SN)
// ============================================================

// POST /api/hr/biometric/push — استقبال بصمات من الـ Local Bridge أو جهاز البصمة
router.post('/biometric/push', async (req, res, next) => {
  try {
    const token =
      req.headers['x-device-token'] ||
      req.query.token ||
      req.body?.device_token;

    if (!token) {
      return res.status(401).json({ error: 'Device API token is required' });
    }

    const device = await FingerprintDevice.findOne({ api_token: String(token).trim(), is_active: true });
    if (!device) {
      return res.status(403).json({ error: 'Invalid or inactive fingerprint device token' });
    }

    let punches = [];
    if (Array.isArray(req.body?.punches)) {
      punches = req.body.punches.map((p) => ({
        pin: String(p.pin || p.user_id || p.biometric_user_id || '').trim(),
        timestamp: new Date(p.timestamp || p.time),
        punch_type: p.punch_type || 'AUTO',
        verify_mode: p.verify_mode || 'FP',
      }));
    } else if (typeof req.body?.raw_text === 'string') {
      punches = parseBiometricText(req.body.raw_text);
    }

    const summary = await ingestBiometricPunches(punches, {
      source: 'DEVICE_PUSH',
      device,
    });

    device.last_sync_at = new Date();
    device.last_sync_count = summary.total_punches;
    await device.save();

    if (summary.days_updated > 0) {
      await notifyAll({
        user: { full_name: device.name, role: 'HR_MANAGER' },
        category: 'HR',
        action: 'SYNC',
        title: `مزامنة بصمات من جهاز: ${device.name}`,
        message: `تم استلام ${summary.total_punches} بصمة (${summary.days_updated} سجل يومي)`,
        target_path: '/hr',
        allowed_roles: ['FACTORY_GM', 'HR_MANAGER'],
      });
    }

    res.json({ ok: true, device: device.name, ...summary });
  } catch (err) {
    next(err);
  }
});

// ZKTeco ADMS / iClock handshake & push endpoint
router.all('/biometric/iclock/cdata', express.text({ type: '*/*', limit: '5mb' }), async (req, res, next) => {
  try {
    const sn = req.query.SN || req.query.sn || '';
    if (req.method === 'GET') {
      return res.status(200).send('GET OPTION FROM: ' + sn + '\nStamp=9999\nOpStamp=9999\nRealtime=1\n');
    }

    const device = sn
      ? await FingerprintDevice.findOne({ device_serial: String(sn).trim(), is_active: true })
      : null;

    const table = String(req.query.table || '').toUpperCase();
    if (table === 'ATTLOG' && typeof req.body === 'string') {
      const punches = parseBiometricText(req.body);
      const summary = await ingestBiometricPunches(punches, {
        source: 'DEVICE_PUSH',
        device,
      });
      if (device) {
        device.last_sync_at = new Date();
        device.last_sync_count = summary.total_punches;
        await device.save();
      }
      return res.status(200).send(`OK: ${summary.total_punches}`);
    }
    return res.status(200).send('OK');
  } catch (err) {
    next(err);
  }
});

// ============================================================
// PROTECTED HR ROUTES
// ============================================================
router.use(auth);
router.use(requireRole(...HR_ROLES));

// GET /api/hr/overview — ملخص الموارد البشرية اليومي والشهري
router.get('/overview', async (req, res, next) => {
  try {
    const today = req.query.date || formatLocalDate(new Date());
    const month = today.slice(0, 7);

    const [
      totalActive,
      onLeaveCount,
      todayLogs,
      pendingLeaves,
      devices,
      unmatchedCount,
      payrollSumAgg,
    ] = await Promise.all([
      Employee.countDocuments({ employment_status: 'ACTIVE' }),
      Employee.countDocuments({ employment_status: 'ON_LEAVE' }),
      AttendanceLog.find({ date: today }).populate('employee_id', 'full_name employee_code department').lean(),
      LeaveRequest.countDocuments({ status: 'PENDING' }),
      FingerprintDevice.find().sort({ created_at: -1 }).lean(),
      AttendanceLog.countDocuments({ date: today, employee_id: null }),
      PayrollRecord.aggregate([
        { $match: { month } },
        { $group: { _id: null, total_net: { $sum: '$net_salary' }, count: { $sum: 1 } } },
      ]),
    ]);

    const presentCount = todayLogs.filter((l) => l.status === 'PRESENT' || l.status === 'LATE' || l.status === 'HALF_DAY').length;
    const lateCount = todayLogs.filter((l) => l.status === 'LATE').length;
    const leaveToday = todayLogs.filter((l) => l.status === 'LEAVE').length;
    const absentEstimated = Math.max(0, totalActive - presentCount - leaveToday);

    const byDept = await Employee.aggregate([
      { $match: { employment_status: { $ne: 'TERMINATED' } } },
      { $group: { _id: '$department', count: { $sum: 1 }, salaries: { $sum: '$base_salary' } } },
      { $sort: { count: -1 } },
    ]);

    res.json({
      date: today,
      month,
      kpis: {
        total_active: totalActive,
        on_leave: onLeaveCount,
        present_today: presentCount,
        late_today: lateCount,
        absent_today: absentEstimated,
        pending_leaves: pendingLeaves,
        devices_count: devices.length,
        active_devices: devices.filter((d) => d.is_active).length,
        unmatched_today: unmatchedCount,
        month_payroll_total: payrollSumAgg[0]?.total_net || 0,
      },
      by_department: byDept,
    });
  } catch (err) {
    next(err);
  }
});

// ============================================================
// 2. EMPLOYEES CRUD
// ============================================================
router.get('/employees', async (req, res, next) => {
  try {
    const { search, department, status } = req.query;
    const filter = {};
    if (department) filter.department = department;
    if (status) filter.employment_status = status;
    if (search && search.trim()) {
      const rx = new RegExp(search.trim(), 'i');
      filter.$or = [
        { full_name: rx },
        { employee_code: rx },
        { biometric_user_id: rx },
        { phone: rx },
        { national_id: rx },
        { job_title: rx },
      ];
    }
    const items = await Employee.find(filter).sort({ created_at: -1 });
    res.json(items);
  } catch (err) {
    next(err);
  }
});

router.post('/employees', async (req, res, next) => {
  try {
    const payload = { ...req.body };
    if (!payload.employee_code) {
      const count = await Employee.countDocuments();
      payload.employee_code = `EMP-${101 + count}`;
    }
    const created = await Employee.create(payload);

    await notifyAll({
      user: req.user,
      category: 'HR',
      action: 'CREATE',
      title: `إضافة موظف جديد: ${created.full_name}`,
      message: `كود ${created.employee_code} • قسم ${created.department}${created.biometric_user_id ? ` • بصمة #${created.biometric_user_id}` : ''}`,
      target_path: '/hr',
      allowed_roles: ['FACTORY_GM', 'HR_MANAGER'],
    });
    res.status(201).json(created);
  } catch (err) {
    if (err.code === 11000) {
      return res.status(409).json({ error: 'كود الموظف أو رقم البصمة مستخدم بالفعل لموظف آخر' });
    }
    next(err);
  }
});

router.put('/employees/:id', async (req, res, next) => {
  try {
    const updated = await Employee.findByIdAndUpdate(req.params.id, req.body, {
      new: true,
      runValidators: true,
    });
    if (!updated) return res.status(404).json({ error: 'الموظف غير موجود' });

    await notifyAll({
      user: req.user,
      category: 'HR',
      action: 'UPDATE',
      title: `تحديث بيانات الموظف: ${updated.full_name}`,
      message: `قسم ${updated.department}`,
      target_path: '/hr',
      allowed_roles: ['FACTORY_GM', 'HR_MANAGER'],
    });
    res.json(updated);
  } catch (err) {
    if (err.code === 11000) {
      return res.status(409).json({ error: 'كود الموظف أو رقم البصمة مستخدم بالفعل' });
    }
    next(err);
  }
});

router.delete('/employees/:id', async (req, res, next) => {
  try {
    const deleted = await Employee.findByIdAndDelete(req.params.id);
    if (!deleted) return res.status(404).json({ error: 'الموظف غير موجود' });
    await Promise.all([
      AttendanceLog.deleteMany({ employee_id: deleted._id }),
      LeaveRequest.deleteMany({ employee_id: deleted._id }),
      AdvancePenalty.deleteMany({ employee_id: deleted._id }),
      PayrollRecord.deleteMany({ employee_id: deleted._id }),
    ]);
    await notifyAll({
      user: req.user,
      category: 'HR',
      action: 'DELETE',
      title: `حذف ملف موظف: ${deleted.full_name}`,
      message: `كود ${deleted.employee_code}`,
      target_path: '/hr',
      allowed_roles: ['FACTORY_GM', 'HR_MANAGER'],
    });
    res.json({ ok: true });
  } catch (err) {
    next(err);
  }
});

// ============================================================
// 3. FINGERPRINT DEVICES & BIOMETRIC FILE/TEST IMPORT
// ============================================================
router.get('/devices', async (_req, res, next) => {
  try {
    const devices = await FingerprintDevice.find().sort({ created_at: -1 });
    res.json(devices);
  } catch (err) {
    next(err);
  }
});

router.post('/devices', async (req, res, next) => {
  try {
    const created = await FingerprintDevice.create(req.body);
    await notifyAll({
      user: req.user,
      category: 'HR',
      action: 'CREATE',
      title: `إضافة جهاز بصمة: ${created.name}`,
      message: `IP: ${created.ip_address} • ${created.brand}`,
      target_path: '/hr',
      allowed_roles: ['FACTORY_GM', 'HR_MANAGER'],
    });
    res.status(201).json(created);
  } catch (err) {
    next(err);
  }
});

router.put('/devices/:id', async (req, res, next) => {
  try {
    const updated = await FingerprintDevice.findByIdAndUpdate(req.params.id, req.body, {
      new: true,
      runValidators: true,
    });
    if (!updated) return res.status(404).json({ error: 'الجهاز غير موجود' });
    res.json(updated);
  } catch (err) {
    next(err);
  }
});

router.post('/devices/:id/regenerate-token', async (req, res, next) => {
  try {
    const updated = await FingerprintDevice.findByIdAndUpdate(
      req.params.id,
      { api_token: crypto.randomBytes(20).toString('hex') },
      { new: true }
    );
    if (!updated) return res.status(404).json({ error: 'الجهاز غير موجود' });
    res.json(updated);
  } catch (err) {
    next(err);
  }
});

router.delete('/devices/:id', async (req, res, next) => {
  try {
    await FingerprintDevice.findByIdAndDelete(req.params.id);
    res.json({ ok: true });
  } catch (err) {
    next(err);
  }
});

// POST /api/hr/biometric/import-file — رفع ملف بصمة (.dat, .txt, .csv, .xlsx)
router.post('/biometric/import-file', async (req, res, next) => {
  try {
    const { device_id, file_name = '', raw_text, base64_data } = req.body;
    const device = device_id ? await FingerprintDevice.findById(device_id) : null;

    let punches = [];
    if (base64_data) {
      const buf = Buffer.from(base64_data, 'base64');
      if (/\.(xlsx|xls)$/i.test(file_name)) {
        punches = parseBiometricExcelBuffer(buf);
      } else {
        punches = parseBiometricText(buf.toString('utf8'));
      }
    } else if (raw_text) {
      punches = parseBiometricText(raw_text);
    }

    if (punches.length === 0) {
      return res.status(400).json({ error: 'لم يتم العثور على حركات بصمة صالحة داخل الملف' });
    }

    const summary = await ingestBiometricPunches(punches, {
      source: 'DEVICE_FILE',
      device,
    });

    if (device) {
      device.last_sync_at = new Date();
      device.last_sync_count = summary.total_punches;
      await device.save();
    }

    await notifyAll({
      user: req.user,
      category: 'HR',
      action: 'IMPORT',
      title: `استيراد سجل جهاز البصمة (${summary.total_punches} حركة)`,
      message: `تم تحديث ${summary.days_updated} سجل حضور يومي`,
      target_path: '/hr',
      allowed_roles: ['FACTORY_GM', 'HR_MANAGER'],
    });

    res.json({ ok: true, ...summary });
  } catch (err) {
    next(err);
  }
});

// POST /api/hr/biometric/test-push — محاكاة بصمة فورية للتجربة أو الإدخال السريع بالـ PIN
router.post('/biometric/test-push', async (req, res, next) => {
  try {
    const { pin, timestamp, punch_type = 'AUTO', device_id } = req.body;
    if (!pin) return res.status(400).json({ error: 'رقم البصمة (PIN) مطلوب' });

    const device = device_id ? await FingerprintDevice.findById(device_id) : null;
    const summary = await ingestBiometricPunches(
      [{ pin: String(pin).trim(), timestamp: timestamp ? new Date(timestamp) : new Date(), punch_type, verify_mode: 'FP' }],
      { source: 'DEVICE_PUSH', device }
    );
    if (device) {
      device.last_sync_at = new Date();
      device.last_sync_count = (device.last_sync_count || 0) + 1;
      await device.save();
    }
    res.json({ ok: true, ...summary });
  } catch (err) {
    next(err);
  }
});

// ============================================================
// 4. ATTENDANCE LOGS
// ============================================================
router.get('/attendance', async (req, res, next) => {
  try {
    const { date, month, employee_id, department, status, unmatched_only } = req.query;
    const filter = {};
    if (date) filter.date = date;
    else if (month) filter.date = new RegExp(`^${month}`);
    if (employee_id) filter.employee_id = employee_id;
    if (department) filter.department_snapshot = department;
    if (status) filter.status = status;
    if (unmatched_only === 'true') filter.employee_id = null;

    const logs = await AttendanceLog.find(filter)
      .populate('employee_id', 'full_name employee_code department biometric_user_id shift_type shift_start shift_end')
      .populate('device_id', 'name location')
      .sort({ date: -1, check_in: -1 })
      .limit(500);
    res.json(logs);
  } catch (err) {
    next(err);
  }
});

router.post('/attendance/manual', async (req, res, next) => {
  try {
    const { employee_id, date, check_in_time, check_out_time, status, notes } = req.body;
    if (!employee_id || !date) {
      return res.status(400).json({ error: 'الموظف والتاريخ مطلوبان' });
    }
    const emp = await Employee.findById(employee_id);
    if (!emp) return res.status(404).json({ error: 'الموظف غير موجود' });

    const checkIn = check_in_time ? new Date(`${date}T${check_in_time}`) : null;
    const checkOut = check_out_time ? new Date(`${date}T${check_out_time}`) : null;
    if (checkIn && checkOut && checkOut < checkIn) {
      checkOut.setDate(checkOut.getDate() + 1); // وردية ليلية
    }

    const metrics = checkIn
      ? computeAttendanceMetrics(checkIn, checkOut, emp)
      : { work_hours: 0, late_minutes: 0, early_leave_minutes: 0, overtime_hours: 0, status: status || 'ABSENT' };

    const log = await AttendanceLog.findOneAndUpdate(
      { date, employee_id: emp._id },
      {
        $set: {
          date,
          employee_id: emp._id,
          biometric_user_id: emp.biometric_user_id || emp.employee_code,
          employee_name_snapshot: emp.full_name,
          department_snapshot: emp.department,
          check_in: checkIn,
          check_out: checkOut,
          work_hours: metrics.work_hours,
          late_minutes: metrics.late_minutes,
          early_leave_minutes: metrics.early_leave_minutes,
          overtime_hours: metrics.overtime_hours,
          status: status || metrics.status,
          source: 'MANUAL',
          notes: notes || '',
        },
      },
      { upsert: true, new: true }
    );

    res.json(log);
  } catch (err) {
    next(err);
  }
});

// ربط رقم بصمة غير معروف بموظف وتحديث سجلاته السابقة
router.post('/attendance/link-pin', async (req, res, next) => {
  try {
    const { biometric_user_id, employee_id } = req.body;
    if (!biometric_user_id || !employee_id) {
      return res.status(400).json({ error: 'رقم البصمة والموظف مطلوبان' });
    }
    const emp = await Employee.findByIdAndUpdate(
      employee_id,
      { biometric_user_id: String(biometric_user_id).trim() },
      { new: true }
    );
    if (!emp) return res.status(404).json({ error: 'الموظف غير موجود' });

    const unmatchedLogs = await AttendanceLog.find({
      biometric_user_id: String(biometric_user_id).trim(),
      employee_id: null,
    });
    for (const l of unmatchedLogs) {
      const metrics = computeAttendanceMetrics(l.check_in, l.check_out, emp);
      l.employee_id = emp._id;
      l.employee_name_snapshot = emp.full_name;
      l.department_snapshot = emp.department;
      l.work_hours = metrics.work_hours;
      l.late_minutes = metrics.late_minutes;
      l.early_leave_minutes = metrics.early_leave_minutes;
      l.overtime_hours = metrics.overtime_hours;
      l.status = metrics.status;
      await l.save();
    }

    res.json({ ok: true, linked_logs: unmatchedLogs.length, employee: emp });
  } catch (err) {
    if (err.code === 11000) {
      return res.status(409).json({ error: 'رقم البصمة مربوط بالفعل بموظف آخر' });
    }
    next(err);
  }
});

router.delete('/attendance/:id', async (req, res, next) => {
  try {
    await AttendanceLog.findByIdAndDelete(req.params.id);
    res.json({ ok: true });
  } catch (err) {
    next(err);
  }
});

// ============================================================
// 5. LEAVES & PERMISSIONS
// ============================================================
router.get('/leaves', async (req, res, next) => {
  try {
    const { status } = req.query;
    const filter = status ? { status } : {};
    const items = await LeaveRequest.find(filter)
      .populate('employee_id', 'full_name employee_code department annual_leave_balance')
      .sort({ created_at: -1 });
    res.json(items);
  } catch (err) {
    next(err);
  }
});

router.post('/leaves', async (req, res, next) => {
  try {
    const created = await LeaveRequest.create(req.body);
    const emp = await Employee.findById(created.employee_id).lean();
    await notifyAll({
      user: req.user,
      category: 'HR',
      action: 'CREATE',
      title: `طلب إجازة/إذن: ${emp?.full_name || ''}`,
      message: `${created.start_date} إلى ${created.end_date} (${created.days_count} يوم)`,
      target_path: '/hr',
      allowed_roles: ['FACTORY_GM', 'HR_MANAGER'],
    });
    res.status(201).json(created);
  } catch (err) {
    next(err);
  }
});

router.patch('/leaves/:id/status', async (req, res, next) => {
  try {
    const { status, notes } = req.body;
    const leave = await LeaveRequest.findById(req.params.id);
    if (!leave) return res.status(404).json({ error: 'طلب الإجازة غير موجود' });

    const prevStatus = leave.status;
    leave.status = status;
    if (notes !== undefined) leave.notes = notes;
    leave.approved_by_name = req.user.full_name || req.user.username;
    leave.approved_at = new Date();
    await leave.save();

    const emp = await Employee.findById(leave.employee_id);
    if (emp && status === 'APPROVED' && prevStatus !== 'APPROVED') {
      if (leave.leave_type === 'ANNUAL' && leave.days_count > 0) {
        emp.annual_leave_balance = Math.max(0, (emp.annual_leave_balance || 0) - leave.days_count);
        await emp.save();
      }
      // تسجيل أيام الإجازة في الحضور إذا لم تكن إذن ساعات
      if (leave.leave_type !== 'PERMISSION') {
        const start = new Date(`${leave.start_date}T00:00:00`);
        const end = new Date(`${leave.end_date}T00:00:00`);
        for (let d = new Date(start); d <= end; d.setDate(d.getDate() + 1)) {
          const dStr = formatLocalDate(d);
          await AttendanceLog.findOneAndUpdate(
            { date: dStr, employee_id: emp._id },
            {
              $setOnInsert: {
                date: dStr,
                employee_id: emp._id,
                biometric_user_id: emp.biometric_user_id || emp.employee_code,
                employee_name_snapshot: emp.full_name,
                department_snapshot: emp.department,
                status: 'LEAVE',
                source: 'LEAVE_AUTO',
                notes: leave.reason || 'إجازة معتمدة',
              },
            },
            { upsert: true }
          );
        }
      }
    }

    await notifyAll({
      user: req.user,
      category: 'HR',
      action: 'STATUS',
      title: `${status === 'APPROVED' ? 'اعتماد' : 'رفض'} إجازة: ${emp?.full_name || ''}`,
      message: `${leave.start_date} (${leave.days_count} يوم)`,
      target_path: '/hr',
      allowed_roles: ['FACTORY_GM', 'HR_MANAGER'],
    });
    res.json(leave);
  } catch (err) {
    next(err);
  }
});

router.delete('/leaves/:id', async (req, res, next) => {
  try {
    await LeaveRequest.findByIdAndDelete(req.params.id);
    res.json({ ok: true });
  } catch (err) {
    next(err);
  }
});

// ============================================================
// 6. ADVANCES / BONUSES / DEDUCTIONS
// ============================================================
router.get('/financials', async (req, res, next) => {
  try {
    const { month, employee_id } = req.query;
    const filter = {};
    if (month) filter.month = month;
    if (employee_id) filter.employee_id = employee_id;
    const items = await AdvancePenalty.find(filter)
      .populate('employee_id', 'full_name employee_code department')
      .sort({ created_at: -1 });
    res.json(items);
  } catch (err) {
    next(err);
  }
});

router.post('/financials', async (req, res, next) => {
  try {
    const payload = {
      ...req.body,
      month: req.body.month || String(req.body.date || formatLocalDate(new Date())).slice(0, 7),
      created_by_name: req.user.full_name || req.user.username,
    };
    const created = await AdvancePenalty.create(payload);
    const emp = await Employee.findById(created.employee_id).lean();
    const typeLabel = created.type === 'ADVANCE' ? 'سلفة' : created.type === 'BONUS' ? 'مكافأة' : 'خصم/جزاء';
    await notifyAll({
      user: req.user,
      category: 'HR',
      action: 'CREATE',
      title: `تسجيل ${typeLabel} للموظف: ${emp?.full_name || ''}`,
      message: `المبلغ: ${created.amount} ج • ${created.reason || ''}`,
      target_path: '/hr',
      allowed_roles: ['FACTORY_GM', 'HR_MANAGER'],
    });
    res.status(201).json(created);
  } catch (err) {
    next(err);
  }
});

router.delete('/financials/:id', async (req, res, next) => {
  try {
    await AdvancePenalty.findByIdAndDelete(req.params.id);
    res.json({ ok: true });
  } catch (err) {
    next(err);
  }
});

// ============================================================
// 7. MONTHLY PAYROLL GENERATION & MANAGEMENT
// ============================================================
router.get('/payroll', async (req, res, next) => {
  try {
    const month = req.query.month || formatLocalDate(new Date()).slice(0, 7);
    const records = await PayrollRecord.find({ month }).sort({ department: 1, full_name: 1 });
    res.json(records);
  } catch (err) {
    next(err);
  }
});

router.post('/payroll/generate', async (req, res, next) => {
  try {
    const month = req.body.month || formatLocalDate(new Date()).slice(0, 7);
    const workingDaysInMonth = Number(req.body.working_days) || 26;

    const [employees, logs, financials] = await Promise.all([
      Employee.find({ employment_status: { $in: ['ACTIVE', 'ON_LEAVE'] } }).lean(),
      AttendanceLog.find({ date: new RegExp(`^${month}`), employee_id: { $ne: null } }).lean(),
      AdvancePenalty.find({ month }).lean(),
    ]);

    const results = [];
    for (const emp of employees) {
      const empId = emp._id.toString();
      const empLogs = logs.filter((l) => String(l.employee_id) === empId);
      const empFin = financials.filter((f) => String(f.employee_id) === empId);

      const present_days = empLogs.filter((l) => ['PRESENT', 'LATE', 'HALF_DAY'].includes(l.status)).length;
      const leave_days = empLogs.filter((l) => l.status === 'LEAVE').length;
      const explicit_absent = empLogs.filter((l) => l.status === 'ABSENT').length;
      const late_minutes = empLogs.reduce((s, l) => s + (l.late_minutes || 0), 0);
      const overtime_hours = Number(empLogs.reduce((s, l) => s + (l.overtime_hours || 0), 0).toFixed(2));

      const base = Number(emp.base_salary || 0);
      const allowances =
        Number(emp.housing_allowance || 0) +
        Number(emp.transport_allowance || 0) +
        Number(emp.meal_allowance || 0);

      const dayRate = base / Math.max(1, workingDaysInMonth);
      const minuteRate = dayRate / (8 * 60);
      const otRate = Number(emp.overtime_hour_rate || 0) > 0 ? Number(emp.overtime_hour_rate) : (dayRate / 8) * 1.5;

      const overtime_pay = Math.round(overtime_hours * otRate);
      const late_deduction = Math.round(late_minutes * minuteRate);
      const absence_deduction = Math.round(explicit_absent * dayRate);

      const bonuses = empFin.filter((f) => f.type === 'BONUS').reduce((s, f) => s + f.amount, 0);
      const advances_deduction = empFin.filter((f) => f.type === 'ADVANCE').reduce((s, f) => s + f.amount, 0);
      const penalties_deduction = empFin.filter((f) => f.type === 'DEDUCTION').reduce((s, f) => s + f.amount, 0);

      const net_salary = Math.max(
        0,
        Math.round(
          base +
            allowances +
            overtime_pay +
            bonuses -
            late_deduction -
            absence_deduction -
            advances_deduction -
            penalties_deduction
        )
      );

      const doc = await PayrollRecord.findOneAndUpdate(
        { month, employee_id: emp._id },
        {
          $set: {
            month,
            employee_id: emp._id,
            employee_code: emp.employee_code,
            full_name: emp.full_name,
            department: emp.department,
            base_salary: base,
            allowances,
            present_days,
            absent_days: explicit_absent,
            leave_days,
            late_minutes,
            overtime_hours,
            overtime_pay,
            bonuses,
            late_deduction,
            absence_deduction,
            advances_deduction,
            penalties_deduction,
            net_salary,
          },
        },
        { upsert: true, new: true }
      );
      results.push(doc);
    }

    await notifyAll({
      user: req.user,
      category: 'HR',
      action: 'CREATE',
      title: `تجهيز مسير رواتب شهر ${month}`,
      message: `${results.length} موظف`,
      target_path: '/hr',
      allowed_roles: ['FACTORY_GM', 'HR_MANAGER'],
    });

    res.json(results);
  } catch (err) {
    next(err);
  }
});

router.patch('/payroll/:id', async (req, res, next) => {
  try {
    const rec = await PayrollRecord.findById(req.params.id);
    if (!rec) return res.status(404).json({ error: 'السجل غير موجود' });

    const { status, bonuses, penalties_deduction, notes } = req.body;
    if (bonuses !== undefined) rec.bonuses = Number(bonuses) || 0;
    if (penalties_deduction !== undefined) rec.penalties_deduction = Number(penalties_deduction) || 0;
    if (notes !== undefined) rec.notes = notes;
    if (status) {
      rec.status = status;
      if (status === 'PAID' && !rec.paid_at) rec.paid_at = new Date();
    }

    rec.net_salary = Math.max(
      0,
      Math.round(
        rec.base_salary +
          rec.allowances +
          rec.overtime_pay +
          rec.bonuses -
          rec.late_deduction -
          rec.absence_deduction -
          rec.advances_deduction -
          rec.penalties_deduction
      )
    );
    await rec.save();
    res.json(rec);
  } catch (err) {
    next(err);
  }
});

router.delete('/payroll/:id', async (req, res, next) => {
  try {
    await PayrollRecord.findByIdAndDelete(req.params.id);
    res.json({ ok: true });
  } catch (err) {
    next(err);
  }
});

export default router;
