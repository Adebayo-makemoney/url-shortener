// Simplified auth middleware for development
const authenticateToken = (req, res, next) => {
    // For development, just continue without real authentication
    req.userId = 'anonymous';
    next();
};

module.exports = { authenticateToken };