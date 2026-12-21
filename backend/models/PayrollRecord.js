import mongoose from 'mongoose';

const payrollRecordSchema = new mongoose.Schema(
  {
    month: { type: String, required: true, index: true }, // YYYY-MM
    employee_id: { type: mongoose.Schema.Types.ObjectId, ref: 'Employee', required: true },
    employee_code: { type: String, default: '' },
    full_name: { type: String, default: '' },
    department: { type: String, default: '' },
    base_salary: { type: Number, default: 0 },
    allowances: { type: Number, default: 0 },
    present_days: { type: Number, default: 0 },
    absent_days: { type: Number, default: 0 },
    leave_days: { type: Number, default: 0 },
    late_minutes: { type: Number, default: 0 },
    overtime_hours: { type: Number, default: 0 },
    overtime_pay: { type: Number, default: 0 },
    bonuses: { type: Number, default: 0 },
    late_deduction: { type: Number, default: 0 },
    absence_deduction: { type: Number, default: 0 },
    advances_deduction: { type: Number, default: 0 },
    penalties_deduction: { type: Number, default: 0 },
    net_salary: { type: Number, default: 0 },
    status: {
      type: String,
      enum: ['DRAFT', 'APPROVED', 'PAID'],
      default: 'DRAFT',
    },
    paid_at: { type: Date, default: null },
    notes: { type: String, trim: true, default: '' },
  },
  {
    timestamps: { createdAt: 'created_at', updatedAt: 'updated_at' },
    toJSON: {
      virtuals: true,
      transform: (_doc, ret) => {
        ret.id = ret._id.toString();
        delete ret._id;
        delete ret.__v;
        return ret;
      },
    },
  }
);

payrollRecordSchema.index({ month: 1, employee_id: 1 }, { unique: true });

export const PayrollRecord = mongoose.model('PayrollRecord', payrollRecordSchema);
export default PayrollRecord;
