export function validate(schema) {
  return async (req, res, next) => {
    try {
      req.body = await schema.parseAsync(req.body);
      next();
    } catch (error) {
      const messages = error.errors ? error.errors.map(e => `${e.path.join('.')}: ${e.message}`).join(', ') : error.message;
      return res.status(400).json({
        error: {
          code: 'VALIDATION_ERROR',
          message: messages || 'Data yang dikirim tidak valid.',
        },
      });
    }
  };
}
