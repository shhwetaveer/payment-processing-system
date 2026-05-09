const validate = (schema) => (req, res, next) => {
  try {
    const result = schema.safeParse(req.body);

    if (!result.success) {
      const errors = result.error?.issues || result.error?.errors || [];
      return res.status(400).json({
        success: false,
        error: 'Validation failed',
        details: errors.map((e) => ({
          field: e.path.join('.'),
          message: e.message,
        })),
      });
    }

    req.body = result.data;
    next();
  } catch (err) {
    next(err);
  }
};

module.exports = validate;