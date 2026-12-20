function withWarnings(dtoOut, warnings) {
  return warnings.length > 0 ? { ...dtoOut, warnings } : dtoOut;
}

function sendError(res, status, warnings, { code, message, params = {} }) {
  return res.status(status).json(withWarnings({ code, message, params }, warnings));
}

module.exports = { withWarnings, sendError };
