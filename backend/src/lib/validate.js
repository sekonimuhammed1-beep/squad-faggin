import { ApiError } from './errors.js';

export const PAYMENT_METHODS = ['cash', 'transfer', 'card', 'credit', 'split', 'other'];
export const PAYMENT_STATUSES = ['paid', 'partially_paid', 'unpaid', 'refunded'];

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function isUuid(value) {
  return typeof value === 'string' && UUID_RE.test(value);
}

export function requireUuid(value, field) {
  if (!isUuid(value)) throw new ApiError(400, `${field} must be a valid UUID`);
  return value;
}

/** Accepts JSON numbers (or numeric strings); rejects booleans/objects/null. */
export function toFiniteNumber(value, field) {
  if (typeof value !== 'number' && typeof value !== 'string') {
    throw new ApiError(400, `${field} must be a number`);
  }
  const n = Number(value);
  if (!Number.isFinite(n)) throw new ApiError(400, `${field} must be a number`);
  return n;
}

export function nonNegativeNumber(value, field) {
  const n = toFiniteNumber(value, field);
  if (n < 0) throw new ApiError(400, `${field} cannot be negative`);
  return n;
}

export function positiveNumber(value, field) {
  const n = toFiniteNumber(value, field);
  if (n <= 0) throw new ApiError(400, `${field} must be greater than 0`);
  return n;
}

export function requiredString(value, field, { max = 500 } = {}) {
  if (typeof value !== 'string' || value.trim() === '') {
    throw new ApiError(400, `${field} is required`);
  }
  return value.trim().slice(0, max);
}

export function optionalString(value, field, { max = 1000 } = {}) {
  if (value === undefined || value === null) return undefined;
  if (typeof value !== 'string') throw new ApiError(400, `${field} must be a string`);
  const v = value.trim();
  return v === '' ? null : v.slice(0, max);
}

export function validatePayment(body) {
  const paymentMethod = body.payment_method ?? 'cash';
  const paymentStatus = body.payment_status ?? 'paid';
  if (!PAYMENT_METHODS.includes(paymentMethod)) {
    throw new ApiError(400, `payment_method must be one of: ${PAYMENT_METHODS.join(', ')}`);
  }
  if (!PAYMENT_STATUSES.includes(paymentStatus)) {
    throw new ApiError(400, `payment_status must be one of: ${PAYMENT_STATUSES.join(', ')}`);
  }
  return { paymentMethod, paymentStatus };
}

export function parsePagination(query) {
  const limit = Math.min(Math.max(Number.parseInt(query.limit, 10) || 50, 1), 200);
  const offset = Math.max(Number.parseInt(query.offset, 10) || 0, 0);
  return { limit, offset };
}

/**
 * Sale items arriving from the client. NOTE: any client-supplied
 * `unit_cost` is deliberately STRIPPED here — record_sale() prices cost
 * from trusted database records only (correction #1).
 */
export function validateSaleItems(body) {
  if (!Array.isArray(body?.items) || body.items.length === 0) {
    throw new ApiError(400, 'items must be a non-empty array');
  }
  return body.items.map((item, i) => {
    if (!item || typeof item !== 'object' || Array.isArray(item)) {
      throw new ApiError(400, `items[${i}] must be an object`);
    }
    const out = {
      product_id: requireUuid(item.product_id, `items[${i}].product_id`),
      quantity: positiveNumber(item.quantity, `items[${i}].quantity`),
    };
    if (item.unit_price !== undefined && item.unit_price !== null) {
      out.unit_price = nonNegativeNumber(item.unit_price, `items[${i}].unit_price`);
    }
    return out; // unit_cost intentionally not copied
  });
}

/** Purchase items: unit_cost IS client-supplied here (real supplier cost). */
export function validatePurchaseItems(body) {
  if (!Array.isArray(body?.items) || body.items.length === 0) {
    throw new ApiError(400, 'items must be a non-empty array');
  }
  return body.items.map((item, i) => {
    if (!item || typeof item !== 'object' || Array.isArray(item)) {
      throw new ApiError(400, `items[${i}] must be an object`);
    }
    const out = {
      product_id: requireUuid(item.product_id, `items[${i}].product_id`),
      quantity: positiveNumber(item.quantity, `items[${i}].quantity`),
    };
    if (item.unit_cost !== undefined && item.unit_cost !== null) {
      out.unit_cost = nonNegativeNumber(item.unit_cost, `items[${i}].unit_cost`);
    }
    return out;
  });
}

export function validateProductPayload(body, { partial = false } = {}) {
  if (!body || typeof body !== 'object') throw new ApiError(400, 'Product data is required');
  const out = {};
  if (!partial || body.name !== undefined) out.name = requiredString(body.name, 'name', { max: 200 });
  if (body.sku !== undefined) out.sku = optionalString(body.sku, 'sku', { max: 100 });
  if (body.barcode !== undefined) out.barcode = optionalString(body.barcode, 'barcode', { max: 100 });
  if (body.category !== undefined) out.category = optionalString(body.category, 'category', { max: 100 });
  if (body.description !== undefined) out.description = optionalString(body.description, 'description');
  if (body.unit !== undefined) {
    const unit = requiredString(body.unit, 'unit', { max: 50 });
    out.unit = unit;
  }
  if (!partial || body.cost_price !== undefined) {
    out.cost_price = body.cost_price === undefined ? 0 : nonNegativeNumber(body.cost_price, 'cost_price');
  }
  if (!partial || body.selling_price !== undefined) {
    out.selling_price = body.selling_price === undefined ? 0 : nonNegativeNumber(body.selling_price, 'selling_price');
  }
  if (body.reorder_level !== undefined) out.reorder_level = nonNegativeNumber(body.reorder_level, 'reorder_level');
  if (body.image_url !== undefined) out.image_url = optionalString(body.image_url, 'image_url');
  if (body.is_active !== undefined) {
    if (typeof body.is_active !== 'boolean') throw new ApiError(400, 'is_active must be a boolean');
    out.is_active = body.is_active;
  }
  return out;
}

export function validateBusinessPayload(body, { partial = false } = {}) {
  if (!body || typeof body !== 'object') throw new ApiError(400, 'Business data is required');
  const out = {};
  if (!partial || body.name !== undefined) out.name = requiredString(body.name, 'name', { max: 200 });
  for (const field of ['category', 'phone', 'email', 'address', 'logo_url']) {
    if (body[field] !== undefined) out[field] = optionalString(body[field], field, { max: 500 });
  }
  if (body.description !== undefined) out.description = optionalString(body.description, 'description', { max: 2000 });
  if (body.currency !== undefined) {
    const currency = requiredString(body.currency, 'currency', { max: 3 }).toUpperCase();
    if (!/^[A-Z]{3}$/.test(currency)) throw new ApiError(400, 'currency must be a 3-letter code (e.g. NGN)');
    out.currency = currency;
  }
  if (body.timezone !== undefined) out.timezone = optionalString(body.timezone, 'timezone', { max: 100 });
  return out;
}
