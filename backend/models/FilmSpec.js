import mongoose from 'mongoose';

const filmSpecSchema = new mongoose.Schema(
  {
    order_id: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Order',
      required: true,
      unique: true,
    },
    pe_qty_kg: { type: Number, default: null }, // الكمية المطلوبة من البولي إيثيلين (سنتر)
    pe_qty_text: { type: String, default: '' },
    material_type: {
      type: String,
      default: 'LDPE',
    },
    width_spec: { type: String, default: '' }, // مثل "7/7/26" أو "77سم سليتر فرده واحده"
    length_cm: { type: Number, default: null },
    length_text: { type: String, default: '' }, // مثل "رول"
    thickness_micron: { type: Number, default: null },
    thickness_text: { type: String, default: '' }, // مثل "20-22"
    sample_weight_g: { type: Number, default: null },
    sample_weight_text: { type: String, default: '' },
    film_color: { type: String, default: '' },
    corona_treatment: { type: String, enum: ['NONE', 'ONE_SIDE', 'BOTH_SIDES', 'CUSTOM'], default: 'NONE' },
    treatment_text: { type: String, default: '' },
    target_meters: { type: Number, default: null }, // الطول المتري للفيلم
    film_roll_weight: { type: String, default: '' }, // وزن رول الفيلم
    film_core_weight: { type: String, default: '' }, // وزن كور الفيلم
    raw_materials_weights: { type: String, default: '' }, // أوزان الخامات
    // الطبقات الثلاث
    outer_recipe: { type: String, default: '' },
    outer_batches: { type: String, default: '' },
    outer_feed_ratio: { type: String, default: '' },
    mid_recipe: { type: String, default: '' },
    mid_batches: { type: String, default: '' },
    mid_feed_ratio: { type: String, default: '' },
    inner_recipe: { type: String, default: '' },
    inner_batches: { type: String, default: '' },
    inner_feed_ratio: { type: String, default: '' },
    film_notes: { type: String, default: '' },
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

export const FilmSpec = mongoose.model('FilmSpec', filmSpecSchema);
export default FilmSpec;
