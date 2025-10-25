// Dashboard-specific JavaScript
class DashboardManager {
    constructor() {
        this.currentPeriod = '30d';
        this.charts = {};
        this.init();
    }

    init() {
        this.loadDashboardData();
        this.setupEventListeners();
        this.setupRealTimeUpdates();
    }

    // Load dashboard data
    async loadDashboardData() {
        try {
            this.showLoading();
            
            const response = await fetch(`/api/analytics/dashboard?period=${this.currentPeriod}`, {
                headers: getAuthHeaders()
            });
            
            const result = await response.json();
            
            if (result.success) {
                this.updateDashboard(result.data);
            } else {
                this.showError('Failed to load dashboard data');
            }
        } catch (error) {
            console.error('Dashboard load error:', error);
            this.showError('Network error loading dashboard');
        }
    }

    // Update dashboard with data
    updateDashboard(data) {
        this.updateStats(data.summary);
        this.updateCharts(data);
        this.updatePopularUrls(data.popularUrls);
        this.updateRecentActivity(data.recentActivity);
        this.hideLoading();
    }

    // Update statistics cards
    updateStats(summary) {
        const stats = {
            totalUrls: summary.totalUrls,
            totalClicks: summary.totalClicks,
            activeUrls: summary.activeUrls,
            avgClicks: summary.totalUrls > 0 ? Math.round(summary.totalClicks / summary.totalUrls) : 0
        };

        Object.keys(stats).forEach(stat => {
            const element = document.getElementById(stat);
            if (element) {
                this.animateValue(element, 0, stats[stat], 1000);
            }
        });
    }

    // Animate number values
    animateValue(element, start, end, duration) {
        const startTime = performance.now();
        const step = (currentTime) => {
            const elapsed = currentTime - startTime;
            const progress = Math.min(elapsed / duration, 1);
            
            const value = Math.floor(progress * (end - start) + start);
            element.textContent = value.toLocaleString();
            
            if (progress < 1) {
                requestAnimationFrame(step);
            }
        };
        requestAnimationFrame(step);
    }

    // Update charts
    updateCharts(data) {
        this.renderTrendChart(data.dailyTrend);
        this.renderBrowserChart(data.browsers || []);
        this.renderGeographyChart(data.countries || []);
    }

    // Render trend chart
    renderTrendChart(dailyTrend) {
        const ctx = document.getElementById('trendChart');
        if (!ctx) return;

        // Destroy existing chart
        if (this.charts.trend) {
            this.charts.trend.destroy();
        }

        this.charts.trend = new Chart(ctx, {
            type: 'line',
            data: {
                labels: dailyTrend.map(day => {
                    const date = new Date(day.date);
                    return date.toLocaleDateString('en-US', { 
                        month: 'short', 
                        day: 'numeric' 
                    });
                }),
                datasets: [{
                    label: 'Clicks',
                    data: dailyTrend.map(day => day.clicks),
                    borderColor: '#4361ee',
                    backgroundColor: 'rgba(67, 97, 238, 0.1)',
                    borderWidth: 3,
                    fill: true,
                    tension: 0.4,
                    pointBackgroundColor: '#4361ee',
                    pointBorderColor: '#ffffff',
                    pointBorderWidth: 2,
                    pointRadius: 4,
                    pointHoverRadius: 6
                }]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                plugins: {
                    legend: {
                        display: false
                    },
                    tooltip: {
                        mode: 'index',
                        intersect: false,
                        backgroundColor: 'rgba(255, 255, 255, 0.95)',
                        titleColor: '#1e293b',
                        bodyColor: '#475569',
                        borderColor: '#e2e8f0',
                        borderWidth: 1,
                        cornerRadius: 8,
                        displayColors: false,
                        callbacks: {
                            label: function(context) {
                                return `Clicks: ${context.parsed.y}`;
                            }
                        }
                    }
                },
                scales: {
                    y: {
                        beginAtZero: true,
                        grid: {
                            color: 'rgba(0, 0, 0, 0.1)'
                        },
                        ticks: {
                            color: '#64748b'
                        }
                    },
                    x: {
                        grid: {
                            display: false
                        },
                        ticks: {
                            color: '#64748b'
                        }
                    }
                },
                interaction: {
                    intersect: false,
                    mode: 'index'
                }
            }
        });
    }

    // Render browser chart
    renderBrowserChart(browsers) {
        const ctx = document.getElementById('browserChart');
        if (!ctx) return;

        // Sample data if no real data
        const browserData = browsers.length > 0 ? browsers : [
            { name: 'Chrome', count: 65 },
            { name: 'Firefox', count: 15 },
            { name: 'Safari', count: 12 },
            { name: 'Edge', count: 5 },
            { name: 'Other', count: 3 }
        ];

        if (this.charts.browser) {
            this.charts.browser.destroy();
        }

        this.charts.browser = new Chart(ctx, {
            type: 'doughnut',
            data: {
                labels: browserData.map(b => b.name),
                datasets: [{
                    data: browserData.map(b => b.count),
                    backgroundColor: [
                        '#4361ee',
                        '#3a0ca3',
                        '#4cc9f0',
                        '#f72585',
                        '#7209b7'
                    ],
                    borderWidth: 2,
                    borderColor: '#ffffff'
                }]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                plugins: {
                    legend: {
                        position: 'bottom',
                        labels: {
                            padding: 20,
                            usePointStyle: true,
                            color: '#64748b'
                        }
                    }
                },
                cutout: '60%'
            }
        });
    }

    // Render geography chart
    renderGeographyChart(countries) {
        // This would typically render a map chart
        // For now, we'll just update the countries list
        this.updateCountriesList(countries);
    }

    // Update popular URLs list
    updatePopularUrls(urls) {
        const container = document.getElementById('popularUrlsList');
        if (!container) return;

        if (urls.length === 0) {
            container.innerHTML = `
                <div class="text-center p-4">
                    <div class="text-gray-500 mb-2">No URLs created yet</div>
                    <button class="btn btn-primary btn-sm" onclick="showTab('create')">
                        Create Your First URL
                    </button>
                </div>
            `;
            return;
        }

        container.innerHTML = urls.slice(0, 5).map(url => `
            <div class="popular-url-item">
                <div class="url-info">
                    <div class="url-short">
                        <a href="/${url.shortCode}" target="_blank" class="short-url">
                            ${window.location.origin}/${url.shortCode}
                        </a>
                    </div>
                    <div class="url-long">${this.truncateUrl(url.longUrl, 50)}</div>
                </div>
                <div class="url-stats">
                    <div class="click-count">${url.clicks}</div>
                    <div class="click-label">clicks</div>
                </div>
            </div>
        `).join('');
    }

    // Update recent activity
    updateRecentActivity(activities) {
        const container = document.getElementById('recentActivityList');
        if (!container) return;

        if (activities.length === 0) {
            container.innerHTML = '<div class="text-center p-4 text-gray-500">No recent activity</div>';
            return;
        }

        container.innerHTML = activities.slice(0, 10).map(activity => `
            <div class="activity-item">
                <div class="activity-icon">${this.getCountryFlag(activity.country)}</div>
                <div class="activity-content">
                    <div class="activity-title">Click on /${activity.shortCode}</div>
                    <div class="activity-meta">
                        ${this.formatTimeAgo(activity.timestamp)} • ${activity.browser} • ${activity.device}
                    </div>
                </div>
            </div>
        `).join('');
    }

    // Update countries list
    updateCountriesList(countries) {
        const container = document.getElementById('countriesList');
        if (!container || !countries.length) return;

        container.innerHTML = countries.slice(0, 5).map(country => `
            <div class="country-item">
                <div class="country-info">
                    <span class="country-flag">${this.getCountryFlag(country.name)}</span>
                    <span class="country-name">${country.name}</span>
                </div>
                <div class="country-count">${country.count}</div>
            </div>
        `).join('');
    }

    // Setup event listeners
    setupEventListeners() {
        // Period selector
        const periodSelectors = document.querySelectorAll('.period-selector');
        periodSelectors.forEach(selector => {
            selector.addEventListener('change', (e) => {
                this.currentPeriod = e.target.value;
                this.loadDashboardData();
            });
        });

        // Refresh button
        const refreshBtn = document.getElementById('refreshBtn');
        if (refreshBtn) {
            refreshBtn.addEventListener('click', () => this.loadDashboardData());
        }

        // URL creation form
        const createUrlForm = document.getElementById('createUrlForm');
        if (createUrlForm) {
            createUrlForm.addEventListener('submit', (e) => this.handleUrlCreation(e));
        }

        // Tab navigation
        document.querySelectorAll('.nav-tab').forEach(tab => {
            tab.addEventListener('click', (e) => {
                const tabName = e.target.getAttribute('data-tab');
                this.switchTab(tabName);
            });
        });
    }

    // Handle URL creation
    async handleUrlCreation(e) {
        e.preventDefault();
        
        const form = e.target;
        const formData = new FormData(form);
        const data = Object.fromEntries(formData);
        
        const submitBtn = form.querySelector('button[type="submit"]');
        const originalText = submitBtn.textContent;
        
        submitBtn.disabled = true;
        submitBtn.innerHTML = '<div class="loading-spinner"></div> Creating...';
        
        try {
            const response = await fetch('/api/url/shorten', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    ...getAuthHeaders()
                },
                body: JSON.stringify(data)
            });
            
            const result = await response.json();
            
            if (result.success) {
                this.showUrlCreationResult(result.data);
                form.reset();
                this.loadDashboardData(); // Refresh data
            } else {
                this.showError(result.error);
            }
        } catch (error) {
            this.showError('Network error creating URL');
        } finally {
            submitBtn.disabled = false;
            submitBtn.textContent = originalText;
        }
    }

    // Show URL creation result
    showUrlCreationResult(urlData) {
        const resultDiv = document.getElementById('createdUrlResult');
        if (!resultDiv) return;

        resultDiv.innerHTML = `
            <div class="alert alert-success">
                <h4>✅ URL Created Successfully!</h4>
                <div class="created-url-info">
                    <p><strong>Short URL:</strong> 
                        <a href="${urlData.shortUrl}" target="_blank" class="short-url">
                            ${urlData.shortUrl}
                        </a>
                    </p>
                    <p><strong>Original URL:</strong> ${urlData.longUrl}</p>
                    <p><strong>Short Code:</strong> <code>${urlData.shortCode}</code></p>
                </div>
                <div class="created-url-actions">
                    <button class="btn btn-primary" onclick="copyToClipboard('${urlData.shortUrl}')">
                        Copy URL
                    </button>
                    <button class="btn btn-outline" onclick="viewStats('${urlData.shortCode}')">
                        View Stats
                    </button>
                    <button class="btn btn-ghost" onclick="shareUrl('${urlData.shortUrl}')">
                        Share
                    </button>
                </div>
            </div>
        `;
        resultDiv.style.display = 'block';
    }

    // Switch tabs
    switchTab(tabName) {
        // Hide all tab contents
        document.querySelectorAll('.tab-content').forEach(tab => {
            tab.classList.remove('active');
        });
        
        // Remove active class from all tabs
        document.querySelectorAll('.nav-tab').forEach(tab => {
            tab.classList.remove('active');
        });
        
        // Show selected tab
        const selectedTab = document.getElementById(tabName);
        if (selectedTab) {
            selectedTab.classList.add('active');
        }
        
        // Add active class to clicked tab
        event.target.classList.add('active');
        
        // Load tab-specific data
        if (tabName === 'urls') {
            this.loadUserUrls();
        } else if (tabName === 'analytics') {
            this.loadAdvancedAnalytics();
        }
    }

    // Setup real-time updates
    setupRealTimeUpdates() {
        // In a real application, you might use WebSockets or Server-Sent Events
        // For now, we'll use periodic polling
        setInterval(() => {
            this.loadDashboardData();
        }, 30000); // Update every 30 seconds
    }

    // Utility functions
    truncateUrl(url, maxLength) {
        if (url.length <= maxLength) return url;
        return url.substring(0, maxLength) + '...';
    }

    getCountryFlag(country) {
        const flags = {
            'United States': '🇺🇸',
            'United Kingdom': '🇬🇧',
            'Canada': '🇨🇦',
            'Germany': '🇩🇪',
            'France': '🇫🇷',
            'Japan': '🇯🇵',
            'Australia': '🇦🇺',
            'India': '🇮🇳',
            'Brazil': '🇧🇷',
            'China': '🇨🇳'
        };
        return flags[country] || '🌐';
    }

    formatTimeAgo(timestamp) {
        const now = new Date();
        const time = new Date(timestamp);
        const diff = now - time;
        
        const minutes = Math.floor(diff / 60000);
        const hours = Math.floor(diff / 3600000);
        const days = Math.floor(diff / 86400000);
        
        if (minutes < 1) return 'Just now';
        if (minutes < 60) return `${minutes}m ago`;
        if (hours < 24) return `${hours}h ago`;
        if (days < 7) return `${days}d ago`;
        return time.toLocaleDateString();
    }

    showLoading() {
        // Show loading indicators
        document.querySelectorAll('.stat-number').forEach(el => {
            el.textContent = '--';
        });
    }

    hideLoading() {
        // Hide loading indicators if any
    }

    showError(message) {
        if (window.authManager) {
            window.authManager.showNotification(message, 'error');
        } else {
            alert('Error: ' + message);
        }
    }
}

// Global utility functions
function copyToClipboard(text) {
    navigator.clipboard.writeText(text).then(() => {
        if (window.authManager) {
            window.authManager.showNotification('URL copied to clipboard!', 'success');
        } else {
            alert('URL copied to clipboard!');
        }
    });
}

function viewStats(shortCode) {
    window.open(`/stats/${shortCode}`, '_blank');
}

function shareUrl(shortUrl) {
    if (navigator.share) {
        navigator.share({
            title: 'Check out this link',
            url: shortUrl
        });
    } else {
        copyToClipboard(shortUrl);
    }
}

function showTab(tabName) {
    if (window.dashboardManager) {
        window.dashboardManager.switchTab(tabName);
    }
}

// Initialize dashboard when DOM is loaded
document.addEventListener('DOMContentLoaded', () => {
    if (requireAuth()) {
        window.dashboardManager = new DashboardManager();
    }
});