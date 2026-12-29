
import { Router } from 'express';
import rateLimit from 'express-rate-limit';
import { config, getSupabase } from '../config.js';
import { sendSuccess } from '../lib/response.js';
import { ApiError, asyncHandler, unwrap } from '../lib/errors.js';
import { requiredString } from '../lib/validate.js';
import { requireAuth, loadBusiness } from '../middleware/auth.js';

const router = Router();

router.use(requireAuth, loadBusiness);

// Rate-limit AI requests: 60 requests per 15 minutes per IP.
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
 * Internal proxy to the FastAPI AI service.
 * The internal key is never exposed to the frontend.
 */
async function callAiService(path, {
  method = 'POST',
  body,
  query,
} = {}) {
  if (!config.aiServiceUrl || !config.aiInternalKey) {
    console.error('[AI Proxy] AI_SERVICE_URL or AI_INTERNAL_KEY is missing');
    return null;
  }

  const baseUrl = config.aiServiceUrl.replace(/\/+$/, '');
  const url = new URL(`${baseUrl}/ai/${path.replace(/^\/+/, '')}`);

  if (query) {
    for (const [key, value] of Object.entries(query)) {
      if (value !== undefined && value !== null && value !== '') {
        url.searchParams.set(key, String(value));
      }
    }
  }

  const controller = new AbortController();

  // Allow enough time for Gemini to generate a response.
  const timeoutMs = Math.max(
    Number(config.aiTimeoutMs) || 60000,
    60000
  );

  const timeout = setTimeout(() => {
    controller.abort();
  }, timeoutMs);

  try {
    const options = {
      method,
      headers: {
        'x-internal-key': config.aiInternalKey,
        Accept: 'application/json',
      },
      signal: controller.signal,
    };

    if (method !== 'GET' && body !== undefined) {
      options.headers['Content-Type'] = 'application/json';
      options.body = JSON.stringify(body);
    }

    console.info(`[AI Proxy] ${method} ${url.pathname}`);

    const response = await fetch(url, options);

    const responseText = await response.text();

    if (!response.ok) {
      console.error(
        `[AI Proxy] FastAPI returned HTTP ${response.status}:`,
        responseText.slice(0, 1000)
      );

      return null;
    }

    try {
      return JSON.parse(responseText);
    } catch {
      console.error('[AI Proxy] FastAPI returned invalid JSON');
      return null;
    }
  } catch (error) {
    if (error.name === 'AbortError') {
      console.error(
        `[AI Proxy] Request timed out after ${timeoutMs}ms`
      );
    } else {
      console.error('[AI Proxy] Connection failed:', error.message);
    }

    return null;
  } finally {
    clearTimeout(timeout);
  }
}


// POST /api/ai/ask
router.post('/ask', asyncHandler(async (req, res) => {
  const question = requiredString(
    req.body?.question ?? req.body?.message,
    'question',
    { max: 2000 }
  );

  const answer = await callAiService('ask', {
    method: 'POST',
    body: {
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

  return sendSuccess(res, answer, {
    message: 'AI response generated',
  });
}));


// GET /api/ai/insights
router.get('/insights', asyncHandler(async (req, res) => {
  const ai = await callAiService('insights', {
    method: 'GET',
    query: {
      business_id: req.business.id,
      user_id: req.user.id,
    },
  });

  if (ai) {
    return sendSuccess(res, ai, {
      message: 'AI insights loaded',
    });
  }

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
      message: `Revenue (last 30 days): ${overview.revenue_last_30d} ${overview.currency}. Gross profit: ${overview.gross_profit_last_30d} ${overview.currency}.`,
    });
  }

  for (const alert of alerts || []) {
    insights.push({
      type: 'stock_alert',
      message: `${alert.product_name} is ${alert.stock_status === 'out_of_stock' ? 'out of stock' : 'low on stock'} (${alert.quantity_on_hand} left, reorder level ${alert.reorder_level}).`,
    });
  }

  return sendSuccess(
    res,
    {
      insights,
      source: 'database_fallback',
    },
    {
      message: 'Insights loaded (database fallback)',
    }
  );
}));


// GET /api/ai/restock-recommendations
router.get('/restock-recommendations', asyncHandler(async (req, res) => {
  const ai = await callAiService('restock-recommendations', {
    method: 'GET',
    query: {
      business_id: req.business.id,
    },
  });

  if (ai) {
    return sendSuccess(res, ai, {
      message: 'AI restock recommendations loaded',
    });
  }

  const supabase = getSupabase();

  const rows = unwrap(
    await supabase
      .from('v_restock_recommendations')
      .select('*')
      .eq('business_id', req.business.id)
      .order('days_of_cover_last_30d', {
        ascending: true,
        nullsFirst: false,
      }),
    'Failed to load restock recommendations'
  );

  return sendSuccess(res, rows, {
    message: 'Restock recommendations loaded',
  });
}));

export default router;
