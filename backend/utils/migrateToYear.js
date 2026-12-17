import mongoose from 'mongoose';
import dotenv from 'dotenv';
dotenv.config();
import { ArchiveOrder } from '../models/ArchiveOrder.js';

async function run() {
  try {
    await mongoose.connect(process.env.MONGO_URI);
    console.log('✅ DB connected');

    // كل الأوامر الموجودة تحط لها fiscal_year = 2026
    const result = await ArchiveOrder.updateMany(
      { fiscal_year: { $exists: false } },
      { $set: { fiscal_year: 2026 } }
    );

    console.log(`✅ Updated ${result.modifiedCount} orders → fiscal_year = 2026`);

    const count = await ArchiveOrder.countDocuments({ fiscal_year: 2026 });
    console.log(`🗄️  Records with fiscal_year=2026: ${count}`);

    await mongoose.disconnect();
    process.exit(0);
  } catch (err) {
    console.error('❌ Fatal:', err.message);
    process.exit(1);
  }
}

run();