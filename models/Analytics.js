const mongoose = require('mongoose');

const analyticsSchema = new mongoose.Schema({
  shortCode: {
    type: String,
    required: true,
    index: true
  },
  timestamp: {
    type: Date,
    default: Date.now
  },
  referrer: {
    type: String,
    default: null
  },
  userAgent: String,
  browser: String,
  os: String,
  device: String,
  country: String,
  region: String,
  city: String,
  ip: String
});

// Compound index for efficient querying
analyticsSchema.index({ shortCode: 1, timestamp: -1 });

module.exports = mongoose.model('Analytics', analyticsSchema);