// Simple in-memory database for development
class SimpleDB {
    constructor() {
        this.urls = new Map();
        this.analytics = new Map();
        this.counter = 1000;
    }

    generateId() {
        return (this.counter++).toString();
    }

    saveUrl(urlData) {
        const id = this.generateId();
        const data = { ...urlData, id };
        this.urls.set(id, data);
        return data;
    }

    findUrlByShortCode(shortCode) {
        for (let [id, url] of this.urls) {
            if (url.shortCode === shortCode) return url;
        }
        return null;
    }

    incrementClicks(shortCode) {
        for (let [id, url] of this.urls) {
            if (url.shortCode === shortCode) {
                url.clicks = (url.clicks || 0) + 1;
                return url.clicks;
            }
        }
        return 0;
    }

    getAllUrls() {
        return Array.from(this.urls.values());
    }

    saveAnalytics(data) {
        const id = this.generateId();
        const analytics = { ...data, id };
        this.analytics.set(id, analytics);
        return analytics;
    }

    getAnalyticsForUrl(shortCode) {
        return Array.from(this.analytics.values())
            .filter(item => item.shortCode === shortCode);
    }
}

module.exports = new SimpleDB();