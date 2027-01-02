import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import mongoose from 'mongoose';
import { connectDB } from './config/db.js';
import { notFound, errorHandler } from './middleware/errorHandler.js';

import authRoutes from './routes/auth.js';
import customersRoutes from './routes/customers.js';
import ordersRoutes from './routes/orders.js';
import productionRoutes from './routes/production.js';
import reportsRoutes from './routes/reports.js';
import archiveRoutes from './routes/archive.js';
import planningRoutes from './routes/planning.js';
import wasteRoutes from './routes/waste.js';
import pricingRoutes from './routes/pricing.js';
import importRoutes from './routes/importExcel.js';
import filmRecipesRoutes from './routes/filmRecipes.js';
import usersRoutes from './routes/users.js';
import notificationsRoutes from './routes/notifications.js';
import hrRoutes from './routes/hr.js';
import productionMgmtRoutes from './routes/productionMgmt.js';
import qualityRoutes from './routes/quality.js';
import itRoutes from './routes/it.js';

dotenv.config();

const app = express();

const allowedOrigins = (process.env.CORS_ORIGINS || '')
  .split(',')
  .map((o) => o.trim().replace(/\/+$/, ''))
  .filter(Boolean);

app.use(
  cors({
    origin: allowedOrigins.length > 0 ? allowedOrigins : true,
    credentials: true,
  })
);
app.use(express.json({ limit: '15mb' }));

// Root & Health check
app.get('/', (_req, res) => {
  res.json({ ok: true, service: 'ansar-erp-backend', health: '/api/health' });
});
app.get('/api/health', (req, res) => {
  const states = ['disconnected', 'connected', 'connecting', 'disconnecting'];
  res.json({
    ok: mongoose.connection.readyState === 1,
    service: 'ansar-erp-backend',
    timestamp: new Date().toISOString(),
    database: states[mongoose.connection.readyState] || 'unknown',
    db_name: mongoose.connection.name || null,
    version: '2.0.0',
  });
});

// Routes
app.use('/api/auth', authRoutes);
app.use('/api/customers', customersRoutes);
app.use('/api/orders', ordersRoutes);
app.use('/api/archive', archiveRoutes);
app.use('/api/production', productionRoutes);
app.use('/api/reports', reportsRoutes);
app.use('/api/planning', planningRoutes);
app.use('/api/waste', wasteRoutes);
app.use('/api/pricing', pricingRoutes);
app.use('/api/import', importRoutes);
app.use('/api/film-recipes', filmRecipesRoutes);
app.use('/api/users', usersRoutes);
app.use('/api/notifications', notificationsRoutes);
app.use('/api/hr', hrRoutes);
app.use('/api/prod-mgmt', productionMgmtRoutes);
app.use('/api/quality', qualityRoutes);
app.use('/api/it', itRoutes);

// 404 & Error
app.use(notFound);
app.use(errorHandler);

const PORT = process.env.PORT || 5000;

connectDB().then(() => {
  app.listen(PORT, () => {
    console.log(`\n🚀 Server running on http://localhost:${PORT}`);
    console.log(`📊 Health:     http://localhost:${PORT}/api/health`);
    console.log(`🔐 Auth:       POST http://localhost:${PORT}/api/auth/login`);
    console.log(`👥 Customers:  http://localhost:${PORT}/api/customers`);
    console.log(`📋 Orders:     http://localhost:${PORT}/api/orders`);
    console.log(`🏭 Production: http://localhost:${PORT}/api/production`);
    console.log(`🗓️  Planning:   http://localhost:${PORT}/api/planning`);
    console.log(`♻️  Waste:      http://localhost:${PORT}/api/waste`);
    console.log(`💰 Pricing:    http://localhost:${PORT}/api/pricing`);
    console.log(`📥 Import:     http://localhost:${PORT}/api/import`);
    console.log(`📊 Reports:    http://localhost:${PORT}/api/reports/dashboard\n`);
  });
});
