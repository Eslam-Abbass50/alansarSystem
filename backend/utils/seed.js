import mongoose from 'mongoose';
import dotenv from 'dotenv';
dotenv.config();
import { User } from '../models/User.js';
import { Customer } from '../models/Customer.js';
import { Order } from '../models/Order.js';
import { FilmSpec } from '../models/FilmSpec.js';
import { PrintLamSpec } from '../models/PrintLamSpec.js';
import { FinishingSpec } from '../models/FinishingSpec.js';
import { ProductionLog } from '../models/ProductionLog.js';

async function seed() {
  await mongoose.connect(process.env.MONGO_URI);
  console.log('✅ DB connected');

  // تنظيف
  await Promise.all([
    User.deleteMany({}), Customer.deleteMany({}), Order.deleteMany({}),
    FilmSpec.deleteMany({}), PrintLamSpec.deleteMany({}), FinishingSpec.deleteMany({}),
    ProductionLog.deleteMany({}),
  ]);
  console.log('🧹 Cleared collections');

  // Admin
  const admin = await User.create({
    username: 'admin', password_hash: 'Admin@1234', full_name: 'مدير النظام', role: 'ADMIN',
  });
  console.log('✅ Admin created');

  // عميل
  const customer = await Customer.create({
    trade_name: 'شركة النور للتعبئة',
    legal_invoice_name: 'شركة النور للتعبئة والتغليف ش.م.م',
    address: 'المنطقة الصناعية - العاشر من رمضان',
    deducts_core_by_default: true,
    sales_rep_id: admin._id,
  });
  console.log('✅ Customer created');

  // أمر شغل Stack
  const order = await Order.create({
    fiscal_year: 2026,
    line_type: 'STACK',
    order_code: '105',
    order_date: new Date('2026-01-15'),
    delivery_date: new Date('2026-02-01'),
    is_urgent: false,
    order_category: 'COMMERCIAL',
    customer_id: customer._id,
    product_name: 'كيس مكرونة 400 جم',
    ordered_qty_kg: 2000,
    unit_price: 32.5,
    invoice_type: 'INVOICE',
    status: 'IN_PROGRESS',
    prepared_by: admin._id,
  });
  console.log('✅ Order created');

  await FilmSpec.create({
    order_id: order._id,
    material_type: 'LDPE',
    width_spec: '7/7/26',
    length_cm: 40,
    thickness_micron: 50,
    sample_weight_g: 11.04,
    film_color: 'أبيض حليبي',
    corona_treatment: 'BOTH_SIDES',
    target_meters: 5000,
    outer_recipe: 'LDPE 100%',
    outer_batches: 4,
    outer_feed_ratio: 40,
    mid_recipe: 'LDPE + White Masterbatch',
    mid_batches: 3,
    mid_feed_ratio: 30,
    inner_recipe: 'LDPE + Slip',
    inner_batches: 3,
    inner_feed_ratio: 30,
  });

  await PrintLamSpec.create({
    order_id: order._id,
    colors_count: 3,
    ink_colors: 'أحمر، أزرق، أسود',
    print_surface: 'SURFACE',
  });

  await FinishingSpec.create({
    order_id: order._id,
    seal_type: 'BOTTOM_SEAL',
    bag_shape: 'كيس لحام سفلي',
    cut_dimensions: '26 × 40',
    sack_or_box_weight_kg: 10,
  });

  // سجلات إنتاج
  await ProductionLog.create([
    { order_id: order._id, stage: 'FILM', shift_date: new Date('2026-01-16'), shift_name: 'الأولى', gross_weight_kg: 800, core_weight_kg: 5, net_good_weight_kg: 795, waste_weight_kg: 25, machine_code: 'EX-01' },
    { order_id: order._id, stage: 'PRINT', shift_date: new Date('2026-01-18'), shift_name: 'الأولى', gross_weight_kg: 780, core_weight_kg: 5, net_good_weight_kg: 775, waste_weight_kg: 15, machine_code: 'PR-01' },
    { order_id: order._id, stage: 'SLITTER', shift_date: new Date('2026-01-20'), shift_name: 'الثانية', gross_weight_kg: 760, core_weight_kg: 4, net_good_weight_kg: 756, waste_weight_kg: 8, machine_code: 'SL-01' },
  ]);
  console.log('✅ Production logs created');

  console.log('🎉 Seed complete');
  await mongoose.disconnect();
}

seed().catch((e) => { console.error('❌', e); process.exit(1); });