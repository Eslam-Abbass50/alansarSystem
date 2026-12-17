import { Router } from 'express';
import { Customer } from '../models/Customer.js';
import { CustomerLedger } from '../models/CustomerLedger.js';
import { auth } from '../middleware/auth.js';
import { notifyAll } from '../utils/notificationHub.js';

const router = Router();
router.use(auth);

// GET /api/customers
router.get('/', async (req, res, next) => {
  try {
    const { search } = req.query;
    const filter = search
      ? {
          $or: [
            { trade_name: new RegExp(search, 'i') },
            { legal_invoice_name: new RegExp(search, 'i') },
            { reference_code: new RegExp(search, 'i') },
            { technical_notes: new RegExp(search, 'i') },
          ],
        }
      : {};
    const customers = await Customer.find(filter).sort({ trade_name: 1 }).limit(1000);
    res.json(customers);
  } catch (err) {
    next(err);
  }
});

// ===== سجلات طلبيات وسحب العملاء (Sheet1 & Sheet2) =====
router.get('/ledgers/list', async (req, res, next) => {
  try {
    const ledgers = await CustomerLedger.find().sort({ updated_at: -1 });
    res.json(ledgers);
  } catch (err) {
    next(err);
  }
});

router.post('/ledgers', async (req, res, next) => {
  try {
    const ledger = await CustomerLedger.create(req.body);
    await notifyAll({
      user: req.user,
      category: 'CUSTOMER',
      action: 'CREATE',
      title: `إنشاء سجل طلبيات عميل: ${ledger.customer_name}`,
      message: ledger.branch_location || '',
      target_path: '/customers',
      allowed_roles: ['FACTORY_GM', 'QUALITY_MANAGER', 'WAREHOUSE_MANAGER'],
    });
    res.status(201).json(ledger);
  } catch (err) {
    next(err);
  }
});

router.post('/ledgers/:id/entries', async (req, res, next) => {
  try {
    const ledger = await CustomerLedger.findById(req.params.id);
    if (!ledger) return res.status(404).json({ error: 'Ledger not found' });
    const nextSeq = ledger.entries.length > 0 ? Math.max(...ledger.entries.map((e) => e.seq || 0)) + 1 : 1;
    ledger.entries.push({ seq: nextSeq, ...req.body });
    await ledger.save();
    await notifyAll({
      user: req.user,
      category: 'CUSTOMER',
      action: 'UPDATE',
      title: `تسجيل سحب عميل (${ledger.customer_name})`,
      message: `${req.body.withdrawn_qty_kg || 0} كجم`,
      target_path: '/customers',
      allowed_roles: ['FACTORY_GM', 'QUALITY_MANAGER', 'WAREHOUSE_MANAGER'],
    });
    res.status(201).json(ledger);
  } catch (err) {
    next(err);
  }
});

router.delete('/ledgers/:id/entries/:entryId', async (req, res, next) => {
  try {
    const ledger = await CustomerLedger.findById(req.params.id);
    if (!ledger) return res.status(404).json({ error: 'Ledger not found' });
    ledger.entries = ledger.entries.filter((e) => e._id.toString() !== req.params.entryId);
    await ledger.save();
    res.json(ledger);
  } catch (err) {
    next(err);
  }
});

router.delete('/ledgers/:id', async (req, res, next) => {
  try {
    await CustomerLedger.findByIdAndDelete(req.params.id);
    res.json({ ok: true });
  } catch (err) {
    next(err);
  }
});

// GET /api/customers/:id
router.get('/:id', async (req, res, next) => {
  try {
    const c = await Customer.findById(req.params.id);
    if (!c) return res.status(404).json({ error: 'Customer not found' });
    res.json(c);
  } catch (err) {
    next(err);
  }
});

// POST /api/customers
router.post('/', async (req, res, next) => {
  try {
    const c = await Customer.create(req.body);
    await notifyAll({
      user: req.user,
      category: 'CUSTOMER',
      action: 'CREATE',
      title: `إضافة عميل معتمد: ${c.trade_name}`,
      message: c.technical_notes || c.address || '',
      target_path: '/customers',
      allowed_roles: ['FACTORY_GM', 'QUALITY_MANAGER', 'WAREHOUSE_MANAGER'],
    });
    res.status(201).json(c);
  } catch (err) {
    next(err);
  }
});

// PUT /api/customers/:id
router.put('/:id', async (req, res, next) => {
  try {
    const c = await Customer.findByIdAndUpdate(req.params.id, req.body, { new: true, runValidators: true });
    if (!c) return res.status(404).json({ error: 'Customer not found' });
    res.json(c);
  } catch (err) {
    next(err);
  }
});

// DELETE /api/customers/:id
router.delete('/:id', async (req, res, next) => {
  try {
    const c = await Customer.findByIdAndDelete(req.params.id);
    if (!c) return res.status(404).json({ error: 'Customer not found' });
    res.json({ ok: true });
  } catch (err) {
    next(err);
  }
});

export default router;
