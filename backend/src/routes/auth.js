
import { Router } from 'express';
import { getSupabase, getAuthClient } from '../config.js';
import { sendSuccess } from '../lib/response.js';
import { ApiError, asyncHandler } from '../lib/errors.js';
import { requiredString } from '../lib/validate.js';
import { requireAuth, loadBusinessOptional } from '../middleware/auth.js';

const router = Router();

function publicUser(user) {
  return user
    ? {
        id: user.id,
        email: user.email,
        full_name: user.user_metadata?.full_name ?? null,
      }
    : null;
}

// POST /api/auth/register
router.post('/register', asyncHandler(async (req, res) => {
  const fullName = requiredString(
    req.body?.full_name,
    'full_name',
    { max: 120 }
  ).trim();

  if (fullName.length < 2) {
    throw new ApiError(400, 'Full name must be at least 2 characters');
  }

  const email = requiredString(
    req.body?.email,
    'email',
    { max: 254 }
  ).toLowerCase();

  const password = requiredString(
    req.body?.password,
    'password',
    { max: 200 }
  );

  if (password.length < 6) {
    throw new ApiError(400, 'password must be at least 6 characters');
  }

  const { data, error } = await getAuthClient().auth.signUp({
    email,
    password,
    options: {
      data: { full_name: fullName },
    },
  });

  if (error) throw new ApiError(400, error.message);

  sendSuccess(res, {
    user: publicUser(data.user),
    access_token: data.session?.access_token ?? null,
    refresh_token: data.session?.refresh_token ?? null,
    expires_at: data.session?.expires_at ?? null,
    needs_email_confirmation: !data.session,
  }, {
    status: 201,
    message: 'Registration successful.',
  });
}));

// POST /api/auth/login
router.post('/login', asyncHandler(async (req, res) => {
  const email = requiredString(req.body?.email, 'email', { max: 254 })
    .toLowerCase();

  const password = requiredString(req.body?.password, 'password', {
    max: 200,
  });

  const { data, error } = await getAuthClient().auth.signInWithPassword({
    email,
    password,
  });

  if (error || !data.session) {
    throw new ApiError(401, 'Invalid email or password');
  }

  sendSuccess(res, {
    user: publicUser(data.user),
    access_token: data.session.access_token,
    refresh_token: data.session.refresh_token,
    expires_at: data.session.expires_at,
  }, { message: 'Login successful' });
}));

// POST /api/auth/refresh
router.post('/refresh', asyncHandler(async (req, res) => {
  const refreshToken = requiredString(
    req.body?.refresh_token,
    'refresh_token',
    { max: 2048 }
  );

  const { data, error } = await getAuthClient().auth.refreshSession({
    refresh_token: refreshToken,
  });

  if (error || !data.session) {
    throw new ApiError(401, 'Session expired. Please log in again.');
  }

  sendSuccess(res, {
    user: publicUser(data.user),
    access_token: data.session.access_token,
    refresh_token: data.session.refresh_token,
    expires_at: data.session.expires_at,
  }, { message: 'Session refreshed successfully' });
}));

// POST /api/auth/logout
router.post('/logout', requireAuth, asyncHandler(async (req, res) => {
  try {
    await getSupabase().auth.admin.signOut(req.accessToken);
  } catch {
    // Logout still succeeds locally if the token is already invalid.
  }

  sendSuccess(res, {}, { message: 'Logged out successfully' });
}));

// GET /api/auth/me
router.get('/me', requireAuth, loadBusinessOptional, asyncHandler(async (req, res) => {
  sendSuccess(res, {
    user: req.user,
    business: req.business,
  }, { message: 'Authenticated user loaded' });
}));

export default router;
