class ElijahProxy {
    constructor() {
        this.tabCounter = 1;
        this.activeTab = 1;
        this.tabHistory = {};
        this.proxyServers = [
            'https://cors-anywhere.herokuapp.com/',
            'https://api.allorigins.win/raw?url=',
            'https://corsproxy.io/?',
            'https://thingproxy.freeboard.io/fetch/',
            'https://r.jina.ai/http://'
        ];
        this.currentProxyIndex = 0;
        this.init();
    }

    init() {
        this.setupEventListeners();
        this.loadSettings();
        this.updateTabDisplay();
    }

    setupEventListeners() {
        // Navigation buttons
        document.getElementById('back-btn').addEventListener('click', () => this.goBack());
        document.getElementById('forward-btn').addEventListener('click', () => this.goForward());
        document.getElementById('reload-btn').addEventListener('click', () => this.reload());
        document.getElementById('home-btn').addEventListener('click', () => this.goHome());
        document.getElementById('go-btn').addEventListener('click', () => this.navigate());
        document.getElementById('url-input').addEventListener('keypress', (e) => {
            if (e.key === 'Enter') this.navigate();
        });

        // Tab management
        document.getElementById('add-tab').addEventListener('click', () => this.addTab());
        document.querySelectorAll('.close-tab').forEach(btn => {
            btn.addEventListener('click', (e) => {
                const tabId = parseInt(e.target.closest('.tab').dataset.tabId);
                this.closeTab(tabId);
            });
        });

        document.querySelectorAll('.tab').forEach(tab => {
            tab.addEventListener('click', (e) => {
                const tabId = parseInt(e.target.closest('.tab').dataset.tabId);
                this.switchTab(tabId);
            });
        });

        // Start page interactions
        document.getElementById('start-search-btn').addEventListener('click', () => {
            const query = document.getElementById('start-search').value.trim();
            if (query) this.search(query);
        });

        document.getElementById('start-search').addEventListener('keypress', (e) => {
            if (e.key === 'Enter') {
                const query = e.target.value.trim();
                if (query) this.search(query);
            }
        });

        document.querySelectorAll('.site-card').forEach(card => {
            card.addEventListener('click', (e) => {
                const url = e.currentTarget.dataset.url;
                this.loadUrl(url);
            });
        });

        // Settings
        document.getElementById('settings-btn').addEventListener('click', () => this.openSettings());
        document.getElementById('close-settings').addEventListener('click', () => this.closeSettings());
        document.getElementById('menu-btn').addEventListener('click', () => this.openSettings());

        // Settings changes
        document.querySelectorAll('input[type="checkbox"]').forEach(checkbox => {
            checkbox.addEventListener('change', (e) => {
                this.saveSetting(e.target.id, e.target.checked);
                this.applySetting(e.target.id, e.target.checked);
            });
        });

        // URL bar focus
        document.getElementById('url-input').addEventListener('focus', (e) => {
            if (e.target.value === 'elijah://start') {
                e.target.select();
            }
        });
    }

    navigate() {
        const url = document.getElementById('url-input').value.trim();
        if (url) {
            this.loadUrl(url);
        }
    }

    loadUrl(url) {
        // Handle special URLs
        if (url.startsWith('elijah://')) {
            this.handleSpecialUrl(url);
            return;
        }

        // Add protocol if missing
        if (!url.startsWith('http://') && !url.startsWith('https://')) {
            url = 'https://' + url;
        }

        // Update URL bar
        document.getElementById('url-input').value = url;

        // Get proxy method
        const method = document.querySelector('input[name="proxy-method"]:checked').value;
        
        // Hide start page and show iframe
        const startPage = document.getElementById(`start-page-${this.activeTab}`);
        const iframe = document.getElementById(`iframe-${this.activeTab}`);
        
        if (startPage) startPage.style.display = 'none';
        if (iframe) {
            iframe.style.display = 'block';
            
            // Load URL based on method
            switch (method) {
                case 'cors':
                    this.loadWithCorsProxy(url, iframe);
                    break;
                case 'iframe':
                    this.loadDirect(url, iframe);
                    break;
                case 'textise':
                    this.loadWithTextise(url, iframe);
                    break;
                default:
                    this.loadDirect(url, iframe);
            }
        }

        // Add to history
        this.addToHistory(url);
    }

    loadWithCorsProxy(url, iframe) {
        const proxyUrl = this.proxyServers[this.currentProxyIndex] + url;
        
        // Show loading
        iframe.src = 'about:blank';
        const loadingDiv = document.createElement('div');
        loadingDiv.className = 'loading';
        loadingDiv.innerHTML = 'Loading through proxy...';
        iframe.parentNode.appendChild(loadingDiv);

        fetch(proxyUrl)
            .then(response => {
                if (response.ok) {
                    return response.text();
                }
                throw new Error('Proxy failed');
            })
            .then(html => {
                // Create a blob and load it
                const blob = new Blob([html], { type: 'text/html' });
                const blobUrl = URL.createObjectURL(blob);
                iframe.src = blobUrl;
                if (loadingDiv.parentNode) loadingDiv.parentNode.removeChild(loadingDiv);
            })
            .catch(error => {
                console.error('CORS proxy failed:', error);
                // Try next proxy
                this.currentProxyIndex = (this.currentProxyIndex + 1) % this.proxyServers.length;
                this.showNotification('CORS proxy failed, trying direct method...');
                this.loadDirect(url, iframe);
                if (loadingDiv.parentNode) loadingDiv.parentNode.removeChild(loadingDiv);
            });
    }

    loadDirect(url, iframe) {
        iframe.src = url;
    }

    loadWithTextise(url, iframe) {
        const textiseUrl = `https://r.jina.ai/http://${url.replace(/^https?:\/\//, '')}`;
        iframe.src = textiseUrl;
    }

    search(query) {
        const searchUrl = `https://www.google.com/search?q=${encodeURIComponent(query)}`;
        this.loadUrl(searchUrl);
    }

    handleSpecialUrl(url) {
        switch (url) {
            case 'elijah://start':
                this.showStartPage();
                break;
            case 'elijah://settings':
                this.openSettings();
                break;
            default:
                this.showNotification('Unknown special URL');
        }
    }

    showStartPage() {
        document.getElementById('url-input').value = 'elijah://start';
        const startPage = document.getElementById(`start-page-${this.activeTab}`);
        const iframe = document.getElementById(`iframe-${this.activeTab}`);
        
        if (startPage) startPage.style.display = 'flex';
        if (iframe) iframe.style.display = 'none';
    }

    goBack() {
        const iframe = document.getElementById(`iframe-${this.activeTab}`);
        if (iframe && iframe.contentWindow) {
            iframe.contentWindow.history.back();
        }
    }

    goForward() {
        const iframe = document.getElementById(`iframe-${this.activeTab}`);
        if (iframe && iframe.contentWindow) {
            iframe.contentWindow.history.forward();
        }
    }

    reload() {
        const iframe = document.getElementById(`iframe-${this.activeTab}`);
        if (iframe) {
            iframe.src = iframe.src;
        }
    }

    goHome() {
        this.showStartPage();
    }

    addTab() {
        this.tabCounter++;
        
        // Create new tab element
        const tabBar = document.querySelector('.tab-bar');
        const newTab = document.createElement('div');
        newTab.className = 'tab';
        newTab.dataset.tabId = this.tabCounter;
        newTab.innerHTML = `
            <span class="tab-name">New Tab</span>
            <i class="fas fa-times close-tab"></i>
        `;
        
        // Insert before add-tab button
        const addTabBtn = document.getElementById('add-tab');
        tabBar.insertBefore(newTab, addTabBtn);
        
        // Create new content
        const contentArea = document.querySelector('.content-area');
        const newContent = document.createElement('div');
        newContent.className = 'tab-content';
        newContent.dataset.tabId = this.tabCounter;
        newContent.innerHTML = `
            <iframe id="iframe-${this.tabCounter}" class="proxy-frame" src="" frameborder="0"></iframe>
            <div class="start-page" id="start-page-${this.tabCounter}">
                <div class="start-content">
                    <h1 class="title">ELIJAH PROXY</h1>
                    <p class="subtitle">Unblock the internet with our powerful web proxy</p>
                    <div class="search-box">
                        <input type="text" placeholder="Search Google or enter a URL..." class="start-search-input">
                        <button class="start-search-btn"><i class="fas fa-search"></i></button>
                    </div>
                </div>
            </div>
        `;
        contentArea.appendChild(newContent);
        
        // Add event listeners
        newTab.querySelector('.close-tab').addEventListener('click', (e) => {
            this.closeTab(this.tabCounter);
        });
        
        newTab.addEventListener('click', () => {
            this.switchTab(this.tabCounter);
        });
        
        // Switch to new tab
        this.switchTab(this.tabCounter);
    }

    closeTab(tabId) {
        if (document.querySelectorAll('.tab').length <= 1) {
            this.showNotification('Cannot close the last tab');
            return;
        }
        
        // Remove tab element
        const tab = document.querySelector(`[data-tab-id="${tabId}"]`);
        if (tab) tab.remove();
        
        // Remove content
        const content = document.querySelector(`.tab-content[data-tab-id="${tabId}"]`);
        if (content) content.remove();
        
        // Switch to another tab if closing active tab
        if (this.activeTab === tabId) {
            const remainingTab = document.querySelector('.tab');
            if (remainingTab) {
                this.switchTab(parseInt(remainingTab.dataset.tabId));
            }
        }
    }

    switchTab(tabId) {
        // Update active states
        document.querySelectorAll('.tab').forEach(tab => {
            tab.classList.remove('active');
        });
        document.querySelectorAll('.tab-content').forEach(content => {
            content.classList.remove('active');
        });
        
        // Set new active tab
        document.querySelector(`[data-tab-id="${tabId}"]`).classList.add('active');
        document.querySelector(`.tab-content[data-tab-id="${tabId}"]`).classList.add('active');
        
        this.activeTab = tabId;
        this.updateTabDisplay();
    }

    updateTabDisplay() {
        const iframe = document.getElementById(`iframe-${this.activeTab}`);
        const startPage = document.getElementById(`start-page-${this.activeTab}`);
        
        if (iframe && iframe.src && iframe.src !== window.location.href && !iframe.src.includes('about:blank')) {
            // Update URL bar to show current URL
            try {
                const url = new URL(iframe.src);
                document.getElementById('url-input').value = url.href;
            } catch (e) {
                // Keep current value if URL parsing fails
            }
        } else if (startPage && startPage.style.display !== 'none') {
            document.getElementById('url-input').value = 'elijah://start';
        }
    }

    openSettings() {
        document.getElementById('settings-modal').style.display = 'block';
    }

    closeSettings() {
        document.getElementById('settings-modal').style.display = 'none';
    }

    saveSetting(key, value) {
        localStorage.setItem(key, value);
    }

    loadSettings() {
        const settings = ['auto-hide', 'block-ads', 'allow-cookies', 'dark-mode', 'show-tabs', 'clear-history', 'incognito'];
        
        settings.forEach(setting => {
            const element = document.getElementById(setting);
            if (element) {
                const saved = localStorage.getItem(setting);
                if (saved !== null) {
                    element.checked = saved === 'true';
                    this.applySetting(setting, saved === 'true');
                }
            }
        });
    }

    applySetting(setting, value) {
        switch (setting) {
            case 'dark-mode':
                document.body.style.filter = value ? 'none' : 'invert(1)';
                break;
            case 'show-tabs':
                document.querySelector('.tab-bar').style.display = value ? 'flex' : 'none';
                break;
            case 'incognito':
                if (value) {
                    this.showNotification('Incognito mode enabled - history not saved');
                }
                break;
        }
    }

    addToHistory(url) {
        if (document.getElementById('incognito').checked) return;
        
        if (!this.tabHistory[this.activeTab]) {
            this.tabHistory[this.activeTab] = [];
        }
        
        this.tabHistory[this.activeTab].push(url);
        
        // Keep only last 50 URLs
        if (this.tabHistory[this.activeTab].length > 50) {
            this.tabHistory[this.activeTab].shift();
        }
    }

    showNotification(message) {
        const notification = document.createElement('div');
        notification.style.cssText = `
            position: fixed;
            top: 20px;
            right: 20px;
            background: #4CAF50;
            color: white;
            padding: 12px 20px;
            border-radius: 8px;
            z-index: 10000;
            font-size: 14px;
            box-shadow: 0 4px 12px rgba(0,0,0,0.3);
            animation: slideIn 0.3s ease;
        `;
        notification.textContent = message;
        
        document.body.appendChild(notification);
        
        setTimeout(() => {
            notification.style.animation = 'slideOut 0.3s ease';
            setTimeout(() => {
                if (notification.parentNode) {
                    notification.parentNode.removeChild(notification);
                }
            }, 300);
        }, 3000);
    }
}

// Add animations
const style = document.createElement('style');
style.textContent = `
    @keyframes slideIn {
        from { transform: translateX(100%); opacity: 0; }
        to { transform: translateX(0); opacity: 1; }
    }
    @keyframes slideOut {
        from { transform: translateX(0); opacity: 1; }
        to { transform: translateX(100%); opacity: 0; }
    }
`;
document.head.appendChild(style);

// Initialize when DOM is ready
document.addEventListener('DOMContentLoaded', () => {
    window.elijahProxy = new ElijahProxy();
});

// Handle window resize
window.addEventListener('resize', () => {
    if (window.elijahProxy) {
        window.elijahProxy.updateTabDisplay();
    }
});

// Handle beforeunload for history clearing
window.addEventListener('beforeunload', () => {
    if (window.elijahProxy && document.getElementById('clear-history').checked) {
        localStorage.clear();
    }
});
