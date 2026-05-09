const logger = require('../utils/logger');

const errorHandler = (err, req, res, next) => {
  logger.error('Unhandled error', {
    message: err.message,
    stack: err.stack,
    path: req.path,
    method: req.method,
  });
  if (err.name === 'ZodError') {
  return res.status(400).json({ 
    success: false, 
    error: 'Validation failed', 
    details: err.errors 
  });
}
  if (err.message === 'Payment not found') {
    return res.status(404).json({ success: false, error: err.message });
  }

  if (err.message === 'Payment is already being processed') {
    return res.status(409).json({ success: false, error: err.message });
  }

  if (err.message === 'Payment has permanently failed') {
    return res.status(400).json({ success: false, error: err.message });
  }

  if (err.message.includes('already being processed')) {
    return res.status(409).json({ success: false, error: err.message });
  }

  res.status(500).json({
    success: false,
    error: process.env.NODE_ENV === 'development' ? err.message : 'Internal server error',
  });
};

module.exports = errorHandler;