import mongoose from 'mongoose';

const notificationSchema = new mongoose.Schema(
  {
    actor_id: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    actor_name: { type: String, required: true, trim: true },
    actor_role: { type: String, default: '' },
    actor_role_label: { type: String, default: '' },
    category: {
      type: String,
      enum: ['ORDER', 'RECIPE', 'PLAN', 'DEPARTMENT', 'PRODUCTION', 'QUALITY', 'IT', 'WASTE', 'ARCHIVE', 'CUSTOMER', 'IMPORT', 'USER', 'HR', 'SYSTEM'],
      default: 'SYSTEM',
    },
    action: { type: String, default: 'UPDATE' }, // CREATE | UPDATE | DELETE | STATUS | SYNC | IMPORT
    title: { type: String, required: true, trim: true },
    message: { type: String, default: '', trim: true },
    target_path: { type: String, default: '/' },
    allowed_roles: { type: [String], default: ['FACTORY_GM'] },
    read_by: { type: [{ type: mongoose.Schema.Types.ObjectId, ref: 'User' }], default: [] },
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

notificationSchema.index({ created_at: -1 });
notificationSchema.index({ read_by: 1 });

export const Notification = mongoose.model('Notification', notificationSchema);
export default Notification;
