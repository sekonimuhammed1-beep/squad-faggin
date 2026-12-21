import { Router } from 'express';
import { getSupabase } from '../config.js';
import { sendSuccess } from '../lib/response.js';
import { ApiError, asyncHandler, unwrap } from '../lib/errors.js';
import { validatePurchaseItems, validatePayment, optionalString, requireUuid, parsePagination } from '../lib/validate.js';
import { requireAuth, loadBusiness } from '../middleware/auth.js';
import { attachItems } from '../lib/stitch.js';

const router = Router();
router.use(requireAuth, loadBusiness);

function idempotencyKey(req) {
  const key = req.get('Idempotency-Key') || req.body?.idempotency_key;
  return typeof key === 'string' && key.trim() !== '' ? key.trim() : null;
}

// GET /api/purchases
router.get('/', asyncHandler(async (req, res) => {
  const supabase = getSupabase();
  const { limit, offset } = parsePagination(req.query);
  const result = await supabase
    .from('purchases').select('*')
    .eq('business_id', req.business.id)
    .order('purchased_at', { ascending: false })
    .range(offset, offset + limit - 1);
  const rows = unwrap(result, 'Failed to load purchases');
  sendSuccess(res, await attachItems(supabase, rows, 'purchase_items', 'purchase_id'), { message: 'Purchases loaded' });
}));

// POST /api/purchases — atomic via record_purchase() RPC (stock in + weighted-average
// cost + ledger). Send `Idempotency-Key` header and reuse it on retries.
router.post('/', asyncHandler(async (req, res) => {
  const supabase = getSupabase();
  const items = validatePurchaseItems(req.body);
  const { paymentMethod, paymentStatus } = validatePayment(req.body);

  const { data, error } = await supabase.rpc('record_purchase', {
    p_business_id: req.business.id,
    p_items: items,
    p_supplier_id: req.body?.supplier_id ? requireUuid(req.body.supplier_id, 'supplier_id') : null,
    p_supplier_name: optionalString(req.body?.supplier_name, 'supplier_name', { max: 200 }) ?? null,
    p_payment_method: paymentMethod,
    p_payment_status: paymentStatus,
    p_note: optionalString(req.body?.note, 'note') ?? null,
    p_idempotency_key: idempotencyKey(req),
    p_purchased_at: req.body?.purchased_at ?? undefined,
  });
  if (error) throw error;

  const result = await supabase
    .from('purchases').select('*')
    .eq('id', data.purchase_id).eq('business_id', req.business.id)
    .single();
  const purchase = unwrap(result, 'Failed to load created purchase');
  const [withItems] = await attachItems(supabase, [purchase], 'purchase_items', 'purchase_id');
  sendSuccess(res, withItems, {
    status: data.idempotent_replay ? 200 : 201,
    message: data.idempotent_replay ? 'Purchase already recorded (idempotent replay)' : 'Purchase recorded',
  });
}));

export default router;
