import { Router } from 'express';
import rateLimit from 'express-rate-limit';
import { config, getSupabase } from '../config.js';
import { sendSuccess } from '../lib/response.js';
import { ApiError, asyncHandler, unwrap } from '../lib/errors.js';
import { requiredString } from '../lib/validate.js';
import { requireAuth, loadBusiness } from '../middleware/auth.js';

const router = Router();
router.use(requireAuth, loadBusiness);

// Rate-limit the assistant (roadmap Dev 2, Days 7–8): 60 requests / 15 min per IP.
router.use(rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 60,
  standardHeaders: true,
  legacyHeaders: false,
  message: { success: false, message: 'Too many AI requests. Please wait a moment and try again.' },
}));

/**
 * Internal call to the FastAPI AI service (never exposed to the browser).
 * The AI service reads verified data via its SELECT-only role and must
 * filter by the business_id we pass here — which came from the verified
 * JWT lookup in loadBusiness, never from the user's message.
 */
async function callAiService(path, payload) {
  if (!config.aiServiceUrl) return null;
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), config.aiTimeoutMs);
  try {
    const res = await fetch(`${config.aiServiceUrl}${path}`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...(config.aiInternalKey ? { 'x-internal-key': config.aiInternalKey } : {}),
      },
      body: JSON.stringify(payload),
      signal: controller.signal,
    });
    if (!res.ok) return null;
    return await res.json();
  } catch {
    return null; // AI down/timeout → caller falls back (template/DB data) or 503
  } finally {
    clearTimeout(timeout);
  }
}

// POST /api/ai/ask — proxy to the AI assistant; 503 if the AI service is unavailable
router.post('/ask', asyncHandler(async (req, res) => {
  const question = requiredString(req.body?.question ?? req.body?.message, 'question', { max: 2000 });
  const answer = await callAiService('/ask', {
    business_id: req.business.id,
    user_id: req.user.id,
    question,
  });
  if (!answer) throw new ApiError(503, 'AI assistant is temporarily unavailable');
  sendSuccess(res, answer, { message: 'AI response generated' });
}));

// GET /api/ai/insights — AI insights when available, deterministic DB summary otherwise
// (the app must keep working with AI off — roadmap G1/G2 requirement)
router.get('/insights', asyncHandler(async (req, res) => {
  const ai = await callAiService('/insights', { business_id: req.business.id, user_id: req.user.id });
  if (ai) return sendSuccess(res, ai, { message: 'AI insights loaded' });

  const supabase = getSupabase();
  const overview = unwrap(await supabase
    .from('v_analytics_overview').select('*')
    .eq('business_id', req.business.id).maybeSingle(), 'Failed to load insights');
  const alerts = unwrap(await supabase
    .from('v_stock_alerts').select('*')
    .eq('business_id', req.business.id)
    .order('quantity_on_hand', { ascending: true })
    .limit(5), 'Failed to load insights');

  const insights = [];
  if (overview) {
    insights.push({
      type: 'revenue',
      message: `Revenue (last 30 days): ${overview.revenue_last_30d} ${overview.currency}. Gross profit: ${overview.gross_profit_last_30d}.`,
    });
  }
  for (const a of alerts || []) {
    insights.push({
      type: 'stock_alert',
      message: `${a.product_name} is ${a.stock_status === 'out_of_stock' ? 'out of stock' : 'low on stock'} (${a.quantity_on_hand} left, reorder level ${a.reorder_level}).`,
    });
  }
  return sendSuccess(res, { insights, source: 'database_fallback' }, { message: 'Insights loaded (AI unavailable, showing database summary)' });
}));

// GET /api/ai/restock-recommendations — deterministic, straight from the restock view
router.get('/restock-recommendations', asyncHandler(async (req, res) => {
  const supabase = getSupabase();
  const rows = unwrap(await supabase
    .from('v_restock_recommendations').select('*')
    .eq('business_id', req.business.id)
    .order('days_of_cover_last_30d', { ascending: true, nullsFirst: false }), 'Failed to load restock recommendations');
  sendSuccess(res, rows, { message: 'Restock recommendations loaded' });
}));

export default router;
