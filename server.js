require('dotenv').config();
const express = require('express');
const path = require('path');

const app = express();
const PORT = process.env.PORT || 3000;

// Basic middleware
app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(express.static('public'));

// View engine setup
app.set('view engine', 'ejs');
app.set('views', path.join(__dirname, 'views'));

// Simple in-memory database
const db = {
    urls: new Map(),
    analytics: new Map(),
    counter: 1000,
    
    generateId() {
        return (this.counter++).toString();
    },
    
    saveUrl(urlData) {
        const id = this.generateId();
        const data = { ...urlData, id };
        this.urls.set(id, data);
        return data;
    },
    
    findUrlByShortCode(shortCode) {
        for (let [id, url] of this.urls) {
            if (url.shortCode === shortCode) return url;
        }
        return null;
    },
    
    incrementClicks(shortCode) {
        for (let [id, url] of this.urls) {
            if (url.shortCode === shortCode) {
                url.clicks = (url.clicks || 0) + 1;
                return url.clicks;
            }
        }
        return 0;
    },
    
    getAllUrls() {
        return Array.from(this.urls.values());
    },
    
    saveAnalytics(data) {
        const id = this.generateId();
        const analytics = { ...data, id };
        this.analytics.set(id, analytics);
        return analytics;
    },
    
    getAnalyticsForUrl(shortCode) {
        return Array.from(this.analytics.values())
            .filter(item => item.shortCode === shortCode);
    }
};

// Utility function to generate short codes
function generateShortCode(length = 6) {
    const characters = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789';
    let result = '';
    for (let i = 0; i < length; i++) {
        result += characters.charAt(Math.floor(Math.random() * characters.length));
    }
    return result;
}

// Routes

// Home page
app.get('/', (req, res) => {
    res.render('index', { 
        title: 'URL Shortener',
        baseUrl: process.env.BASE_URL || 'http://localhost:3000'
    });
});

// Dashboard
app.get('/dashboard', (req, res) => {
    const urls = db.getAllUrls();
    const totalClicks = urls.reduce((sum, url) => sum + (url.clicks || 0), 0);
    
    res.render('dashboard', {
        title: 'Dashboard - URL Shortener',
        baseUrl: process.env.BASE_URL || 'http://localhost:3000',
        totalUrls: urls.length,
        totalClicks: totalClicks,
        activeUrls: urls.length,
        urls: urls
    });
});

// Stats page
app.get('/stats/:shortCode', (req, res) => {
    const { shortCode } = req.params;
    const urlData = db.findUrlByShortCode(shortCode);
    
    if (!urlData) {
        return res.status(404).send('URL not found');
    }
    
    const analytics = db.getAnalyticsForUrl(shortCode);
    
    res.render('stats', {
        title: `Stats for ${shortCode}`,
        baseUrl: process.env.BASE_URL || 'http://localhost:3000',
        urlData: urlData,
        analytics: analytics
    });
});

// API: Shorten URL
app.post('/api/url/shorten', (req, res) => {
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
});

// API: Get URL stats
app.get('/api/url/:shortCode/stats', (req, res) => {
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
});

// Redirect short URL
app.get('/:shortCode', (req, res) => {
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
});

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

// 404 handler
app.use('*', (req, res) => {
    res.status(404).send(`
        <html>
            <body style="font-family: Arial, sans-serif; text-align: center; padding: 50px;">
                <h1>404 - Page Not Found</h1>
                <p>The page you're looking for doesn't exist.</p>
                <a href="/">Go to Homepage</a>
            </body>
        </html>
    `);
});

// Error handling
app.use((error, req, res, next) => {
    console.error('Error:', error);
    res.status(500).send(`
        <html>
            <body style="font-family: Arial, sans-serif; text-align: center; padding: 50px;">
                <h1>500 - Server Error</h1>
                <p>Something went wrong on our end. Please try again later.</p>
                <a href="/">Go to Homepage</a>
            </body>
        </html>
    `);
});

// Start server
app.listen(PORT, () => {
    console.log(`🚀 URL Shortener running on http://localhost:${PORT}`);
    console.log(`📊 Environment: ${process.env.NODE_ENV || 'development'}`);
    console.log(`🔗 Base URL: ${process.env.BASE_URL || 'http://localhost:3000'}`);
});