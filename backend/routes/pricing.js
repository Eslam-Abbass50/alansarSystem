import { Router } from 'express';
import { Order } from '../models/Order.js';
import { PrintLamSpec } from '../models/PrintLamSpec.js';
import { FinishingSpec } from '../models/FinishingSpec.js';
import { ArchiveOrder } from '../models/ArchiveOrder.js';
import { auth, requireRole } from '../middleware/auth.js';

const router = Router();
router.use(auth);
router.use(requireRole('FACTORY_GM', 'ADMIN'));

// GET /api/pricing?line=STACK|CENTER&year=2026&search=...&customer=...&invoice_type=...
router.get('/', async (req, res, next) => {
  try {
    const { line = 'STACK', year, search, customer, invoice_type, limit = 100 } = req.query;
    const lim = Math.min(Number(limit) || 100, 300);

    if (line === 'CENTER') {
      const filter = { line_type: 'CENTER' };
      if (year) filter.fiscal_year = Number(year);
      if (customer) filter.customer_name_snapshot = new RegExp(customer.trim(), 'i');
      if (invoice_type) filter.invoice_type_label = new RegExp(invoice_type.trim(), 'i');
      if (search && search.trim()) {
        const rx = new RegExp(search.trim(), 'i');
        filter.$or = [
          { order_code: rx },
          { product_name: rx },
          { customer_name_snapshot: rx },
        ];
      }

      const orders = await Order.find(filter)
        .populate('customer_id', 'trade_name')
        .sort({ fiscal_year: -1, order_date: -1, created_at: -1 })
        .limit(lim)
        .lean();

      const ids = orders.map((o) => o._id);
      const [printSpecs, finSpecs] = await Promise.all([
        PrintLamSpec.find({ order_id: { $in: ids } }).lean(),
        FinishingSpec.find({ order_id: { $in: ids } }).lean(),
      ]);
      const pMap = Object.fromEntries(printSpecs.map((p) => [p.order_id.toString(), p]));
      const fMap = Object.fromEntries(finSpecs.map((f) => [f.order_id.toString(), f]));

      const items = orders.map((o) => {
        const p = pMap[o._id.toString()] || {};
        const f = fMap[o._id.toString()] || {};
        return {
          id: o._id.toString(),
          source: 'ORDER',
          fiscal_year: o.fiscal_year,
          order_code: o.order_code,
          order_date: o.order_date,
          customer_name: o.customer_id?.trade_name || o.customer_name_snapshot || '—',
          product_name: o.product_name,
          ordered_qty_kg: o.ordered_qty_kg,
          raw_qty_text: o.raw_qty_text,
          cut_or_material: f.cut_dimensions || f.bag_shape || '—',
          colors_count: p.colors_count_text || p.colors_count || '0',
          invoice_type: o.invoice_type_label || (o.invoice_type === 'INVOICE' ? 'فاتورة' : 'عادي'),
          price: o.price_display || (o.unit_price != null ? `${o.unit_price} ج` : '—'),
          unit_price_num: o.unit_price,
          plate_cost: o.plate_cost_display || (o.plate_cost ? `${o.plate_cost} ج` : '—'),
        };
      });

      return res.json({ line: 'CENTER', items });
    }

    // STACK pricing: combine active STACK orders + ArchiveOrders
    const archFilter = {};
    if (year) archFilter.fiscal_year = Number(year);
    if (customer) archFilter.customer_name = new RegExp(customer.trim(), 'i');
    if (invoice_type) archFilter.invoice_type = new RegExp(invoice_type.trim(), 'i');
    if (search && search.trim()) {
      const rx = new RegExp(search.trim(), 'i');
      const num = Number(search.trim());
      archFilter.$or = [
        { order_name: rx },
        { customer_name: rx },
        ...(!isNaN(num) && num > 0 ? [{ order_number: num }] : []),
      ];
    }

    const orderFilter = { line_type: 'STACK' };
    if (year) orderFilter.fiscal_year = Number(year);
    if (customer) orderFilter.customer_name_snapshot = new RegExp(customer.trim(), 'i');
    if (search && search.trim()) {
      const rx = new RegExp(search.trim(), 'i');
      orderFilter.$or = [{ order_code: rx }, { product_name: rx }, { customer_name_snapshot: rx }];
    }

    const [activeOrders, archOrders] = await Promise.all([
      Order.find(orderFilter).populate('customer_id', 'trade_name').sort({ order_date: -1 }).limit(50).lean(),
      ArchiveOrder.find(archFilter).sort({ fiscal_year: -1, order_number: -1 }).limit(lim).lean(),
    ]);

    const items = [
      ...activeOrders.map((o) => ({
        id: o._id.toString(),
        source: 'ORDER',
        fiscal_year: o.fiscal_year,
        order_code: o.order_code,
        order_date: o.order_date,
        customer_name: o.customer_id?.trade_name || o.customer_name_snapshot || '—',
        product_name: o.product_name,
        ordered_qty_kg: o.ordered_qty_kg,
        cut_or_material: 'أستاك',
        colors_count: '—',
        invoice_type: o.invoice_type_label || (o.invoice_type === 'INVOICE' ? 'فاتورة' : 'عادي'),
        price: o.price_display || (o.unit_price != null ? `${o.unit_price} ج` : '—'),
        unit_price_num: o.unit_price,
      })),
      ...archOrders.map((a) => ({
        id: a._id.toString(),
        source: 'ARCHIVE',
        fiscal_year: a.fiscal_year,
        order_code: String(a.order_number),
        order_date: a.order_date,
        customer_name: a.customer_name || '—',
        product_name: a.order_name,
        ordered_qty_kg: a.film?.quantity_kg || 0,
        raw_qty_text: a.film?.raw_quantity || '',
        cut_or_material: a.film?.material_type || '—',
        colors_count: a.printing?.colors_count || '0',
        invoice_type: a.invoice_type || '—',
        price: a.price || '—',
      })),
    ];

    res.json({ line: 'STACK', items });
  } catch (err) {
    next(err);
  }
});

export default router;
