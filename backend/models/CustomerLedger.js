import mongoose from 'mongoose';

const ledgerEntrySchema = new mongoose.Schema(
  {
    seq: { type: Number, default: 1 },
    order_number_ref: { type: String, default: '' },
    material_type: { type: String, default: '' }, // النوع
    width: { type: String, default: '' }, // العرض
    length: { type: String, default: '' }, // الطول
    withdrawn_qty_kg: { type: Number, default: 0 }, // الكمية المسحوبة
    shift_number: { type: String, default: '' }, // رقم الوردية
    entry_date: { type: Date, default: null }, // التاريخ
    recipe: { type: String, default: '' }, // الخلطة
    product_name: { type: String, default: '' },
    notes: { type: String, default: '' },
  },
  { _id: true }
);

const customerLedgerSchema = new mongoose.Schema(
  {
    customer_name: { type: String, required: true, trim: true },
    branch_location: { type: String, default: '' }, // مثل: بني سويف - 6 أكتوبر
    title: { type: String, default: '' }, // مثل: سجل طلبيات شركة دهيدرو فودز
    entries: { type: [ledgerEntrySchema], default: [] },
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

export const CustomerLedger = mongoose.model('CustomerLedger', customerLedgerSchema);
export default CustomerLedger;
