
import { getSupabase, getAuthClient } from '../config.js';
import { ApiError, asyncHandler, unwrap } from '../lib/errors.js';

/** Verify Supabase access token from the Authorization header. */
export const requireAuth = asyncHandler(async (req, res, next) => {
  const header = req.get('Authorization') || '';
  const [scheme, token] = header.split(' ');

  if (scheme !== 'Bearer' || !token) {
    throw new ApiError(401, 'Authorization: Bearer <access_token> is required');
  }

  const { data, error } = await getAuthClient().auth.getUser(token);

  if (error || !data?.user) {
    throw new ApiError(401, 'Invalid or expired access token');
  }

  req.user = {
    id: data.user.id,
    email: data.user.email,
    full_name: data.user.user_metadata?.full_name ?? null,
  };

  req.accessToken = token;
  next();
});

/** Look up the caller's business using their verified owner ID. */
export async function fetchBusinessByOwner(userId) {
  const supabase = getSupabase();

  const result = await supabase
    .from('businesses')
    .select('*')
    .eq('owner_id', userId)
    .maybeSingle();

  return unwrap(result, 'Failed to load business profile');
}

/** Require an existing business profile. */
export const loadBusiness = asyncHandler(async (req, res, next) => {
  const business = await fetchBusinessByOwner(req.user.id);

  if (!business) {
    throw new ApiError(404, 'Business profile not set up yet');
  }

  req.business = business;
  next();
});

/** Attach business if present, without failing. */
export const loadBusinessOptional = asyncHandler(async (req, res, next) => {
  req.business = await fetchBusinessByOwner(req.user.id);
  next();
});
