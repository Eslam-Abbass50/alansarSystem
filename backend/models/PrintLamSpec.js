import mongoose from 'mongoose';

const printLamSpecSchema = new mongoose.Schema(
  {
    order_id: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Order',
      required: true,
      unique: true,
    },
    // خامة الطباعة الأساسية
    print_substrate: { type: String, default: '' },
    print_sub_width: { type: String, default: '' },
    print_sub_thick: { type: String, default: '' },
    print_sub_qty_kg: { type: String, default: '' },
    print_sub_treatment: { type: String, default: '' }, // معالجة خامة الطباعة (كورونا / كيميائي)
    // التبطين 1
    lam1_substrate: { type: String, default: '' },
    lam1_width: { type: String, default: '' },
    lam1_thick: { type: String, default: '' },
    lam1_qty_kg: { type: String, default: '' },
    // التبطين 2
    lam2_substrate: { type: String, default: '' },
    lam2_width: { type: String, default: '' },
    lam2_thick: { type: String, default: '' },
    lam2_qty_kg: { type: String, default: '' },
    // الصمغ والكيماويات (من O.W.CENTER قسم التبطين)
    glue_type: { type: String, default: '' }, // مثل morchan
    resin_ratio: { type: String, default: '' }, // ريزن
    hardener_ratio: { type: String, default: '' }, // مثبت
    // الطباعة
    colors_count: { type: Number, default: null, min: 0, max: 12 },
    colors_count_text: { type: String, default: '' },
    ink_colors: { type: String, default: '' },
    print_surface: { type: String, enum: ['SURFACE', 'REVERSE', null], default: null },
    print_type_text: { type: String, default: '' }, // سطحي / عكسي / تحبيب
    unwind_direction: { type: String, default: '' },
    production_date_label: { type: String, default: '' }, // تاريخ الإنتاج+البيانات على الطباعة
    cylinder_circumference: { type: String, default: '' },
    repeat_length_count: { type: Number, default: null },
    repeat_width_count: { type: Number, default: null },
    photocell_spec: { type: String, default: '' },
    unit_width_cm: { type: String, default: '' }, // عرض الوحدة بالطباعة
    gear_teeth: { type: String, default: '' }, // الترس
    plate_thickness: { type: String, default: '' }, // سمك السريل
    anilox: { type: String, default: '' }, // انالوكس
    viscosity: { type: String, default: '' }, // لزوجة
    plate_status_or_date: { type: String, default: '' },
    print_target_roll_wt: { type: String, default: '' }, // وزن الرول في الطباعة
    print_core_weight_kg: { type: String, default: '' }, // وزن كور الطباعة
    print_notes: { type: String, default: '' },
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

export const PrintLamSpec = mongoose.model('PrintLamSpec', printLamSpecSchema);
export default PrintLamSpec;
