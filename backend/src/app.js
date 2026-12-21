import express from 'express';
import cors from 'cors';
import { config, isSupabaseConfigured } from './config.js';
import { sendSuccess, sendError } from './lib/response.js';
import { handleError } from './lib/errors.js';
import authRoutes from './routes/auth.js';
import businessRoutes from './routes/business.js';
import productRoutes from './routes/products.js';
import inventoryRoutes from './routes/inventory.js';
import salesRoutes from './routes/sales.js';
import purchaseRoutes from './routes/purchases.js';
import analyticsRoutes from './routes/analytics.js';
import aiRoutes from './routes/ai.js';

const app = express();

app.use(cors({ origin: config.frontendUrls, credentials: true }));
app.use(express.json({ limit: '1mb' }));

// Health check (roadmap Dev 2, Days 1–2). Also mounted at /health for platform probes.
const health = (req, res) => sendSuccess(res, {
  status: 'ok',
  service: 'squad-faggin-backend',
  database_configured: isSupabaseConfigured(),
  ai_configured: Boolean(config.aiServiceUrl),
}, { message: 'Backend is healthy' });
app.get('/api/health', health);
app.get('/health', health);

// API Contract v1.0 routes
app.use('/api/auth', authRoutes);
app.use('/api/business', businessRoutes);
app.use('/api/products', productRoutes);
app.use('/api/inventory', inventoryRoutes);
app.use('/api/sales', salesRoutes);
app.use('/api/purchases', purchaseRoutes);
app.use('/api/analytics', analyticsRoutes);
app.use('/api/ai', aiRoutes);

app.use((req, res) => sendError(res, 404, `Route not found: ${req.method} ${req.originalUrl}`));
app.use(handleError);

export default app;
