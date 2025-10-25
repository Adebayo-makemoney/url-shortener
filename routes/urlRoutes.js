const express = require('express');
const router = express.Router();
const {
    shortenUrl,
    redirectUrl,
    getUrlStats
} = require('../controllers/urlController');

// API Routes
router.post('/shorten', shortenUrl);
router.get('/:shortCode/stats', getUrlStats);

// Web Routes
router.get('/:shortCode', redirectUrl);

module.exports = router;