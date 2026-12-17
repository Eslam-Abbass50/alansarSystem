import XLSX from 'xlsx';

export function parseExcelDate(val) {
  if (!val) return null;
  if (val instanceof Date && !isNaN(val.getTime())) return val;
  if (typeof val === 'number' && val > 20000 && val < 80000) {
    const ms = (val - 25569) * 86400 * 1000;
    const d = new Date(ms);
    return isNaN(d.getTime()) ? null : d;
  }
  const s = String(val).trim();
  if (!s || s.includes('مستعجل') || s.includes('1900')) return null;
  // Support yyyy/mm/dd or dd/mm/yyyy
  const dmy = s.match(/^(\d{1,2})[\/\-](\d{1,2})[\/\-](\d{2,4})$/);
  if (dmy) {
    let [, d, m, y] = dmy;
    if (y.length === 2) y = '20' + y;
    const dt = new Date(Number(y), Number(m) - 1, Number(d));
    if (!isNaN(dt.getTime()) && dt.getFullYear() >= 2005 && dt.getFullYear() <= 2050) return dt;
  }
  const parsed = new Date(s);
  if (!isNaN(parsed.getTime()) && parsed.getFullYear() >= 2005 && parsed.getFullYear() <= 2050) {
    return parsed;
  }
  return null;
}

export function parseQtyKg(val) {
  if (val == null || val === '') return { qty: 0, raw: '' };
  if (typeof val === 'number') return { qty: val, raw: '' };
  const str = String(val).trim();
  // e.g. "1050.00كجم" or "20طن"
  const numMatch = str.match(/^([\d.,]+)/);
  if (numMatch) {
    const num = parseFloat(numMatch[1].replace(/,/g, ''));
    if (!isNaN(num)) {
      if (str.includes('طن')) return { qty: num * 1000, raw: str };
      return { qty: num, raw: str.replace(/[\d.,\sكجم]/g, '') ? str : '' };
    }
  }
  return { qty: 0, raw: str };
}

export function parseNumericValue(val) {
  if (val == null || val === '') return null;
  if (typeof val === 'number') return isNaN(val) ? null : val;
  const m = String(val).trim().match(/([\d.]+)/);
  if (!m) return null;
  const n = parseFloat(m[1]);
  return isNaN(n) ? null : n;
}

export function detectSheetKind(sheetName) {
  const n = sheetName.trim();
  const yearMatch = n.match(/(20\d{2})/);
  const year = yearMatch ? Number(yearMatch[1]) : null;
  if (/^(الارشيف|أرشيف|ارشيف)/.test(n) && year) return { kind: 'STACK_ARCHIVE', year };
  if (/^سنتر/.test(n) && year) return { kind: 'CENTER_ARCHIVE', year };
  if (n.includes('أسم العميل الصحيح') || n.includes('اسم العميل الصحيح')) return { kind: 'VERIFIED_CUSTOMERS', year: null };
  if (n.includes('معرفة الهالك')) return { kind: 'WASTE', year: new Date().getFullYear() };
  if (n === 'Sheet2') return { kind: 'CUSTOMER_LEDGER', year: null };
  return { kind: 'OTHER', year };
}

function normalizeHeader(h) {
  return String(h || '').replace(/\s+/g, ' ').trim();
}

export function extractStackArchiveRows(ws, fiscalYear, sourceFile = '7-10-2026.xlsx') {
  const allRows = XLSX.utils.sheet_to_json(ws, { header: 1, defval: '', raw: false });
  let headerIdx = -1;
  for (let i = 0; i < Math.min(15, allRows.length); i++) {
    const joined = allRows[i].map((c) => String(c || '')).join('|');
    if ((joined.includes('العميل') || joined.includes('اسم العميل')) && (joined.includes('الطلبية') || joined.includes('الطلبيه'))) {
      headerIdx = i;
      break;
    }
  }
  if (headerIdx === -1) return [];

  const headers = allRows[headerIdx].map(normalizeHeader);
  const docs = [];

  for (let r = headerIdx + 1; r < allRows.length; r++) {
    const rowArr = allRows[r];
    const row = {};
    headers.forEach((h, idx) => {
      if (h) row[h] = rowArr[idx] !== undefined ? String(rowArr[idx]).trim() : '';
    });

    const orderNum = parseInt(row['رقم'] || row['رقم امر الشغل'] || row['رقم أمر الشغل'] || '', 10);
    const orderName = row['اسم الطلبية'] || row['اسم الطلبيه'] || '';
    if (!orderNum || isNaN(orderNum) || !orderName) continue;

    const qty = parseQtyKg(row['الكمية المطلوبة'] || row['الكميه'] || row['الكمية'] || '');
    const delivRaw = row['تاريخ التسليم'] || '';
    const isUrgent = String(delivRaw).includes('مستعجل');

    docs.push({
      fiscal_year: fiscalYear,
      order_number: orderNum,
      customer_name: row['اسم العميل'] || row['العميل'] || '',
      correct_customer_name: row['اسم العميل الصحيح'] || '',
      order_name: orderName,
      order_date: parseExcelDate(row['تاريخ الطلبية'] || row['التاريخ']),
      delivery_date: parseExcelDate(delivRaw),
      client_po_number: row['رقم امر التوريد'] || '',
      internal_po_number: row['رقم امر التوريد الداخلى'] || '',
      prepared_by_code: row['كود المعد'] || '',
      operation_status: row['تم التشغيل / ايقاف'] || '',
      film: {
        quantity_kg: qty.qty,
        raw_quantity: qty.raw,
        material_type: row['نوع المنتج'] || '',
        width: row['العرض'] || '',
        length: row['الطول'] || '',
        thickness: row['السمك'] || '',
        sample_weight: row['وزن العينة'] || row['وزن العينه'] || '',
        color: row['لون الفيلم'] || '',
        notes: row['ملاحظات الفيلم'] || '',
        treatment: row['المعالجة'] || row['المعالجه'] || '',
        core_weight: row['وزن كور الفيلم'] || '',
        outer_recipe: row['خارجي'] || row['الخلطة'] || '',
        mid_recipe: row['وسط'] || '',
        inner_recipe: row['داخلي'] || '',
        outer_batches: row['عدد خلطات الخارجى'] || '',
        mid_batches: row['عدد خلطات الوسط'] || '',
        inner_batches: row['عدد خلطات الداخلى'] || '',
        outer_feed_ratio: row['دفع الخارجى'] || '',
        mid_feed_ratio: row['دفع الوسط'] || '',
        inner_feed_ratio: row['دفع الداخلى'] || '',
        raw_materials_weights: row['أوزان الخامات'] || row['اوزان الخامات'] || '',
      },
      printing: {
        colors_count: row['عدد الألوان'] || row['عدد الالوان'] || '',
        colors: row['ألوان الطباعة'] || row['الوان الطباعة'] || '',
        notes: row['تاريخ الإنتاج'] || row['تاريخ الانتاج'] || '',
        cylinder_circumference: row['محيط السليندر'] || '',
        bag_length: row['طول الكيس'] || '',
        bag_width: row['عرض الكيس'] || '',
        film_roll_weight: row['وزن رول الفيلم'] || '',
        roll_weight: row['وزن الرول فى الطباعه'] || '',
        core_weight: row['وزن كور الطباعه'] || '',
        unit_width: row['عرض الوحدة السليتر'] || '',
        slitter_weight_or_od: row['الوزن السليتر/القطر الخارجى'] || '',
        slitter_weight_type: row['نوع الوزن السليتر'] || '',
        slitter_core_deduction: row['خصم الكور السليتر'] || '',
        slitter_notes: row['ملاحظات السليتر'] || '',
      },
      cutting: {
        seal_type: row['نوع اللحام'] || '',
        product_shape: row['شكل المنتج'] || '',
        cut_dimensions: row['مقاس التفصيل'] || '',
        sack_weight: row['وزن الشيكارة'] || '',
        notes: row['ملاحظات تقطيع'] || row['ملاحظات تقطيع ومخزن'] || row['ملاحظات'] || '',
      },
      warehouse: {
        core_deduction: row['خصم الكور'] || '',
        warehouse_core_deduction: row['خصم كور المخزن'] || '',
        customer_deducts_core: row['العميل يخصم كور'] || '',
        core_type: row['نوع الكور'] || '',
        notes: row['ملاحظات للمخزن'] || '',
      },
      is_urgent: isUrgent,
      address: row['العنوان'] || '',
      sales_rep: row['اسم المندوب'] || row['المندوب'] || '',
      price: row['السعر'] || '',
      invoice_type: row['نوع الإذن'] || row['نوع اذن'] || '',
      source_file: sourceFile,
    });
  }

  return docs;
}

export function extractCenterRows(ws, fiscalYear, sourceFile = '7-10-2026.xlsx') {
  const allRows = XLSX.utils.sheet_to_json(ws, { header: 1, defval: '', raw: false });
  let headerIdx = -1;
  for (let i = 0; i < Math.min(15, allRows.length); i++) {
    const joined = allRows[i].map((c) => String(c || '')).join('|');
    if (joined.includes('اسم العميل') && joined.includes('اسم الطلبية')) {
      headerIdx = i;
      break;
    }
  }
  if (headerIdx === -1) return [];

  const headers = allRows[headerIdx].map(normalizeHeader);
  const items = [];
  const seenCodes = new Set();

  for (let r = headerIdx + 1; r < allRows.length; r++) {
    const rowArr = allRows[r];
    const row = {};
    headers.forEach((h, idx) => {
      if (h) row[h] = rowArr[idx] !== undefined ? String(rowArr[idx]).trim() : '';
    });

    let code = (row['رقم أمر الشغل'] || row['رقم امر الشغل'] || '').trim();
    const productName = (row['اسم الطلبية'] || '').trim();
    if (!code || !productName) continue;

    if (seenCodes.has(code)) {
      code = `${code}-${r + 1}`;
    }
    seenCodes.add(code);

    const qtyParsed = parseQtyKg(row['الكمية المطلوبة'] || row['الكمية المطلوبة من البولى أيثلين'] || '');
    const peQty = parseQtyKg(row['الكمية المطلوبة من البولى أيثلين'] || '');
    const delivRaw = row['تاريخ التسليم'] || '';
    const isCompleted = delivRaw.includes('تم التنفيذ');
    const isUrgent = delivRaw.includes('مستعجل');
    const isSample = qtyParsed.raw.includes('عين') || productName.includes('عينه') || productName.includes('عينة');

    const invRaw = row['نوع الاذن'] || row['نوع الإذن'] || '';
    let invoice_type = 'NORMAL';
    if (invRaw.includes('فاتور')) invoice_type = 'INVOICE';
    else if (invRaw.includes('منطق')) invoice_type = 'FREE_ZONE';

    const printTypeRaw = row['نوع الطباعة'] || '';
    const print_surface = printTypeRaw.includes('عكس') ? 'REVERSE' : printTypeRaw.includes('سطح') ? 'SURFACE' : null;

    const treatRaw = row['المعالج'] || '';
    let corona_treatment = 'NONE';
    if (treatRaw.includes('وجهين')) corona_treatment = 'BOTH_SIDES';
    else if (treatRaw.includes('وجه')) corona_treatment = 'ONE_SIDE';
    else if (treatRaw) corona_treatment = 'CUSTOM';

    items.push({
      order: {
        fiscal_year: fiscalYear,
        line_type: 'CENTER',
        order_code: code,
        order_date: parseExcelDate(row['تاريخ الطلبية']) || new Date(`${fiscalYear}-01-01`),
        delivery_date: parseExcelDate(delivRaw),
        delivery_status_text: delivRaw,
        is_urgent: isUrgent,
        order_category: isSample ? 'SAMPLE' : 'COMMERCIAL',
        order_condition: row['حالة الطلبية'] || 'جديدة',
        is_repeat_order: (row['حالة الطلبية'] || '').includes('قديم'),
        customer_name_snapshot: row['اسم العميل'] || '',
        sales_rep_name: row['المندوب'] || '',
        prepared_by_code: row['كود المعد'] || '',
        client_po_number: row['رقم امر التوريد'] || '',
        product_name: productName,
        ordered_qty_kg: qtyParsed.qty || 0,
        raw_qty_text: qtyParsed.raw,
        unit_price: parseNumericValue(row['السعر']),
        price_display: row['السعر'] || '',
        plate_cost: parseNumericValue(row['ثمن السريل']) || 0,
        plate_cost_display: row['ثمن السريل'] || '',
        invoice_type,
        invoice_type_label: invRaw,
        customer_deducts_core: row['خصم العميل للكور'] || '',
        core_type: row['نوع الكور'] || '',
        status: isCompleted ? 'COMPLETED' : 'PENDING',
        source_file: sourceFile,
      },
      film_spec: {
        pe_qty_kg: peQty.qty || null,
        pe_qty_text: row['الكمية المطلوبة من البولى أيثلين'] || '',
        material_type: row['نوع المنتج'] || 'LDPE',
        width_spec: row['عرض الفيلم'] || '',
        thickness_micron: parseNumericValue(row['سمك الفيلم']),
        thickness_text: row['سمك الفيلم'] || '',
        film_color: row['لون الفيلم'] || '',
        corona_treatment,
        treatment_text: treatRaw,
        target_meters: parseNumericValue(row['الطول المترى للفيلم']),
        film_roll_weight: row['وزن الرول'] || '',
        raw_materials_weights: row['أوزان الخامة'] || '',
        outer_recipe: row['الخلطة خارجى'] || '',
        mid_recipe: row['الخلطة وسط'] || '',
        inner_recipe: row['الخلطة داخلى'] || '',
        outer_batches: row['عدد خلطات الخارجى'] || '',
        mid_batches: row['عدد خلطات الوسط'] || '',
        inner_batches: row['عدد خلطات الداخلى'] || '',
        outer_feed_ratio: row['دفع الخارجى'] || '',
        mid_feed_ratio: row['دفع الوسط'] || '',
        inner_feed_ratio: row['دفع الداخلى'] || '',
        film_notes: row['ملاحظات الفيلم بولى أيثلين'] || '',
      },
      print_lam_spec: {
        print_substrate: row['خامة الطباعة'] || '',
        print_sub_width: row['عرض خامة الطباعة'] || '',
        print_sub_thick: row['سمك خامة الطباعة'] || '',
        print_sub_qty_kg: row['كمية خامة الطباعة'] || '',
        print_sub_treatment: row['معالجة خامة الطباعة'] || '',
        print_notes: row['ملاحظات الطباعة'] || '',
        lam1_substrate: row['خامة التبطين 1'] || '',
        lam1_width: row['عرض خامة التبطين 1'] || '',
        lam1_thick: row['سمك خامة التبطين 1'] || '',
        lam1_qty_kg: row['كمية خامة التبطين 1'] || '',
        lam2_substrate: row['خامة التبطين 2'] || '',
        lam2_width: row['عرض خامة التبطين 2'] || '',
        lam2_thick: row['سمك خامة التبطين 2'] || '',
        lam2_qty_kg: row['كمية خامة التبطين 2'] || '',
        colors_count: parseNumericValue(row['عدد الألوان']),
        colors_count_text: row['عدد الألوان'] || '',
        ink_colors: row['ألوان الطباعة'] || '',
        print_surface,
        print_type_text: printTypeRaw,
        unwind_direction: row['اتجاه اللف المطبعة'] || '',
        production_date_label: row['تاريخ الإنتاج'] || '',
        cylinder_circumference: row['محيط السليندر'] || '',
        repeat_length_count: parseNumericValue(row['عدد التكرار فى الطول']),
        photocell_spec: row['الفوتوسيل'] || '',
        unit_width_cm: row['عرض الوحدة'] || '',
        repeat_width_count: parseNumericValue(row['عدد التكرار فى العرض']),
        gear_teeth: row['الترس'] || '',
        plate_thickness: row['سمك السريل'] || '',
      },
      finishing_spec: {
        slit_unit_width_cm: row['عرض وحده السليتر'] || '',
        slit_unwind_dir: row['اتجاه اللف سليتر'] || '',
        slit_target_meters: row['الطول المترى'] || '',
        slit_target_wt_or_od: row['القطر الخارجى'] || '',
        slit_weight_type: row['نوع الوزن'] || '',
        slit_core_deduction: row['خصم الكور'] || '',
        slit_notes: row['ملاحظات سليتر'] || '',
        cut_dimensions: row['مقاس التفصيل'] || '',
        bag_shape: row['شكل المنتج'] || '',
        sack_or_box_weight_kg: row['وزن الشيكارة / الكرتونة'] || '',
        cutting_notes: row['ملاحظات التقطيع'] || '',
      },
    });
  }

  return items;
}

export function extractVerifiedCustomers(ws) {
  const allRows = XLSX.utils.sheet_to_json(ws, { header: 1, defval: '', raw: false });
  const customers = [];
  for (let i = 0; i < allRows.length; i++) {
    const r = allRows[i];
    const seq = String(r[0] || '').trim();
    const refCode = String(r[1] || '').trim();
    const name = String(r[2] || '').trim();
    const techNotes = String(r[4] || '').trim();
    if (!name || name === 'أسم العميل' || name === 'اسم العميل') continue;
    if (!/^\d+$/.test(seq) && !refCode) continue;
    customers.push({
      reference_code: refCode,
      trade_name: name,
      legal_invoice_name: name,
      technical_notes: techNotes,
    });
  }
  return customers;
}
