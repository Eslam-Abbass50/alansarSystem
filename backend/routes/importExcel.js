import { Router } from 'express';
import express from 'express';
import XLSX from 'xlsx';
import fs from 'fs';
import { auth, requireRole } from '../middleware/auth.js';
import { notifyAll } from '../utils/notificationHub.js';
import { ArchiveOrder } from '../models/ArchiveOrder.js';
import { Order } from '../models/Order.js';
import { FilmSpec } from '../models/FilmSpec.js';
import { PrintLamSpec } from '../models/PrintLamSpec.js';
import { FinishingSpec } from '../models/FinishingSpec.js';
import { Customer } from '../models/Customer.js';
import {
  detectSheetKind,
  extractStackArchiveRows,
  extractCenterRows,
  extractVerifiedCustomers,
} from '../utils/excelWorkbookParser.js';

const router = Router();
router.use(auth);
router.use(requireRole('FACTORY_GM', 'ADMIN'));

function summarizeWorkbook(wb) {
  return wb.SheetNames.map((name) => {
    const ws = wb.Sheets[name];
    const ref = ws['!ref'];
    const range = ref ? XLSX.utils.decode_range(ref) : { e: { r: 0 } };
    const { kind, year } = detectSheetKind(name);
    return {
      name,
      kind,
      year,
      estimated_rows: ref ? Math.max(0, range.e.r - 1) : 0,
    };
  }).filter((s) => s.kind !== 'OTHER' || s.estimated_rows > 2);
}

// POST /api/import/preview-upload — معاينة ملف إكسل مرفوع (binary)
router.post(
  '/preview-upload',
  express.raw({ type: 'application/octet-stream', limit: '40mb' }),
  async (req, res, next) => {
    try {
      if (!req.body || !req.body.length) {
        return res.status(400).json({ error: 'الملف فارغ' });
      }
      const wb = XLSX.read(req.body, { type: 'buffer', cellDates: true });
      res.json({ sheets: summarizeWorkbook(wb) });
    } catch (err) {
      next(err);
    }
  }
);

// POST /api/import/preview-local — معاينة ملف إكسل محلي على السيرفر
router.post('/preview-local', async (req, res, next) => {
  try {
    const { filePath } = req.body;
    if (!filePath || !fs.existsSync(filePath)) {
      return res.status(404).json({ error: 'الملف غير موجود على المسار المحدد' });
    }
    const wb = XLSX.readFile(filePath, { cellDates: true });
    res.json({ filePath, sheets: summarizeWorkbook(wb) });
  } catch (err) {
    next(err);
  }
});

async function runImportOnWorkbook(wb, selectedSheets, sourceName, userId) {
  const results = [];
  for (const sheetName of selectedSheets) {
    const ws = wb.Sheets[sheetName];
    if (!ws) continue;
    const { kind, year } = detectSheetKind(sheetName);

    if (kind === 'STACK_ARCHIVE' && year) {
      const docs = extractStackArchiveRows(ws, year, sourceName);
      let upserted = 0;
      if (docs.length > 0) {
        const ops = docs.map((d) => ({
          updateOne: {
            filter: { fiscal_year: d.fiscal_year, order_number: d.order_number },
            update: { $set: d },
            upsert: true,
          },
        }));
        const res = await ArchiveOrder.bulkWrite(ops, { ordered: false });
        upserted = (res.upsertedCount || 0) + (res.modifiedCount || 0);
      }
      results.push({ sheet: sheetName, kind, year, parsed: docs.length, upserted });
    } else if (kind === 'CENTER_ARCHIVE' && year) {
      const items = extractCenterRows(ws, year, sourceName);
      let processed = 0;
      for (const item of items) {
        const orderDoc = await Order.findOneAndUpdate(
          {
            fiscal_year: item.order.fiscal_year,
            line_type: 'CENTER',
            order_code: item.order.order_code,
          },
          { $set: { ...item.order, prepared_by: userId } },
          { upsert: true, new: true }
        );
        await Promise.all([
          FilmSpec.findOneAndUpdate(
            { order_id: orderDoc._id },
            { $set: { ...item.film_spec, order_id: orderDoc._id } },
            { upsert: true }
          ),
          PrintLamSpec.findOneAndUpdate(
            { order_id: orderDoc._id },
            { $set: { ...item.print_lam_spec, order_id: orderDoc._id } },
            { upsert: true }
          ),
          FinishingSpec.findOneAndUpdate(
            { order_id: orderDoc._id },
            { $set: { ...item.finishing_spec, order_id: orderDoc._id } },
            { upsert: true }
          ),
        ]);
        processed++;
      }
      results.push({ sheet: sheetName, kind, year, parsed: items.length, upserted: processed });
    } else if (kind === 'VERIFIED_CUSTOMERS') {
      const customers = extractVerifiedCustomers(ws);
      let upserted = 0;
      if (customers.length > 0) {
        const ops = customers.map((c) => ({
          updateOne: {
            filter: { trade_name: c.trade_name },
            update: { $set: c },
            upsert: true,
          },
        }));
        const res = await Customer.bulkWrite(ops, { ordered: false });
        upserted = (res.upsertedCount || 0) + (res.modifiedCount || 0);
      }
      results.push({ sheet: sheetName, kind, parsed: customers.length, upserted });
    }
  }
  return results;
}

// POST /api/import/execute-local — استيراد شيتات محددة من مسار محلي
router.post('/execute-local', async (req, res, next) => {
  try {
    const { filePath, sheets } = req.body;
    if (!filePath || !fs.existsSync(filePath)) {
      return res.status(404).json({ error: 'الملف غير موجود' });
    }
    if (!Array.isArray(sheets) || sheets.length === 0) {
      return res.status(400).json({ error: 'اختر شيت واحد على الأقل للاستيراد' });
    }
    const wb = XLSX.readFile(filePath, { cellDates: true });
    const results = await runImportOnWorkbook(wb, sheets, filePath.split(/[\\/]/).pop(), req.user.id);
    await notifyAll({
      user: req.user,
      category: 'IMPORT',
      action: 'IMPORT',
      title: `استيراد بيانات من الإكسل (${sheets.length} شيت)`,
      message: sheets.join('، '),
      target_path: '/import',
      allowed_roles: ['FACTORY_GM'],
    });
    res.json({ ok: true, results });
  } catch (err) {
    next(err);
  }
});

// POST /api/import/execute-upload?sheets=a,b&name=file.xlsx — استيراد من ملف مرفوع
router.post(
  '/execute-upload',
  express.raw({ type: 'application/octet-stream', limit: '40mb' }),
  async (req, res, next) => {
    try {
      const sheetsParam = String(req.query.sheets || '');
      const sheets = sheetsParam.split(',').map((s) => decodeURIComponent(s).trim()).filter(Boolean);
      const fileName = String(req.query.name || 'uploaded.xlsx');
      if (!req.body || !req.body.length) return res.status(400).json({ error: 'الملف فارغ' });
      if (sheets.length === 0) return res.status(400).json({ error: 'اختر شيت واحد على الأقل' });

      const wb = XLSX.read(req.body, { type: 'buffer', cellDates: true });
      const results = await runImportOnWorkbook(wb, sheets, fileName, req.user.id);
      await notifyAll({
        user: req.user,
        category: 'IMPORT',
        action: 'IMPORT',
        title: `رفع واستيراد ملف إكسل: ${fileName}`,
        message: `${sheets.length} شيت`,
        target_path: '/import',
        allowed_roles: ['FACTORY_GM'],
      });
      res.json({ ok: true, results });
    } catch (err) {
      next(err);
    }
  }
);

export default router;
