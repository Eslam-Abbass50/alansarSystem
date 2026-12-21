import mongoose from 'mongoose';

const employeeSchema = new mongoose.Schema(
  {
    employee_code: { type: String, required: true, unique: true, trim: true, uppercase: true },
    biometric_user_id: { type: String, trim: true, default: '', index: true }, // رقم الموظف على جهاز البصمة (PIN)
    full_name: { type: String, required: true, trim: true },
    national_id: { type: String, trim: true, default: '' },
    phone: { type: String, trim: true, default: '' },
    address: { type: String, trim: true, default: '' },
    department: { type: String, trim: true, default: 'الفيلم', index: true },
    job_title: { type: String, trim: true, default: 'عامل إنتاج' },
    shift_type: { type: String, trim: true, default: 'الأولى' }, // الأولى | الثانية | الثالثة | إداري
    shift_start: { type: String, default: '08:00' }, // HH:mm
    shift_end: { type: String, default: '16:00' },   // HH:mm
    grace_minutes: { type: Number, default: 15, min: 0 },
    hire_date: { type: Date, default: Date.now },
    employment_status: {
      type: String,
      enum: ['ACTIVE', 'ON_LEAVE', 'SUSPENDED', 'TERMINATED'],
      default: 'ACTIVE',
      index: true,
    },
    base_salary: { type: Number, default: 0, min: 0 },
    housing_allowance: { type: Number, default: 0, min: 0 },
    transport_allowance: { type: Number, default: 0, min: 0 },
    meal_allowance: { type: Number, default: 0, min: 0 },
    overtime_hour_rate: { type: Number, default: 0, min: 0 },
    annual_leave_balance: { type: Number, default: 21, min: 0 },
    emergency_contact_name: { type: String, trim: true, default: '' },
    emergency_contact_phone: { type: String, trim: true, default: '' },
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

employeeSchema.index(
  { biometric_user_id: 1 },
  { unique: true, partialFilterExpression: { biometric_user_id: { $gt: '' } } }
);

export const Employee = mongoose.model('Employee', employeeSchema);
export default Employee;
