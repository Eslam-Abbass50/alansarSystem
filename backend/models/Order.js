import mongoose from 'mongoose';

const warehouseIssuanceSchema = new mongoose.Schema(
  {
    item_name: { type: String, default: '' }, // الصنف / الخامة
    issue_date: { type: Date, default: null },
    qty_kg: { type: Number, default: 0 },
    material_type: { type: String, default: '' },
    receiver_name: { type: String, default: '' },
    warehouse_keeper: { type: String, default: '' },
  },
  { _id: false }
);

const orderSchema = new mongoose.Schema(
  {
    fiscal_year: { type: Number, required: true, min: 2010 },
    line_type: { type: String, required: true, enum: ['STACK', 'CENTER'] },
    order_code: { type: String, required: true, trim: true },
    order_date: { type: Date, required: true },
    delivery_date: { type: Date, default: null },
    delivery_status_text: { type: String, default: '' }, // مثل: مستعجل / تم التنفيذ / لم ينفذ
    is_urgent: { type: Boolean, default: false },
    order_category: { type: String, enum: ['COMMERCIAL', 'SAMPLE'], default: 'COMMERCIAL' },
    order_condition: { type: String, default: 'جديدة' }, // حالة الطلبية: جديدة / قديمة / عينة
    job_type: {
      type: String,
      enum: ['INTERNAL', 'EXTERNAL_INBOUND', 'EXTERNAL_OUTBOUND'],
      default: 'INTERNAL',
      index: true,
    },
    external_source: { type: String, default: '', trim: true }, // مصدر الشغل الخارجي / جهة التشغيل بالخارج
    external_material: { type: String, default: '', trim: true }, // مثل: بروبلين / كاست / بولي إستر
    required_stages: {
      type: [String],
      default: [],
    },
    is_repeat_order: { type: Boolean, default: false },
    customer_id: { type: mongoose.Schema.Types.ObjectId, ref: 'Customer', default: null },
    customer_name_snapshot: { type: String, default: '', trim: true }, // اسم العميل من الشيت أو وقت الإنشاء
    correct_customer_name: { type: String, default: '', trim: true },
    address: { type: String, default: '' },
    sales_rep_name: { type: String, default: '' },
    prepared_by_code: { type: String, default: '' }, // كود المعد
    prepared_by_name: { type: String, default: '' }, // اسم معد التقرير
    client_po_number: { type: String, default: '' },
    internal_po_number: { type: String, default: '' },
    product_name: { type: String, required: true, trim: true, maxlength: 300 },
    ordered_qty_kg: { type: Number, required: true, min: 0 },
    raw_qty_text: { type: String, default: '' }, // عند وجود نص مثل "عينة"
    unit_price: { type: Number, default: null, min: 0 },
    price_display: { type: String, default: '' }, // مثل "160 غير" أو "مع المهندس"
    plate_cost: { type: Number, default: 0, min: 0 },
    plate_cost_display: { type: String, default: '' }, // ثمن السريل مثل "ع العميل 16500"
    invoice_type: { type: String, enum: ['INVOICE', 'NORMAL', 'FREE_ZONE', 'OTHER'], default: 'NORMAL' },
    invoice_type_label: { type: String, default: '' }, // فاتورة / عادي / منطقة حرة
    customer_deducts_core: { type: String, default: '' }, // العميل يخصم كور
    core_type: { type: String, default: '' }, // نوع الكور
    core_deduction_notes: { type: String, default: '' }, // خصم الكور
    warehouse_notes: { type: String, default: '' },
    warehouse_issuance: { type: [warehouseIssuanceSchema], default: [] }, // الخامات المنصرفة من المخزن للإنتاج
    status: {
      type: String,
      enum: ['PENDING', 'IN_PROGRESS', 'COMPLETED', 'HOLD', 'CANCELLED'],
      default: 'PENDING',
    },
    prepared_by: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    notes: { type: String, default: '' },
    source_file: { type: String, default: '' },
  },
  {
    timestamps: { createdAt: 'created_at', updatedAt: 'updated_at' },
    toJSON: {
      virtuals: true,
      transform: (doc, ret) => {
        ret.id = ret._id.toString();
        delete ret._id;
        delete ret.__v;
        return ret;
      },
    },
  }
);

orderSchema.index({ fiscal_year: 1, line_type: 1, order_code: 1 }, { unique: true });
orderSchema.index({ status: 1 });
orderSchema.index({ customer_id: 1 });
orderSchema.index({ customer_name_snapshot: 1 });
orderSchema.index({ product_name: 'text', customer_name_snapshot: 'text', order_code: 'text' });

export const Order = mongoose.model('Order', orderSchema);
export default Order;
