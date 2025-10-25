const db = require('../config/database');
const { generateShortCode } = require('../utils/generateShortCode');

const shortenUrl = async (req, res) => {
    try {
        const { longUrl, customAlias } = req.body;
        
        if (!longUrl) {
            return res.status(400).json({
                success: false,
                error: 'Long URL is required'
            });
        }

        // Basic URL validation
        try {
            new URL(longUrl);
        } catch (error) {
            return res.status(400).json({
                success: false,
                error: 'Invalid URL format'
            });
        }

        let shortCode;
        
        if (customAlias) {
            // Check if custom alias already exists
            const existing = db.findUrlByShortCode(customAlias);
            if (existing) {
                return res.status(409).json({
                    success: false,
                    error: 'Custom alias already in use'
                });
            }
            shortCode = customAlias;
        } else {
            // Generate unique short code
            let isUnique = false;
            let attempts = 0;
            
            while (!isUnique && attempts < 5) {
                shortCode = generateShortCode();
                const existing = db.findUrlByShortCode(shortCode);
                if (!existing) {
                    isUnique = true;
                }
                attempts++;
            }
            
            if (!isUnique) {
                return res.status(500).json({
                    success: false,
                    error: 'Failed to generate unique short code'
                });
            }
        }

        // Save URL
        const urlData = {
            longUrl,
            shortCode,
            customAlias: customAlias || null,
            clicks: 0,
            createdAt: new Date(),
            userId: 'anonymous'
        };

        const savedUrl = db.saveUrl(urlData);
        
        const shortUrl = `${process.env.BASE_URL || 'http://localhost:3000'}/${shortCode}`;
        
        res.json({
            success: true,
            data: {
                longUrl,
                shortUrl,
                shortCode,
                clicks: 0,
                createdAt: savedUrl.createdAt
            }
        });
        
    } catch (error) {
        console.error('URL shortening error:', error);
        res.status(500).json({
            success: false,
            error: 'Internal server error'
        });
    }
};

const redirectUrl = async (req, res) => {
    try {
        const { shortCode } = req.params;
        
        const urlData = db.findUrlByShortCode(shortCode);
        
        if (!urlData) {
            return res.status(404).send(`
                <html>
                    <body style="font-family: Arial, sans-serif; text-align: center; padding: 50px;">
                        <h1>404 - URL Not Found</h1>
                        <p>The short URL you're looking for doesn't exist.</p>
                        <a href="/">Go to Homepage</a>
                    </body>
                </html>
            `);
        }

        // Track analytics
        db.saveAnalytics({
            shortCode,
            timestamp: new Date(),
            userAgent: req.get('User-Agent') || 'Unknown',
            referrer: req.get('Referrer') || 'Direct',
            ip: req.ip || 'Unknown'
        });

        // Increment click count
        db.incrementClicks(shortCode);

        // Redirect to the long URL
        res.redirect(302, urlData.longUrl);
        
    } catch (error) {
        console.error('Redirect error:', error);
        res.status(500).send('Internal server error');
    }
};

const getUrlStats = async (req, res) => {
    try {
        const { shortCode } = req.params;
        
        const urlData = db.findUrlByShortCode(shortCode);
        
        if (!urlData) {
            return res.status(404).json({
                success: false,
                error: 'URL not found'
            });
        }

        const analytics = db.getAnalyticsForUrl(shortCode);
        
        res.json({
            success: true,
            data: {
                url: urlData,
                analytics: {
                    totalClicks: urlData.clicks || 0,
                    recentClicks: analytics.slice(-10),
                    browsers: getBrowserStats(analytics),
                    referrers: getReferrerStats(analytics)
                }
            }
        });
        
    } catch (error) {
        console.error('Stats error:', error);
        res.status(500).json({
            success: false,
            error: 'Internal server error'
        });
    }
};

// Helper functions
function getBrowserStats(analytics) {
    const browsers = {};
    analytics.forEach(click => {
        const browser = click.userAgent.includes('Chrome') ? 'Chrome' :
                       click.userAgent.includes('Firefox') ? 'Firefox' :
                       click.userAgent.includes('Safari') ? 'Safari' : 'Other';
        browsers[browser] = (browsers[browser] || 0) + 1;
    });
    return browsers;
}

function getReferrerStats(analytics) {
    const referrers = {};
    analytics.forEach(click => {
        const referrer = click.referrer === 'Direct' ? 'Direct' : 'Social/Other';
        referrers[referrer] = (referrers[referrer] || 0) + 1;
    });
    return referrers;
}

module.exports = {
    shortenUrl,
    redirectUrl,
    getUrlStats
};