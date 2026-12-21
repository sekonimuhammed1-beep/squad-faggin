import { Router } from 'express';
import { getSupabase } from '../config.js';
import { sendSuccess } from '../lib/response.js';
import { ApiError, asyncHandler, unwrap } from '../lib/errors.js';
import { parsePagination, requireUuid, requiredString, optionalString, toFiniteNumber } from '../lib/validate.js';
import { requireAuth, loadBusiness } from '../middleware/auth.js';
import { attachProducts } from '../lib/stitch.js';

const router = Router();
router.use(requireAuth, loadBusiness);

// GET /api/inventory — current stock for every product in this business
router.get('/', asyncHandler(async (req, res) => {
  const supabase = getSupabase();
  const { limit, offset } = parsePagination(req.query);
  let query = supabase
    .from('inventory').select('*')
    .eq('business_id', req.business.id)
    .order('updated_at', { ascending: false })
    .range(offset, offset + limit - 1);
  if (req.query.product_id) query = query.eq('product_id', requireUuid(req.query.product_id, 'product_id'));

  const rows = unwrap(await query, 'Failed to load inventory');
  sendSuccess(res, await attachProducts(supabase, rows), { message: 'Inventory loaded' });
}));

// GET /api/inventory/movements?product_id= — ledger history (movement history screen)
router.get('/movements', asyncHandler(async (req, res) => {
  const supabase = getSupabase();
  const { limit, offset } = parsePagination(req.query);
  let query = supabase
    .from('v_inventory_movements').select('*')
    .eq('business_id', req.business.id)
    .order('created_at', { ascending: false })
    .range(offset, offset + limit - 1);
  if (req.query.product_id) query = query.eq('product_id', requireUuid(req.query.product_id, 'product_id'));

  const rows = unwrap(await query, 'Failed to load stock movements');
  sendSuccess(res, rows, { message: 'Stock movements loaded' });
}));

// POST /api/inventory/adjustments — exactly one of quantity_change / new_quantity, reason required
router.post('/adjustments', asyncHandler(async (req, res) => {
  const supabase = getSupabase();
  const productId = requireUuid(req.body?.product_id, 'product_id');
  const hasChange = req.body?.quantity_change !== undefined && req.body?.quantity_change !== null;
  const hasNewQty = req.body?.new_quantity !== undefined && req.body?.new_quantity !== null;
  if (hasChange === hasNewQty) {
    throw new ApiError(400, 'Provide exactly one of quantity_change or new_quantity');
  }
  const reason = requiredString(req.body?.reason, 'reason', { max: 500 });
  const adjustmentType = req.body?.adjustment_type ?? 'adjustment';
  if (!['increase', 'decrease', 'stocktake', 'correction', 'adjustment'].includes(adjustmentType)) {
    throw new ApiError(400, 'adjustment_type is invalid');
  }

  const quantityChange = hasChange ? toFiniteNumber(req.body.quantity_change, 'quantity_change') : null;
  const newQuantity = hasNewQty ? toFiniteNumber(req.body.new_quantity, 'new_quantity') : null;
  if (newQuantity !== null && newQuantity < 0) throw new ApiError(400, 'new_quantity cannot be negative');

  const { data, error } = await supabase.rpc('adjust_stock', {
    p_business_id: req.business.id,
    p_product_id: productId,
    p_quantity_change: quantityChange,
    p_new_quantity: newQuantity,
    p_reason: reason,
    p_note: optionalString(req.body?.note, 'note') ?? null,
    p_adjustment_type: adjustmentType,
  });
  if (error) throw error;

  sendSuccess(res, data, { status: 201, message: 'Stock adjustment recorded' });
}));

export default router;
