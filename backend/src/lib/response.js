// Standard contract response shapes (API Contract v1.0):
//   Success: { success: true,  data: {...}, message: "..." }
//   Error:   { success: false, message: "..." }

export function sendSuccess(res, data, { status = 200, message = 'Request completed successfully' } = {}) {
  return res.status(status).json({ success: true, data, message });
}

export function sendError(res, status, message) {
  return res.status(status).json({ success: false, message });
}
