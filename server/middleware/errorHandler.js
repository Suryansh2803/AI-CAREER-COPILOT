/**
 * 404 handler for unknown routes
 */
export const notFound = (req, res, next) => {
  const error = new Error(`Not Found — ${req.originalUrl}`);
  res.status(404);
  next(error);
};

/**
 * Global error handler
 */
export const errorHandler = (err, _req, res, _next) => {
  if (res.headersSent) return _next(err);
  const status = err.status ?? err.statusCode ?? res.statusCode;
  let statusCode = Number.isInteger(status) && status >= 400 && status <= 599 ? status : 500;
  let message = err.message;

  // Mongoose bad ObjectId
  if (err.name === 'CastError' && err.kind === 'ObjectId') {
    statusCode = 404;
    message = 'Resource not found';
  }

  // Mongoose duplicate key
  if (err.code === 11000) {
    statusCode = 400;
    const field = Object.keys(err.keyValue || err.keyPattern || {})[0] || 'field';
    message = `Duplicate value for ${field}`;
  }

  // Mongoose validation error
  if (err.name === 'ValidationError') {
    statusCode = 400;
    message = Object.values(err.errors).map((e) => e.message).join(', ');
  }

  if (err.type === 'entity.parse.failed') message = 'Invalid JSON body';
  if (statusCode >= 500) {
    console.error('API request failed', { method: _req.method, route: _req.route?.path, error: err.name });
    if (process.env.NODE_ENV !== 'development') message = 'Internal server error';
  }

  res.status(statusCode).json({
    error: message,
    ...(process.env.NODE_ENV === 'development' && { stack: err.stack }),
  });
};
