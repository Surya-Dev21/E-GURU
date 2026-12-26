export function errorHandler(err, req, res, _next) {
  console.error('API Error:', err);

  const statusCode = err.statusCode || 500;
  const errorCode = err.code || 'INTERNAL_SERVER_ERROR';
  const message = err.message || 'Terjadi kesalahan pada server.';

  res.status(statusCode).json({
    error: {
      code: errorCode,
      message,
    },
  });
}
