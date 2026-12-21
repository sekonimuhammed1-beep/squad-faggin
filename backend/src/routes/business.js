import { Router } from 'express';
import { getSupabase } from '../config.js';
import { sendSuccess } from '../lib/response.js';
import { ApiError, asyncHandler, unwrap } from '../lib/errors.js';
import { validateBusinessPayload } from '../lib/validate.js';
import { requireAuth, loadBusiness, loadBusinessOptional } from '../middleware/auth.js';

const router = Router();
router.use(requireAuth);

// GET /api/business — the caller's own business (null until onboarding completes)
router.get('/', loadBusinessOptional, asyncHandler(async (req, res) => {
  sendSuccess(res, req.business, { message: 'Business loaded' });
}));

// POST /api/business — create profile (409 if this user already has one)
router.post('/', asyncHandler(async (req, res) => {
  const supabase = getSupabase();
  const existing = await supabase.from('businesses').select('id').eq('owner_id', req.user.id).maybeSingle();
  if (existing.error) throw new ApiError(500, existing.error.message);
  if (existing.data) throw new ApiError(409, 'Business profile already exists for this user');

  const payload = validateBusinessPayload(req.body);
  const result = await supabase
    .from('businesses')
    .insert({ ...payload, owner_id: req.user.id })
    .select('*')
    .single();
  const business = unwrap(result, 'Failed to create business profile');
  sendSuccess(res, business, { status: 201, message: 'Business profile created' });
}));

// PUT /api/business — update own profile
router.put('/', loadBusiness, asyncHandler(async (req, res) => {
  const supabase = getSupabase();
  const payload = validateBusinessPayload(req.body, { partial: true });
  if (Object.keys(payload).length === 0) throw new ApiError(400, 'No updatable fields provided');

  const result = await supabase
    .from('businesses')
    .update(payload)
    .eq('id', req.business.id)
    .eq('owner_id', req.user.id)
    .select('*')
    .single();
  const business = unwrap(result, 'Failed to update business profile');
  sendSuccess(res, business, { message: 'Business profile updated' });
}));

export default router;
