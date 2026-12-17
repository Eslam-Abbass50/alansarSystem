import mongoose from 'mongoose';

const archiveOrderSchema = new mongoose.Schema(
  {
    // ===== السنة المالية =====
    fiscal_year: { type: Number, required: true, index: true },

    // ===== بيانات عامة =====
    order_number: { type: Number, required: true, index: true }, // متسلسل داخل السنة
    customer_name: { type: String, default: '', trim: true, index: true },
    correct_customer_name: { type: String, default: '', trim: true }, // اسم العميل الصحيح
    order_name: { type: String, default: '', trim: true },
    order_date: { type: Date, default: null },
    delivery_date: { type: Date, default: null },
    client_po_number: { type: String, default: '' }, // رقم أمر التوريد
    internal_po_number: { type: String, default: '' }, // رقم أمر التوريد الداخلي
    prepared_by_code: { type: String, default: '' }, // كود المعد
    operation_status: { type: String, default: '' }, // تم التشغيل / إيقاف

    // ===== بيانات الفيلم والخلطات =====
    film: {
      quantity_kg: { type: Number, default: 0 },
      raw_quantity: { type: String, default: '' },
      material_type: { type: String, default: '' },
      width: { type: String, default: '' },
      length: { type: String, default: '' },
      thickness: { type: String, default: '' },
      sample_weight: { type: String, default: '' },
      color: { type: String, default: '' },
      notes: { type: String, default: '' },
      treatment: { type: String, default: '' },
      core_weight: { type: String, default: '' }, // وزن كور الفيلم
      // الطبقات الثلاث: خارجي / وسط / داخلي
      outer_recipe: { type: String, default: '' },
      mid_recipe: { type: String, default: '' },
      inner_recipe: { type: String, default: '' },
      outer_batches: { type: String, default: '' },
      mid_batches: { type: String, default: '' },
      inner_batches: { type: String, default: '' },
      outer_feed_ratio: { type: String, default: '' },
      mid_feed_ratio: { type: String, default: '' },
      inner_feed_ratio: { type: String, default: '' },
      raw_materials_weights: { type: String, default: '' }, // أوزان الخامات
    },

    // ===== الطباعة والسليتر =====
    printing: {
      colors_count: { type: String, default: '' },
      colors: { type: String, default: '' },
      notes: { type: String, default: '' }, // عمود "تاريخ الإنتاج" في الإكسيل
      cylinder_circumference: { type: String, default: '' },
      bag_length: { type: String, default: '' }, // طول الكيس
      bag_width: { type: String, default: '' }, // عرض الكيس
      film_roll_weight: { type: String, default: '' }, // وزن رول الفيلم
      roll_weight: { type: String, default: '' }, // وزن الرول في الطباعة
      core_weight: { type: String, default: '' }, // وزن كور الطباعة
      unit_width: { type: String, default: '' }, // عرض الوحدة السليتر
      slitter_weight_or_od: { type: String, default: '' }, // الوزن السليتر / القطر الخارجي
      slitter_weight_type: { type: String, default: '' }, // نوع الوزن السليتر
      slitter_core_deduction: { type: String, default: '' }, // خصم الكور السليتر
      slitter_notes: { type: String, default: '' },
    },

    // ===== التقطيع =====
    cutting: {
      seal_type: { type: String, default: '' },
      product_shape: { type: String, default: '' },
      cut_dimensions: { type: String, default: '' },
      sack_weight: { type: String, default: '' },
      notes: { type: String, default: '' },
    },

    // ===== المخزن والكور =====
    warehouse: {
      core_deduction: { type: String, default: '' }, // خصم الكور
      warehouse_core_deduction: { type: String, default: '' }, // خصم كور المخزن
      customer_deducts_core: { type: String, default: '' }, // العميل يخصم كور
      core_type: { type: String, default: '' }, // نوع الكور
      notes: { type: String, default: '' }, // ملاحظات للمخزن
    },

    // ===== حقول إضافية =====
    is_urgent: { type: Boolean, default: false },
    address: { type: String, default: '' },
    sales_rep: { type: String, default: '' },
    price: { type: String, default: '' },
    invoice_type: { type: String, default: '' },

    // ===== مصدر =====
    source_file: { type: String, default: 'Book1.xlsx' },
    imported_at: { type: Date, default: Date.now },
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

archiveOrderSchema.index({ fiscal_year: 1, order_number: 1 }, { unique: true });
archiveOrderSchema.index({ customer_name: 'text', order_name: 'text', correct_customer_name: 'text' });

archiveOrderSchema.virtual('order_code').get(function () {
  return `${this.fiscal_year}-${String(this.order_number).padStart(3, '0')}`;
});

export const ArchiveOrder = mongoose.model('ArchiveOrder', archiveOrderSchema);
export default ArchiveOrder;
