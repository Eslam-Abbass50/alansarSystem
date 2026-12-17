import mongoose from 'mongoose';
import XLSX from 'xlsx';
import path from 'path';
import dotenv from 'dotenv';
dotenv.config();
import { ArchiveOrder } from '../models/ArchiveOrder.js';

function parseDate(val) {
  if (!val) return null;
  if (val instanceof Date) return val;
  if (typeof val === 'number') {
    const ms = (val - 25569) * 86400 * 1000;
    return new Date(ms);
  }
  const d = new Date(val);
  return isNaN(d.getTime()) ? null : d;
}

function parseQuantity(val) {
  if (val == null || val === '') return { quantity_kg: 0, raw_quantity: '' };
  if (typeof val === 'number') return { quantity_kg: val, raw_quantity: '' };
  const str = String(val).trim();
  const num = parseFloat(str);
  if (!isNaN(num) && /^\d+(\.\d+)?$/.test(str)) {
    return { quantity_kg: num, raw_quantity: '' };
  }
  return { quantity_kg: 0, raw_quantity: str };
}

function parseBoolean(val) {
  if (!val) return false;
  const s = String(val).trim();
  return s.includes('مستعجل') || s === '1' || s.toLowerCase() === 'true';
}

async function run() {
  try {
    await mongoose.connect(process.env.MONGO_URI);
    console.log('✅ DB connected');

    const filePath = process.argv[2] || './data/Book1.xlsx';
    const fullPath = path.resolve(filePath);
    console.log(`📂 Reading: ${fullPath}`);

    const workbook = XLSX.readFile(fullPath);
    const sheetName = workbook.SheetNames[0];
    console.log(`📄 Sheet: "${sheetName}"`);

    const sheet = workbook.Sheets[sheetName];
    const allRows = XLSX.utils.sheet_to_json(sheet, {
      header: 1,
      defval: '',
      raw: false,
    });

    console.log(`📦 Total raw rows: ${allRows.length}`);

    let headerRowIndex = -1;
    for (let i = 0; i < Math.min(20, allRows.length); i++) {
      const row = allRows[i];
      const rowStr = row.map((c) => String(c || '')).join('|');
      if (rowStr.includes('اسم العميل') && rowStr.includes('اسم الطلبية')) {
        headerRowIndex = i;
        console.log(`🔍 Header row at index ${i}`);
        break;
      }
    }

    if (headerRowIndex === -1) {
      console.error('❌ Header row not found');
      await mongoose.disconnect();
      return;
    }

    const headers = allRows[headerRowIndex].map((h) => String(h || '').trim());
    console.log(`📋 Headers: ${headers.slice(0, 30).join(' | ')}...`);

    const dataRows = allRows.slice(headerRowIndex + 1);
    const rows = dataRows
      .map((row) => {
        const obj = {};
        headers.forEach((h, idx) => {
          if (h) obj[h] = row[idx] !== undefined ? row[idx] : '';
        });
        return obj;
      })
      .filter((row) => row['رقم'] || row['اسم الطلبية']);

    console.log(`📦 Valid rows: ${rows.length}\n`);

    const deleted = await ArchiveOrder.deleteMany({});
    console.log(`🗑️  Cleared ${deleted.deletedCount} old records\n`);

    let inserted = 0;
    let errors = 0;
    const errorSamples = [];

    for (let i = 0; i < rows.length; i++) {
      const row = rows[i];
      try {
        const qty = parseQuantity(row['الكمية المطلوبة'] || row['الكمية'] || '');

        const doc = {
          order_number: Number(row['رقم'] || row['رقم الأمر'] || 0),
          customer_name: String(row['اسم العميل'] || '').trim(),
          order_name: String(row['اسم الطلبية'] || '').trim(),
          order_date: parseDate(row['تاريخ الطلبية']),
          delivery_date: parseDate(row['تاريخ التسليم']),

          film: {
            quantity_kg: qty.quantity_kg,
            raw_quantity: qty.raw_quantity,
            material_type: String(row['نوع المنتج'] || '').trim(),
            width: String(row['العرض'] || '').trim(),
            length: String(row['الطول'] || '').trim(),
            thickness: String(row['السمك'] || '').trim(),
            sample_weight: String(row['وزن العينة'] || '').trim(),
            color: String(row['لون الفيلم'] || '').trim(),
            notes: String(row['ملاحظات الفيلم'] || '').trim(),
            treatment: String(row['المعالجة'] || '').trim(),
          },

          printing: {
            colors_count: String(row['عدد الألوان'] || '').trim(),
            colors: String(row['ألوان الطباعة'] || '').trim(),
            // ← العمود اللي كان اسمه "تاريخ الإنتاج" في الإكسيل = ملاحظات الطباعة
            notes: String(row['تاريخ الإنتاج'] || '').trim(),
            cylinder_circumference: String(row['محيط السليندر'] || '').trim(),
            roll_weight: String(row['وزن رول الفيلم'] || row['وزن الرول'] || '').trim(),
            unit_width: String(row['عرض الوحدة السليتر'] || row['عرض الوحدة'] || '').trim(),
            slitter_notes: String(row['ملاحظات السليتر'] || '').trim(),
          },

          cutting: {
            seal_type: String(row['نوع اللحام'] || '').trim(),
            product_shape: String(row['شكل المنتج'] || '').trim(),
            cut_dimensions: String(row['مقاس التفصيل'] || '').trim(),
            sack_weight: String(row['وزن الشيكارة'] || '').trim(),       // ← وزن الشيكارة
            notes: String(row['ملاحظات التقطيع'] || '').trim(),           // ← ملاحظات التقطيع
          },

          is_urgent: parseBoolean(row['تاريخ التسليم']),
          address: String(row['العنوان'] || '').trim(),
          sales_rep: String(row['اسم المندوب'] || '').trim(),
          price: String(row['السعر'] || '').trim(),
          invoice_type: String(row['نوع الإذن'] || '').trim(),
        };

        if (!doc.order_number || !doc.order_name) continue;

        await ArchiveOrder.create(doc);
        inserted++;

        if (inserted % 100 === 0) console.log(`   ✅ ${inserted}...`);
      } catch (err) {
        errors++;
        if (errorSamples.length < 5) {
          errorSamples.push({ row: i + headerRowIndex + 2, message: err.message });
        }
      }
    }

    console.log('\n════════════════════════════════');
    console.log(`✅ Inserted:  ${inserted}`);
    console.log(`❌ Errors:    ${errors}`);
    console.log('════════════════════════════════\n');

    if (errorSamples.length > 0) {
      console.log('Sample errors:');
      errorSamples.forEach((e) => console.log(`  Row ${e.row}: ${e.message}`));
    }

    const count = await ArchiveOrder.countDocuments();
    console.log(`🗄️  Records: ${count}\n`);

    await mongoose.disconnect();
    process.exit(0);
  } catch (err) {
    console.error('❌ Fatal:', err.message);
    process.exit(1);
  }
}

run();