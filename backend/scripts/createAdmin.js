import mongoose from 'mongoose';
import dotenv from 'dotenv';
dotenv.config();
import { User } from '../models/User.js';

async function run() {
  try {
    await mongoose.connect(process.env.MONGO_URI);
    console.log('✅ DB connected');

    const username = process.argv[2] || 'admin';
    const password = process.argv[3] || 'Admin@1234';
    const fullName = process.argv[4] || 'System Administrator';

    const existing = await User.findOne({ username });
    if (existing) {
      console.log(`⚠️  User "${username}" already exists. Skipping.`);
      await mongoose.disconnect();
      return;
    }

    const user = await User.create({
      username,
      password_hash: password,
      full_name: fullName,
      role: 'ADMIN',
    });
    console.log('✅ Admin created:', { username: user.username, role: user.role });
    await mongoose.disconnect();
  } catch (err) {
    console.error('❌ Error:', err.message);
    process.exit(1);
  }
}

run();