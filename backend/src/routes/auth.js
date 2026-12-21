import { Router } from 'express';
import { getSupabase, getAuthClient } from '../config.js';
import { sendSuccess } from '../lib/response.js';
import { ApiError, asyncHandler } from '../lib/errors.js';
import { requiredString } from '../lib/validate.js';
import { requireAuth, loadBusinessOptional } from '../middleware/auth.js';

const router = Router();

function publicUser(user) {
  return user ? { id: user.id, email: user.email } : null;
}

// POST /api/auth/register — Supabase Auth sign-up (business profile is created separately)
router.post('/register', asyncHandler(async (req, res) => {
  const email = requiredString(req.body?.email, 'email', { max: 254 }).toLowerCase();
  const password = requiredString(req.body?.password, 'password', { max: 200 });
  if (password.length < 6) throw new ApiError(400, 'password must be at least 6 characters');

  const { data, error } = await getAuthClient().auth.signUp({ email, password });
  if (error) throw new ApiError(400, error.message);

  sendSuccess(res, {
    user: publicUser(data.user),
    access_token: data.session?.access_token ?? null,
    refresh_token: data.session?.refresh_token ?? null,
    needs_email_confirmation: !data.session,
  }, { status: 201, message: 'Registration successful. Set up your business profile next.' });
}));

// POST /api/auth/login
router.post('/login', asyncHandler(async (req, res) => {
  const email = requiredString(req.body?.email, 'email', { max: 254 }).toLowerCase();
  const password = requiredString(req.body?.password, 'password', { max: 200 });

  const { data, error } = await getAuthClient().auth.signInWithPassword({ email, password });
  if (error) throw new ApiError(401, 'Invalid email or password');

  sendSuccess(res, {
    user: publicUser(data.user),
    access_token: data.session.access_token,
    refresh_token: data.session.refresh_token,
    expires_at: data.session.expires_at,
  }, { message: 'Login successful' });
}));

// POST /api/auth/logout — invalidate the session server-side when possible;
// the client must also discard its tokens (JWTs are stateless until expiry/revocation).
router.post('/logout', requireAuth, asyncHandler(async (req, res) => {
  try {
    await getSupabase().auth.admin.signOut(req.accessToken);
  } catch {
    // Token may already be invalid/expired — logout still succeeds from the client's view.
  }
  sendSuccess(res, {}, { message: 'Logged out successfully' });
}));

// GET /api/auth/me
router.get('/me', requireAuth, loadBusinessOptional, asyncHandler(async (req, res) => {
  sendSuccess(res, { user: req.user, business: req.business }, { message: 'Authenticated user loaded' });
}));

export default router;
