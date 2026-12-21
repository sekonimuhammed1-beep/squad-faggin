import { Router } from 'express';
import { getSupabase } from '../config.js';
import { sendSuccess } from '../lib/response.js';
import { asyncHandler, unwrap } from '../lib/errors.js';
import { requireAuth, loadBusiness } from '../middleware/auth.js';

const router = Router();
router.use(requireAuth, loadBusiness);

// GET /api/analytics/overview — one-row KPI dashboard per business (v_analytics_overview)
router.get('/overview', asyncHandler(async (req, res) => {
  const supabase = getSupabase();
  const result = await supabase
    .from('v_analytics_overview').select('*')
    .eq('business_id', req.business.id)
    .maybeSingle();
  const overview = unwrap(result, 'Failed to load analytics overview');
  sendSuccess(res, overview, { message: 'Analytics overview loaded' });
}));

// GET /api/analytics/sales-trends?from=&to= — daily series (v_daily_sales_trends)
router.get('/sales-trends', asyncHandler(async (req, res) => {
  const supabase = getSupabase();
  let query = supabase
    .from('v_daily_sales_trends').select('*')
    .eq('business_id', req.business.id)
    .order('sale_date', { ascending: true });
  if (req.query.from) query = query.gte('sale_date', req.query.from);
  if (req.query.to) query = query.lte('sale_date', req.query.to);
  const rows = unwrap(await query, 'Failed to load sales trends');
  sendSuccess(res, rows, { message: 'Sales trends loaded' });
}));

// GET /api/analytics/top-products?limit=10 — ranked by revenue (v_top_products)
router.get('/top-products', asyncHandler(async (req, res) => {
  const supabase = getSupabase();
  const limit = Math.min(Math.max(Number.parseInt(req.query.limit, 10) || 10, 1), 100);
  const rows = unwrap(await supabase
    .from('v_top_products').select('*')
    .eq('business_id', req.business.id)
    .order('revenue_rank', { ascending: true })
    .limit(limit), 'Failed to load top products');
  sendSuccess(res, rows, { message: 'Top products loaded' });
}));

// GET /api/analytics/stock-alerts — low/out-of-stock products (v_stock_alerts)
router.get('/stock-alerts', asyncHandler(async (req, res) => {
  const supabase = getSupabase();
  const rows = unwrap(await supabase
    .from('v_stock_alerts').select('*')
    .eq('business_id', req.business.id)
    .order('quantity_on_hand', { ascending: true }), 'Failed to load stock alerts');
  sendSuccess(res, rows, { message: 'Stock alerts loaded' });
}));

export default router;
