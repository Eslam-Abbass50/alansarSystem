import mongoose from 'mongoose';

const itTicketSchema = new mongoose.Schema(
  {
    ticket_no: { type: String, required: true, unique: true, trim: true },
    title: { type: String, required: true, trim: true },
    category: {
      type: String,
      enum: ['HARDWARE', 'SOFTWARE', 'NETWORK', 'PRINTER', 'CCTV', 'BIOMETRIC', 'ERP_SYSTEM', 'ACCESS', 'OTHER'],
      default: 'HARDWARE',
    },
    priority: {
      type: String,
      enum: ['LOW', 'MEDIUM', 'HIGH', 'CRITICAL'],
      default: 'MEDIUM',
      index: true,
    },
    status: {
      type: String,
      enum: ['OPEN', 'IN_PROGRESS', 'WAITING_PARTS', 'RESOLVED', 'CLOSED'],
      default: 'OPEN',
      index: true,
    },
    reported_by_name: { type: String, default: '', trim: true },
    department: { type: String, default: '', trim: true },
    asset_id: { type: mongoose.Schema.Types.ObjectId, ref: 'ItAsset', default: null },
    assigned_to_name: { type: String, default: '', trim: true },
    description: { type: String, default: '', trim: true },
    resolution_notes: { type: String, default: '', trim: true },
    resolved_at: { type: Date, default: null },
    created_by: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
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

export const ItTicket = mongoose.model('ItTicket', itTicketSchema);
export default ItTicket;
