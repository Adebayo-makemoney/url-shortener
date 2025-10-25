const Analytics = require('../models/Analytics');
const Url = require('../models/Url');

const getUrlAnalytics = async (req, res) => {
  try {
    const { shortCode } = req.params;
    const { period = '7d' } = req.query; // 24h, 7d, 30d, all

    // Verify URL exists
    const urlDoc = await Url.findOne({ shortCode });
    if (!urlDoc) {
      return res.status(404).json({
        success: false,
        error: 'URL not found'
      });
    }

    // Calculate date range based on period
    let startDate = new Date();
    switch (period) {
      case '24h':
        startDate.setDate(startDate.getDate() - 1);
        break;
      case '7d':
        startDate.setDate(startDate.getDate() - 7);
        break;
      case '30d':
        startDate.setDate(startDate.getDate() - 30);
        break;
      case 'all':
        startDate = null;
        break;
      default:
        startDate.setDate(startDate.getDate() - 7);
    }

    // Build query
    const query = { shortCode };
    if (startDate) {
      query.timestamp = { $gte: startDate };
    }

    // Get analytics data
    const analyticsData = await Analytics.find(query).sort({ timestamp: -1 });
    const totalClicks = analyticsData.length;

    // Generate time series data (clicks per day/hour)
    const timeSeries = generateTimeSeriesData(analyticsData, period);
    
    // Get browser statistics
    const browserStats = getStatsByField(analyticsData, 'browser');
    
    // Get OS statistics
    const osStats = getStatsByField(analyticsData, 'os');
    
    // Get device statistics
    const deviceStats = getStatsByField(analyticsData, 'device');
    
    // Get country statistics
    const countryStats = getStatsByField(analyticsData, 'country');
    
    // Get referrer statistics
    const referrerStats = getStatsByField(analyticsData, 'referrer');
    
    // Get hourly distribution
    const hourlyDistribution = getHourlyDistribution(analyticsData);

    // Get recent activity
    const recentActivity = analyticsData.slice(0, 50).map(click => ({
      timestamp: click.timestamp,
      country: click.country,
      city: click.city,
      browser: click.browser,
      os: click.os,
      device: click.device,
      referrer: click.referrer
    }));

    res.json({
      success: true,
      data: {
        urlInfo: {
          longUrl: urlDoc.longUrl,
          shortCode: urlDoc.shortCode,
          totalClicks: urlDoc.clicks,
          createdAt: urlDoc.createdAt,
          isActive: urlDoc.isActive
        },
        summary: {
          totalClicks,
          uniqueCountries: Object.keys(countryStats).length,
          uniqueBrowsers: Object.keys(browserStats).length,
          startDate: startDate,
          endDate: new Date()
        },
        timeSeries,
        browsers: browserStats,
        operatingSystems: osStats,
        devices: deviceStats,
        countries: countryStats,
        referrers: referrerStats,
        hourlyDistribution,
        recentActivity
      }
    });

  } catch (error) {
    console.error('Analytics error:', error);
    res.status(500).json({
      success: false,
      error: 'Internal server error'
    });
  }
};

const getAdvancedAnalytics = async (req, res) => {
  try {
    const { shortCode } = req.params;
    const { startDate, endDate, groupBy = 'day' } = req.query;

    // Build date range query
    const dateQuery = {};
    if (startDate) dateQuery.$gte = new Date(startDate);
    if (endDate) dateQuery.$lte = new Date(endDate);

    const query = { shortCode };
    if (Object.keys(dateQuery).length > 0) {
      query.timestamp = dateQuery;
    }

    const analyticsData = await Analytics.find(query);

    // Advanced time series with different groupings
    const advancedTimeSeries = generateAdvancedTimeSeries(analyticsData, groupBy);
    
    // Performance metrics
    const performanceMetrics = calculatePerformanceMetrics(analyticsData);
    
    // Geographic heatmap data
    const geographicData = generateGeographicData(analyticsData);
    
    // Engagement metrics
    const engagementMetrics = calculateEngagementMetrics(analyticsData);

    res.json({
      success: true,
      data: {
        advancedTimeSeries,
        performanceMetrics,
        geographicData,
        engagementMetrics
      }
    });

  } catch (error) {
    console.error('Advanced analytics error:', error);
    res.status(500).json({
      success: false,
      error: 'Internal server error'
    });
  }
};

const getUserDashboard = async (req, res) => {
  try {
    const userId = req.userId || 'anonymous';
    const { period = '30d' } = req.query;

    // Calculate date range
    const startDate = new Date();
    switch (period) {
      case '24h':
        startDate.setDate(startDate.getDate() - 1);
        break;
      case '7d':
        startDate.setDate(startDate.getDate() - 7);
        break;
      case '30d':
        startDate.setDate(startDate.getDate() - 30);
        break;
      default:
        startDate.setDate(startDate.getDate() - 30);
    }

    // Get user's URLs
    const userUrls = await Url.find({ 
      userId,
      createdAt: { $gte: startDate }
    }).sort({ createdAt: -1 });

    // Get analytics for all user's URLs
    const urlCodes = userUrls.map(url => url.shortCode);
    const userAnalytics = await Analytics.find({
      shortCode: { $in: urlCodes },
      timestamp: { $gte: startDate }
    });

    // Dashboard statistics
    const totalUrls = userUrls.length;
    const totalClicks = userAnalytics.length;
    const activeUrls = userUrls.filter(url => url.isActive).length;

    // Most popular URLs
    const urlClickCounts = {};
    userAnalytics.forEach(click => {
      urlClickCounts[click.shortCode] = (urlClickCounts[click.shortCode] || 0) + 1;
    });

    const popularUrls = userUrls.map(url => ({
      shortCode: url.shortCode,
      longUrl: url.longUrl,
      clicks: urlClickCounts[url.shortCode] || 0,
      createdAt: url.createdAt
    })).sort((a, b) => b.clicks - a.clicks).slice(0, 10);

    // Recent activity across all URLs
    const recentActivity = userAnalytics
      .sort((a, b) => new Date(b.timestamp) - new Date(a.timestamp))
      .slice(0, 20)
      .map(click => ({
        shortCode: click.shortCode,
        timestamp: click.timestamp,
        country: click.country,
        browser: click.browser,
        device: click.device
      }));

    // Daily clicks trend
    const dailyTrend = generateDailyTrend(userAnalytics, startDate);

    res.json({
      success: true,
      data: {
        summary: {
          totalUrls,
          totalClicks,
          activeUrls,
          period
        },
        popularUrls,
        recentActivity,
        dailyTrend
      }
    });

  } catch (error) {
    console.error('Dashboard error:', error);
    res.status(500).json({
      success: false,
      error: 'Internal server error'
    });
  }
};

// Utility Functions

const generateTimeSeriesData = (data, period) => {
  const timeSeries = {};
  const now = new Date();
  
  data.forEach(click => {
    let key;
    const clickDate = new Date(click.timestamp);
    
    if (period === '24h') {
      key = clickDate.toISOString().slice(0, 13) + ':00:00Z'; // Hourly
    } else {
      key = clickDate.toISOString().slice(0, 10); // Daily
    }
    
    timeSeries[key] = (timeSeries[key] || 0) + 1;
  });

  // Fill in missing time periods with zeros
  return fillTimeGaps(timeSeries, period);
};

const generateAdvancedTimeSeries = (data, groupBy) => {
  const timeSeries = {};
  
  data.forEach(click => {
    const clickDate = new Date(click.timestamp);
    let key;
    
    switch (groupBy) {
      case 'hour':
        key = clickDate.toISOString().slice(0, 13) + ':00:00Z';
        break;
      case 'day':
        key = clickDate.toISOString().slice(0, 10);
        break;
      case 'week':
        const weekStart = new Date(clickDate);
        weekStart.setDate(clickDate.getDate() - clickDate.getDay());
        key = weekStart.toISOString().slice(0, 10);
        break;
      case 'month':
        key = clickDate.toISOString().slice(0, 7);
        break;
      default:
        key = clickDate.toISOString().slice(0, 10);
    }
    
    timeSeries[key] = (timeSeries[key] || 0) + 1;
  });

  return Object.entries(timeSeries)
    .map(([date, count]) => ({ date, clicks: count }))
    .sort((a, b) => a.date.localeCompare(b.date));
};

const getStatsByField = (data, fieldName) => {
  const stats = {};
  
  data.forEach(click => {
    const value = click[fieldName] || 'Unknown';
    stats[value] = (stats[value] || 0) + 1;
  });

  // Convert to array and sort by count
  return Object.entries(stats)
    .map(([name, count]) => ({ name, count, percentage: (count / data.length * 100).toFixed(1) }))
    .sort((a, b) => b.count - a.count);
};

const getHourlyDistribution = (data) => {
  const hourly = Array(24).fill(0);
  
  data.forEach(click => {
    const hour = new Date(click.timestamp).getUTCHours();
    hourly[hour]++;
  });
  
  return hourly.map((count, hour) => ({
    hour: `${hour.toString().padStart(2, '0')}:00`,
    clicks: count
  }));
};

const generateGeographicData = (data) => {
  const geographic = {};
  
  data.forEach(click => {
    const country = click.country || 'Unknown';
    const region = click.region || 'Unknown';
    
    if (!geographic[country]) {
      geographic[country] = {
        country,
        totalClicks: 0,
        regions: {}
      };
    }
    
    geographic[country].totalClicks++;
    geographic[country].regions[region] = (geographic[country].regions[region] || 0) + 1;
  });

  return Object.values(geographic)
    .map(countryData => ({
      ...countryData,
      regions: Object.entries(countryData.regions)
        .map(([region, count]) => ({ region, count }))
        .sort((a, b) => b.count - a.count)
    }))
    .sort((a, b) => b.totalClicks - a.totalClicks);
};

const calculatePerformanceMetrics = (data) => {
  if (data.length === 0) return {};
  
  const timestamps = data.map(click => new Date(click.timestamp).getTime()).sort();
  const totalTime = timestamps[timestamps.length - 1] - timestamps[0];
  const averageClicksPerDay = data.length / (totalTime / (1000 * 60 * 60 * 24));
  
  // Calculate click velocity (clicks per hour for last 24 hours)
  const last24Hours = data.filter(click => 
    new Date(click.timestamp) > new Date(Date.now() - 24 * 60 * 60 * 1000)
  );
  
  return {
    averageClicksPerDay: Math.round(averageClicksPerDay * 100) / 100,
    clickVelocity24h: last24Hours.length,
    peakHour: getPeakHour(data),
    growthRate: calculateGrowthRate(data)
  };
};

const calculateEngagementMetrics = (data) => {
  // Group by IP to estimate unique visitors
  const uniqueIPs = new Set(data.map(click => click.ip)).size;
  
  return {
    uniqueVisitors: uniqueIPs,
    clicksPerVisitor: data.length / uniqueIPs,
    returningVisitorRate: calculateReturningVisitorRate(data)
  };
};

const calculateGrowthRate = (data) => {
  if (data.length < 2) return 0;
  
  const sortedData = data.sort((a, b) => new Date(a.timestamp) - new Date(b.timestamp));
  const half = Math.floor(sortedData.length / 2);
  
  const firstHalf = sortedData.slice(0, half);
  const secondHalf = sortedData.slice(half);
  
  const growth = ((secondHalf.length - firstHalf.length) / firstHalf.length) * 100;
  return Math.round(growth * 100) / 100;
};

const getPeakHour = (data) => {
  const hourly = Array(24).fill(0);
  
  data.forEach(click => {
    const hour = new Date(click.timestamp).getUTCHours();
    hourly[hour]++;
  });
  
  const maxClicks = Math.max(...hourly);
  const peakHour = hourly.indexOf(maxClicks);
  
  return {
    hour: `${peakHour.toString().padStart(2, '0')}:00`,
    clicks: maxClicks
  };
};

const calculateReturningVisitorRate = (data) => {
  const ipCounts = {};
  
  data.forEach(click => {
    ipCounts[click.ip] = (ipCounts[click.ip] || 0) + 1;
  });
  
  const returningVisitors = Object.values(ipCounts).filter(count => count > 1).length;
  const totalVisitors = Object.keys(ipCounts).length;
  
  return totalVisitors > 0 ? (returningVisitors / totalVisitors * 100).toFixed(1) : 0;
};

const generateDailyTrend = (data, startDate) => {
  const daily = {};
  const currentDate = new Date(startDate);
  const today = new Date();
  
  // Initialize all dates with zero
  while (currentDate <= today) {
    const dateKey = currentDate.toISOString().slice(0, 10);
    daily[dateKey] = 0;
    currentDate.setDate(currentDate.getDate() + 1);
  }
  
  // Fill actual data
  data.forEach(click => {
    const dateKey = new Date(click.timestamp).toISOString().slice(0, 10);
    if (daily[dateKey] !== undefined) {
      daily[dateKey]++;
    }
  });
  
  return Object.entries(daily)
    .map(([date, clicks]) => ({ date, clicks }))
    .sort((a, b) => a.date.localeCompare(b.date));
};

const fillTimeGaps = (timeSeries, period) => {
  const filledSeries = { ...timeSeries };
  const now = new Date();
  let startDate = new Date();
  
  switch (period) {
    case '24h':
      startDate.setHours(now.getHours() - 24);
      break;
    case '7d':
      startDate.setDate(now.getDate() - 7);
      break;
    case '30d':
      startDate.setDate(now.getDate() - 30);
      break;
  }
  
  let current = new Date(startDate);
  
  while (current <= now) {
    let key;
    if (period === '24h') {
      key = current.toISOString().slice(0, 13) + ':00:00Z';
      current.setHours(current.getHours() + 1);
    } else {
      key = current.toISOString().slice(0, 10);
      current.setDate(current.getDate() + 1);
    }
    
    if (!filledSeries[key]) {
      filledSeries[key] = 0;
    }
  }
  
  return Object.entries(filledSeries)
    .map(([date, clicks]) => ({ date, clicks }))
    .sort((a, b) => a.date.localeCompare(b.date));
};

module.exports = {
  getUrlAnalytics,
  getAdvancedAnalytics,
  getUserDashboard
};