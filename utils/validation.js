const { body, validationResult } = require('express-validator');

const validateUrl = [
  body('longUrl')
    .isURL({ 
      require_protocol: true,
      protocols: ['http', 'https'],
      require_valid_protocol: true 
    })
    .withMessage('Please provide a valid URL with http or https protocol'),
  body('customAlias')
    .optional()
    .isLength({ min: 3, max: 30 })
    .withMessage('Custom alias must be between 3 and 30 characters')
    .matches(/^[a-zA-Z0-9_-]+$/)
    .withMessage('Custom alias can only contain letters, numbers, hyphens, and underscores')
];

const handleValidationErrors = (req, res, next) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return res.status(400).json({
      success: false,
      errors: errors.array()
    });
  }
  next();
};

module.exports = { validateUrl, handleValidationErrors };