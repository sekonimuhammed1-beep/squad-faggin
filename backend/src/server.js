import app from './app.js';
import { config, isSupabaseConfigured } from './config.js';

const port = config.port;
app.listen(port, () => {
  console.log(`SQUAD FAGGIN backend listening on port ${port} (${config.nodeEnv})`);
  if (!isSupabaseConfigured()) {
    console.warn('WARNING: SUPABASE_URL / SUPABASE_SERVICE_ROLE_KEY not set — API routes will return 503 until .env is configured.');
  }
  if (!config.aiServiceUrl) {
    console.warn('NOTE: AI_SERVICE_URL not set — /api/ai/ask will return 503 and /insights will use the database fallback.');
  }
});
