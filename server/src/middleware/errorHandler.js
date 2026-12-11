export function notFoundHandler(req, res) {
  res.status(404).json({ message: `Route not found: ${req.method} ${req.originalUrl}` });
}

export function errorHandler(err, _req, res, _next) {
  console.error('[Error]', err.message);
  if (err.type === 'entity.parse.failed') {
    return res.status(400).json({ message: 'Malformed JSON payload.' });
  }
  if (err.name === 'MulterError') {
    return res.status(400).json({ message: `File upload error: ${err.message}` });
  }
  if (err.name === 'CastError') {
    return res.status(400).json({ message: 'Invalid identifier format.' });
  }
  if (err.name === 'ValidationError') {
    const details = Object.values(err.errors).map((e) => e.message);
    return res.status(400).json({ message: details[0] || 'Validation failed', details });
  }
  if (err.code === 11000) {
    const keys = Object.keys(err.keyPattern || {});
    let dupMessage = 'Duplicate record already exists.';
    if (keys.includes('email')) {
      dupMessage = 'An account with this email already exists.';
    } else if (keys.includes('job') && keys.includes('student')) {
      dupMessage = 'You have already applied to this opening.';
    } else if (keys.includes('name') && keys.includes('kind')) {
      dupMessage = 'This category or skill already exists.';
    }
    return res.status(409).json({ message: dupMessage });
  }
  const status = err.statusCode || 400;
  const safeMessage =
    status >= 500 && process.env.NODE_ENV === 'production'
      ? 'Internal server error'
      : err.message || 'Internal server error';
  res.status(status).json({ message: safeMessage });
}
