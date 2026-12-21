import { Router } from 'express';
import { getSupabase } from '../config.js';
import { sendSuccess } from '../lib/response.js';
import { ApiError, asyncHandler, unwrap } from '../lib/errors.js';
import { validateSaleItems, validatePayment, optionalString, requireUuid, parsePagination } from '../lib/validate.js';
import { requireAuth, loadBusiness } from '../middleware/auth.js';
import { attachItems } from '../lib/stitch.js';

const router = Router();
router.use(requireAuth, loadBusiness);

function idempotencyKey(req) {
  const key = req.get('Idempotency-Key') || req.body?.idempotency_key;
  return typeof key === 'string' && key.trim() !== '' ? key.trim() : null;
}

// GET /api/sales
router.get('/', asyncHandler(async (req, res) => {
  const supabase = getSupabase();
  const { limit, offset } = parsePagination(req.query);
  let query = supabase
    .from('sales').select('*')
    .eq('business_id', req.business.id)
    .order('sold_at', { ascending: false })
    .range(offset, offset + limit - 1);
  if (req.query.from) query = query.gte('sold_at', req.query.from);
  if (req.query.to) query = query.lte('sold_at', req.query.to);

  const rows = unwrap(await query, 'Failed to load sales');
  sendSuccess(res, await attachItems(supabase, rows, 'sale_items', 'sale_id'), { message: 'Sales loaded' });
}));

// POST /api/sales — atomic via record_sale() RPC (stock deduction + ledger in one transaction).
// Client-sent unit_cost is stripped by validateSaleItems (trusted DB cost only).
// Idempotency: send header `Idempotency-Key: <uuid>` (or body idempotency_key) and reuse it on retries.
router.post('/', asyncHandler(async (req, res) => {
  const supabase = getSupabase();
  const items = validateSaleItems(req.body);
  const { paymentMethod, paymentStatus } = validatePayment(req.body);

  const { data, error } = await supabase.rpc('record_sale', {
    p_business_id: req.business.id,
    p_items: items,
    p_payment_method: paymentMethod,
    p_payment_status: paymentStatus,
    p_customer_name: optionalString(req.body?.customer_name, 'customer_name', { max: 200 }) ?? null,
    p_note: optionalString(req.body?.note, 'note') ?? null,
    p_idempotency_key: idempotencyKey(req),
    p_sold_at: req.body?.sold_at ?? undefined,
  });
  if (error) throw error;

  const result = await supabase
    .from('sales').select('*')
    .eq('id', data.sale_id).eq('business_id', req.business.id)
    .single();
  const sale = unwrap(result, 'Failed to load created sale');
  const [withItems] = await attachItems(supabase, [sale], 'sale_items', 'sale_id');
  sendSuccess(res, withItems, {
    status: data.idempotent_replay ? 200 : 201,
    message: data.idempotent_replay ? 'Sale already recorded (idempotent replay)' : 'Sale recorded',
  });
}));

// GET /api/sales/:id
router.get('/:id', asyncHandler(async (req, res) => {
  const supabase = getSupabase();
  const id = requireUuid(req.params.id, 'id');
  const result = await supabase
    .from('sales').select('*')
    .eq('id', id).eq('business_id', req.business.id)
    .maybeSingle();
  const sale = unwrap(result, 'Failed to load sale');
  if (!sale) throw new ApiError(404, 'Sale not found');
  const [withItems] = await attachItems(supabase, [sale], 'sale_items', 'sale_id');
  sendSuccess(res, withItems, { message: 'Sale loaded' });
}));

export default router;
