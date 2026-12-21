import 'dotenv/config';
import { createClient } from '@supabase/supabase-js';
import WebSocket from 'ws'; // Node <22 has no native WebSocket for supabase-js realtime init

export const config = {
  port: Number(process.env.PORT || 4000),
  nodeEnv: process.env.NODE_ENV || 'development',
  frontendUrls: (process.env.FRONTEND_URL || 'http://localhost:5173')
    .split(',').map((s) => s.trim()).filter(Boolean),
  supabaseUrl: process.env.SUPABASE_URL || '',
  supabaseAnonKey: process.env.SUPABASE_ANON_KEY || '',
  supabaseServiceKey: process.env.SUPABASE_SERVICE_ROLE_KEY || '',
  aiServiceUrl: (process.env.AI_SERVICE_URL || '').replace(/\/$/, ''),
  aiInternalKey: process.env.AI_INTERNAL_KEY || '',
  aiTimeoutMs: Number(process.env.AI_PROXY_TIMEOUT_MS || 8000),
};

let serviceClient = null;
let authClient = null;

/** Trusted server-side client (bypasses RLS). Null-safe: throws a clear 503 if unconfigured. */
export function getSupabase() {
  if (!config.supabaseUrl || !config.supabaseServiceKey) {
    const err = new Error('Database is not configured. Set SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY in .env');
    err.status = 503;
    throw err;
  }
  if (!serviceClient) {
    serviceClient = createClient(config.supabaseUrl, config.supabaseServiceKey, {
      auth: { persistSession: false, autoRefreshToken: false },
      realtime: { transport: WebSocket },
    });
  }
  return serviceClient;
}

/** Anon-key client for register/login flows (falls back to service client when anon key unset). */
export function getAuthClient() {
  if (!config.supabaseUrl || (!config.supabaseAnonKey && !config.supabaseServiceKey)) {
    const err = new Error('Auth is not configured. Set SUPABASE_URL and SUPABASE_ANON_KEY in .env');
    err.status = 503;
    throw err;
  }
  if (!authClient) {
    authClient = createClient(config.supabaseUrl, config.supabaseAnonKey || config.supabaseServiceKey, {
      auth: { persistSession: false, autoRefreshToken: false },
      realtime: { transport: WebSocket },
    });
  }
  return authClient;
}

export function isSupabaseConfigured() {
  return Boolean(config.supabaseUrl && config.supabaseServiceKey);
}
