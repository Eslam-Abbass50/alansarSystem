// ============================================================
// models/User.js
// موديل المستخدمين - المصادقة والأدوار
// ============================================================

import mongoose from 'mongoose';
import bcrypt from 'bcryptjs';

export const ROLE_VALUES = [
  'FACTORY_GM',         // مدير عام المصنع (صلاحيات كاملة + وضع واعتماد خلطات الفيلم)
  'PRODUCTION_MANAGER', // مدير الإنتاج (خطة الفيلم + اختيار الخلطة المعتمدة + الأقسام والأوامر)
  'QUALITY_MANAGER',    // مدير الجودة (الجودة + الهالك + الحاسبة + فحص الأقسام والأوامر)
  'WAREHOUSE_MANAGER',  // مدير المخزن (صرف الخامات + استلام المنتج النهائي + الكور + الخطة قراءة)
  'HR_MANAGER',         // مسؤول الموارد البشرية وشؤون العاملين والبصمة والرواتب
  'STAGE_SUPERVISOR',   // مسؤول مرحلة إنتاجية
  'SHIFT_SUPERVISOR',   // مسؤول وردية إنتاجية
  'IT_MANAGER',         // مهندس/مسؤول تكنولوجيا المعلومات والصيانة (IT)
  // أدوار متوافقة مع الإصدارات السابقة
  'ADMIN',
  'PLANNER',
  'WAREHOUSE',
  'OPERATOR',
  'SALES',
  'VIEWER',
];

const userSchema = new mongoose.Schema(
  {
    username: {
      type: String,
      required: [true, 'Username is required'],
      unique: true,
      trim: true,
      lowercase: true,
      minlength: [3, 'Username must be at least 3 characters'],
      maxlength: [50, 'Username must be at most 50 characters'],
      match: [/^[a-z0-9_.]+$/, 'Username can only contain letters, numbers, _ and .'],
    },
    password_hash: {
      type: String,
      required: [true, 'Password is required'],
      select: false,
    },
    full_name: {
      type: String,
      trim: true,
      maxlength: [150, 'Full name too long'],
    },
    role: {
      type: String,
      enum: {
        values: ROLE_VALUES,
        message: 'Invalid role: {VALUE}',
      },
      default: 'PRODUCTION_MANAGER',
    },
    is_active: {
      type: Boolean,
      default: true,
    },
    assigned_stage: {
      type: String,
      enum: ['', 'FILM', 'PRINT', 'LAMINATION', 'SLITTER', 'CUTTING'],
      default: '',
    },
    last_login_at: {
      type: Date,
      default: null,
    },
  },
  {
    timestamps: { createdAt: 'created_at', updatedAt: 'updated_at' },
    toJSON: {
      virtuals: true,
      transform: (doc, ret) => {
        ret.id = ret._id.toString();
        delete ret._id;
        delete ret.__v;
        delete ret.password_hash;
        return ret;
      },
    },
  }
);

userSchema.pre('save', async function () {
  if (!this.isModified('password_hash')) return;
  const salt = await bcrypt.genSalt(10);
  this.password_hash = await bcrypt.hash(this.password_hash, salt);
});

userSchema.methods.comparePassword = async function (plainPassword) {
  return bcrypt.compare(plainPassword, this.password_hash);
};

userSchema.statics.findByUsernameWithPassword = function (username) {
  return this.findOne({ username: username.toLowerCase() }).select('+password_hash');
};

userSchema.index({ role: 1, is_active: 1 });

export const User = mongoose.model('User', userSchema);
export default User;
