const express = require('express');
const router = express.Router();
const {
    register,
    login,
    getCurrentUser
} = require('../middleware/auth');

// Auth routes
router.post('/register', register);
router.post('/login', login);
router.get('/me', getCurrentUser);

module.exports = router;