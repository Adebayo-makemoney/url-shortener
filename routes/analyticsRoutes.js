const express = require('express');
const router = express.Router();
const {
  getUrlAnalytics,
  getAdvancedAnalytics,
  getUserDashboard
} = require('../controllers/analyticsController');

// Basic analytics for a specific URL
router.get('/url/:shortCode', getUrlAnalytics);

// Advanced analytics with filtering
router.get('/url/:shortCode/advanced', getAdvancedAnalytics);

// User dashboard analytics
router.get('/dashboard', getUserDashboard);

module.exports = router;