const rateLimit = require('express-rate-limit');

// Rate limiting for URL creation
const createUrlLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 10, // Limit each IP to 10 URL creations per windowMs
  message: {
    success: false,
    error: 'Too many URLs created from this IP, please try again after 15 minutes'
  },
  standardHeaders: true,
  legacyHeaders: false,
});

// Rate limiting for redirects
const redirectLimiter = rateLimit({
  windowMs: 1 * 60 * 1000, // 1 minute
  max: 100, // Limit each IP to 100 redirects per minute
  handler: (req, res) => {
    res.status(429).json({
      success: false,
      error: 'Too many redirect attempts, please try again later'
    });
  },
  standardHeaders: true,
  legacyHeaders: false,
});

module.exports = { createUrlLimiter, redirectLimiter };