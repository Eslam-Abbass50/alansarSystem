import mongoose from 'mongoose';

const customerSchema = new mongoose.Schema(
  {
    reference_code: { type: String, default: '', trim: true }, // مثل 3326 من شيت أسم العميل الصحيح
    trade_name: { type: String, required: true, trim: true, maxlength: 200 },
    legal_invoice_name: { type: String, required: true, trim: true, maxlength: 250 },
    address: { type: String, default: '' },
    sales_rep_id: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    sales_rep_name: { type: String, default: '' },
    deducts_core_by_default: { type: Boolean, default: false },
    technical_notes: { type: String, default: '' }, // ملاحظات فنية ثابتة للعميل من شيت أسم العميل الصحيح
    phone: { type: String, default: '' },
    email: { type: String, default: '' },
    is_active: { type: Boolean, default: true },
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

customerSchema.index({ trade_name: 'text', legal_invoice_name: 'text', technical_notes: 'text' });

export const Customer = mongoose.model('Customer', customerSchema);
export default Customer;
