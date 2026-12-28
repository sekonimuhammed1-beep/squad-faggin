
import { Router } from 'express';
import rateLimit from 'express-rate-limit';
import { config, getSupabase } from '../config.js';
import { sendSuccess } from '../lib/response.js';
import { ApiError, asyncHandler, unwrap } from '../lib/errors.js';
import { requiredString } from '../lib/validate.js';
import { requireAuth, loadBusiness } from '../middleware/auth.js';

const router = Router();

router.use(requireAuth, loadBusiness);

// Rate-limit the assistant: 60 requests per 15 minutes per IP.
router.use(rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 60,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    success: false,
    message: 'Too many AI requests. Please wait a moment and try again.',
  },
}));

/**
 * Internal call to the FastAPI AI service.
 * Never exposed directly to the browser.
 *
 * Business ID comes from the authenticated business context,
 * not from user-submitted request data.
 */
async function callAiService(path, {
  method = 'POST',
  payload = {},
  query = {},
} = {}) {
  if (!config.aiServiceUrl) return null;

  const controller = new AbortController();

  const timeout = setTimeout(
    () => controller.abort(),
    config.aiTimeoutMs
  );

  try {
    const url = new URL(`${config.aiServiceUrl}${path}`);

    // GET requests send parameters through the query string.
    if (method === 'GET') {
      Object.entries(query).forEach(([key, value]) => {
        if (value !== undefined && value !== null) {
          url.searchParams.set(key, String(value));
        }
      });
    }

    const response = await fetch(url, {
      method,

      headers: {
        ...(method === 'POST'
          ? { 'Content-Type': 'application/json' }
          : {}),

        ...(config.aiInternalKey
          ? { 'x-internal-key': config.aiInternalKey }
          : {}),
      },

      ...(method === 'POST'
        ? { body: JSON.stringify(payload) }
        : {}),

      signal: controller.signal,
    });

    if (!response.ok) {
      return null;
    }

    return await response.json();

  } catch {
    // AI unavailable or timeout.
    // The caller handles the fallback.
    return null;

  } finally {
    clearTimeout(timeout);
  }
}

// --------------------------------------------------
// POST /api/ai/ask
// --------------------------------------------------

router.post('/ask', asyncHandler(async (req, res) => {
  const question = requiredString(
    req.body?.question ?? req.body?.message,
    'question',
    { max: 2000 }
  );

  const answer = await callAiService('/ask', {
    method: 'POST',

    payload: {
      business_id: req.business.id,
      user_id: req.user.id,
      question,
    },
  });

  if (!answer) {
    throw new ApiError(
      503,
      'AI assistant is temporarily unavailable'
    );
  }

  sendSuccess(
    res,
    answer,
    { message: 'AI response generated' }
  );
}));

// --------------------------------------------------
// GET /api/ai/insights
// AI insights with deterministic database fallback.
// --------------------------------------------------

router.get('/insights', asyncHandler(async (req, res) => {
  const ai = await callAiService('/insights', {
    method: 'GET',

    query: {
      business_id: req.business.id,
      user_id: req.user.id,
    },
  });

  if (ai) {
    return sendSuccess(
      res,
      ai,
      { message: 'AI insights loaded' }
    );
  }

  // Database fallback when AI is unavailable.
  const supabase = getSupabase();

  const overview = unwrap(
    await supabase
      .from('v_analytics_overview')
      .select('*')
      .eq('business_id', req.business.id)
      .maybeSingle(),
    'Failed to load insights'
  );

  const alerts = unwrap(
    await supabase
      .from('v_stock_alerts')
      .select('*')
      .eq('business_id', req.business.id)
      .order('quantity_on_hand', { ascending: true })
      .limit(5),
    'Failed to load insights'
  );

  const insights = [];

  if (overview) {
    insights.push({
      type: 'revenue',

      message:
        `Revenue (last 30 days): ${overview.revenue_last_30d} ${overview.currency}. ` +
        `Gross profit: ${overview.gross_profit_last_30d}.`,
    });
  }

  for (const alert of alerts || []) {
    insights.push({
      type: 'stock_alert',

      message:
        `${alert.product_name} is ${
          alert.stock_status === 'out_of_stock'
            ? 'out of stock'
            : 'low on stock'
        } (${alert.quantity_on_hand} left, ` +
        `reorder level ${alert.reorder_level}).`,
    });
  }

  return sendSuccess(
    res,
    {
      insights,
      source: 'database_fallback',
    },
    {
      message:
        'Insights loaded (AI unavailable, showing database summary)',
    }
  );
}));

// --------------------------------------------------
// GET /api/ai/restock-recommendations
// Deterministic recommendations from the database view.
// --------------------------------------------------

router.get(
  '/restock-recommendations',
  asyncHandler(async (req, res) => {
    const supabase = getSupabase();

    const rows = unwrap(
      await supabase
        .from('v_restock_recommendations')
        .select('*')
        .eq('business_id', req.business.id)
        .order(
          'days_of_cover_last_30d',
          {
            ascending: true,
            nullsFirst: false,
          }
        ),
      'Failed to load restock recommendations'
    );

    sendSuccess(
      res,
      rows,
      { message: 'Restock recommendations loaded' }
    );
  })
);

export default router;
