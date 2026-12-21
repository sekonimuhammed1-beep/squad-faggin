import { Router } from 'express';
import { getSupabase } from '../config.js';
import { sendSuccess } from '../lib/response.js';
import { ApiError, asyncHandler, unwrap } from '../lib/errors.js';
import { validateProductPayload, parsePagination, requireUuid } from '../lib/validate.js';
import { requireAuth, loadBusiness } from '../middleware/auth.js';
import { attachInventory } from '../lib/stitch.js';

const router = Router();
router.use(requireAuth, loadBusiness);

// GET /api/products?search=&category=&is_active=true&limit=&offset=
router.get('/', asyncHandler(async (req, res) => {
  const supabase = getSupabase();
  const { limit, offset } = parsePagination(req.query);
  let query = supabase
    .from('products')
    .select('*')
    .eq('business_id', req.business.id)
    .order('created_at', { ascending: false })
    .range(offset, offset + limit - 1);

  if (req.query.category) query = query.eq('category', req.query.category);
  if (req.query.is_active !== undefined) query = query.eq('is_active', req.query.is_active === 'true');
  if (req.query.search) query = query.ilike('name', `%${req.query.search}%`);

  const products = unwrap(await query, 'Failed to load products');
  sendSuccess(res, await attachInventory(supabase, products), { message: 'Products loaded' });
}));

// POST /api/products — inventory row is auto-created by DB trigger (stock starts at 0;
// add opening stock via Purchases or an inventory adjustment)
router.post('/', asyncHandler(async (req, res) => {
  const supabase = getSupabase();
  const payload = validateProductPayload(req.body);
  const result = await supabase
    .from('products')
    .insert({ ...payload, business_id: req.business.id, owner_id: req.user.id })
    .select('*')
    .single();
  const product = unwrap(result, 'Failed to create product');
  const [withStock] = await attachInventory(supabase, [product]);
  sendSuccess(res, withStock, { status: 201, message: 'Product created' });
}));

// GET /api/products/:id
router.get('/:id', asyncHandler(async (req, res) => {
  const supabase = getSupabase();
  const id = requireUuid(req.params.id, 'id');
  const result = await supabase
    .from('products').select('*')
    .eq('id', id).eq('business_id', req.business.id)
    .maybeSingle();
  const product = unwrap(result, 'Failed to load product');
  if (!product) throw new ApiError(404, 'Product not found');
  const [withStock] = await attachInventory(supabase, [product]);
  sendSuccess(res, withStock, { message: 'Product loaded' });
}));

// PUT /api/products/:id
router.put('/:id', asyncHandler(async (req, res) => {
  const supabase = getSupabase();
  const id = requireUuid(req.params.id, 'id');
  const payload = validateProductPayload(req.body, { partial: true });
  if (Object.keys(payload).length === 0) throw new ApiError(400, 'No updatable fields provided');

  const result = await supabase
    .from('products').update(payload)
    .eq('id', id).eq('business_id', req.business.id)
    .select('*').single();
  const product = unwrap(result, 'Failed to update product');
  const [withStock] = await attachInventory(supabase, [product]);
  sendSuccess(res, withStock, { message: 'Product updated' });
}));

// DELETE /api/products/:id — soft delete (preserves sales/ledger history)
router.delete('/:id', asyncHandler(async (req, res) => {
  const supabase = getSupabase();
  const id = requireUuid(req.params.id, 'id');
  const result = await supabase
    .from('products').update({ is_active: false })
    .eq('id', id).eq('business_id', req.business.id)
    .select('*').maybeSingle();
  const product = unwrap(result, 'Failed to delete product');
  if (!product) throw new ApiError(404, 'Product not found');
  sendSuccess(res, { id: product.id, is_active: false }, { message: 'Product deleted' });
}));

export default router;
