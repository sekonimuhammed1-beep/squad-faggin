import { sendError } from './response.js';

export class ApiError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

/**
 * Map Postgres/RPC error messages to HTTP + contract error format.
 * RPCs raise coded messages, e.g. "INSUFFICIENT_STOCK: product ...".
 */
export function handleError(err, req, res, next) {
  if (res.headersSent) return next(err);

  let status = err.status || 500;
  let message = err.message || 'Internal server error';

  if (!err.status && err.message) {
    const m = err.message;
    if (m.startsWith('INSUFFICIENT_STOCK')) { status = 400; }
    else if (m.startsWith('PRODUCT_NOT_FOUND') || m.startsWith('BUSINESS_NOT_FOUND') || m.startsWith('SUPPLIER_NOT_FOUND')) { status = 404; }
    else if (m.startsWith('FORBIDDEN')) { status = 403; }
    else if (/^(INVALID_|EMPTY_|REASON_REQUIRED|PRODUCT_ID_REQUIRED|PRODUCT_INACTIVE)/.test(m)) { status = 400; }
    else if (m.includes('duplicate key') || m.includes('unique')) { status = 409; message = 'A record with the same unique value already exists'; }
    else if (m.includes('foreign key')) { status = 400; message = 'Referenced record does not belong to this business'; }
    else if (process.env.NODE_ENV === 'production') { message = 'Internal server error'; }
  }

  if (status >= 500) console.error(`[${req.method} ${req.originalUrl}]`, err);
  return sendError(res, status, message);
}

export function asyncHandler(fn) {
  return (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);
}

/** Throw on a Supabase query error, otherwise return data. */
export function unwrap(result, fallbackMessage = 'Database operation failed') {
  if (result.error) throw new ApiError(result.error.status || 500, result.error.message || fallbackMessage);
  return result.data;
}
