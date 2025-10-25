const UAParser = require('ua-parser-js');
const geoip = require('geoip-lite');
const Analytics = require('../models/Analytics');

const trackAnalytics = async (req, shortCode, ip) => {
  try {
    const userAgent = req.get('User-Agent') || '';
    const referrer = req.get('Referrer') || req.get('Referer') || null;
    
    const parser = new UAParser(userAgent);
    const uaResult = parser.getResult();
    
    const geo = geoip.lookup(ip) || {};
    
    const analyticsData = {
      shortCode,
      referrer,
      userAgent,
      browser: uaResult.browser.name || 'Unknown',
      os: uaResult.os.name || 'Unknown',
      device: uaResult.device.type || 'desktop',
      country: geo.country || 'Unknown',
      region: geo.region || 'Unknown',
      city: geo.city || 'Unknown',
      ip: process.env.NODE_ENV === 'production' ? ip : '127.0.0.1'
    };
    
    await Analytics.create(analyticsData);
  } catch (error) {
    console.error('Analytics tracking error:', error);
    // Don't throw error - analytics shouldn't break the redirect
  }
};

module.exports = { trackAnalytics };