export function errorHandler(err, req, res, _next) {
  console.error('API Error:', err);

  const isTransactionError =
    err.code === 'P2028' ||
    /Transaction API error|Transaction not found|Interactive transaction error/i.test(err.message || '');

  const statusCode = err.statusCode || (isTransactionError ? 503 : 500);
  const errorCode = err.code || (isTransactionError ? 'TRANSACTION_FAILED' : 'INTERNAL_SERVER_ERROR');
  const message = isTransactionError
    ? 'Transaksi database gagal diselesaikan. Silakan coba lagi.'
    : err.message || 'Terjadi kesalahan pada server.';

  res.status(statusCode).json({
    error: {
      code: errorCode,
      message,
    },
  });
}
